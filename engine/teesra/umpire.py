"""Reads a review: happy, unhappy or not clear, as a whole and for every topic in it."""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from itertools import pairwise

import numpy as np

from .reading import SMALL, Judge, Token, chance, negated, tokens
from .spelling import Spellings
from .topics import TOPICS, asked, lean, no_trouble, phrases, pieces, topics_in, wrong_size

SURE = 0.6  # below this chance either way, a review counts as "not clear"

_LEVEL = math.log(SURE / (1 - SURE))
_OWN, _WHOLE, _NAMED = 0.7, 0.45, 0.5  # what a piece counts for, the review around it, and the topic's own name
_PHRASE = 0.5  # what a phrase like "kam miyaar" adds to the review as a whole
_NAMED_WHOLE = 0.5
_ISSUES = 0.8  # "masla hai" is a complaint
_PLAIN, _ISSUE = {"ok", "okay", "normal"}, {"masla", "issue", "issues", "problem", "problems", "shikayat", "complaint", "nuqs", "kharabi", "ghalti"}
_NUDGE = 0.3  # what "late" or "tight" adds to the review as a whole
_WRONG_SIZE = -4.0  # one size ordered, another delivered
_NO_TROUBLE = 1.4  # "koi masla nahi" is praise


def _soft(score: float) -> float:
    """Keeps one very strong word from shouting down everything else in the piece."""
    return 3 * math.tanh(score / 3)


def says(score: float) -> str:
    return "happy" if score > _LEVEL else "unhappy" if score < -_LEVEL else "unclear"


@dataclass(slots=True)
class Said:
    """What one review says about one topic."""

    says: str
    score: float
    piece: tuple[int, int]  # where in the text it is said
    why: list[tuple[int, int]]  # the words that decided it


@dataclass(slots=True)
class Reading:
    text: str
    stars: int | None
    says: str
    chance: float
    why: list[tuple[int, int]]
    topics: dict[str, Said] = field(default_factory=dict)


def _deciders(push: np.ndarray, words: list[Token], turned: dict[int, int], direction: float, most: int = 3) -> list[tuple[int, int]]:
    """The words that pushed hardest towards the answer, joined up where they stand side by side."""
    towards = push * (1 if direction >= 0 else -1)
    for i, by in turned.items():  # "nahi" works through the word it turns, so they are shown together
        if i < len(towards) and by < len(towards):
            towards[i] += max(0.0, towards[by])
    for i, word in enumerate(words):
        if word.name in SMALL or word.text in SMALL or i in turned.values():
            towards[i] = 0
    if not len(towards) or towards.max() <= 0:
        return []
    chosen = {int(i) for i in np.argsort(-towards)[:most] if towards[i] > max(0.15, 0.3 * towards.max())}
    chosen |= {by for i, by in turned.items() if i in chosen and by < len(words)}
    joined: list[list[int]] = []
    for i in sorted(chosen):
        if joined and i - joined[-1][1] <= 2 and all(words[k].name in SMALL for k in range(joined[-1][1] + 1, i)):
            joined[-1][1] = i
        else:
            joined.append([i, i])
    return [(words[a].start, words[b].end) for a, b in joined]


class Umpire:
    def __init__(self, judge: Judge, spellings: Spellings) -> None:
        self.judge, self.spellings = judge, spellings

    def read(self, text: str, stars: int | None = None) -> Reading | None:
        """One review, or None when there is nothing in it this engine can read."""
        bare, questions = asked(text)
        words = tokens(bare, self.spellings)
        if not words:
            return None
        spans = [(w.start, w.end) for w in words]
        cut, turned = pieces(words), negated(words)
        whole, push, calm = self._weigh(words, bare, turned)
        for i, w in enumerate(words):
            if w.name in _PLAIN:
                change = -min(0.0, push[i])  # "ok" is no complaint
            elif w.name in _ISSUE and i not in calm:
                change = -_ISSUES
            else:
                change = 0.0
            whole += change
            push[i] += change
        for i in {i for start, end, _ in cut for at in topics_in(words[start:end]).values() for i in (start + j for j in at)}:
            whole -= _NAMED_WHOLE * push[i]  # naming a topic is not an opinion about it
            push[i] -= _NAMED_WHOLE * push[i]
        for _, _, first, last, value in phrases(words):
            whole += _PHRASE * value
            push[first : last + 1] += _PHRASE * value / (last - first + 1)
        has_but = any(but for _, _, but in cut)
        nudges: dict[int, float] = {}
        around = _WHOLE * _soft(whole) * (0.5 if has_but or questions else 1)

        heard: dict[str, list[tuple[float, int, int, np.ndarray, dict[int, int]]]] = {}
        answered = -1
        for start, end in self._answers(cut, spans, questions):
            piece = words[start:end]
            about: dict[str, list[int]] = topics_in(piece)
            asked_about = next((topic for at, topic in reversed(questions) if answered < at <= spans[start][0]), None)
            answered = spans[start][0]
            if asked_about and len(piece) <= 4:
                about = {asked_about: []}
            elif asked_about:
                about.setdefault(asked_about, [])
            if not about:
                continue
            here = {i - start: by - start for i, by in turned.items() if start <= i < end and start <= by < end}
            score, own, calm = self._weigh(piece, bare[spans[start][0] : spans[end - 1][1] + 2], here)
            for topic, named in about.items():
                leans = {i: value for i, value in lean(topic, piece, here).items() if i not in calm}
                pushes = own.copy()
                named = [i for i in named if i not in leans]
                pushes[named] = 0  # naming a topic is not an opinion about it
                score_here = score - _NAMED * own[named].sum()
                for i, value in leans.items():
                    pushes[i] += value
                    nudges[start + i] = value
                heard.setdefault(topic, []).append((_OWN * _soft(score_here) + sum(leans.values()), start, end, pushes, here))

        if mixed_up := wrong_size(words):
            first, last = mixed_up
            pushes = np.zeros(last - first + 1)
            pushes[[0, -1]] = _WRONG_SIZE / 2
            heard["size"] = [(_WRONG_SIZE, first, last + 1, pushes, {})]
            nudges[first] = nudges[last] = _WRONG_SIZE / 2
        for i, value in nudges.items():  # "delivery late thi" is a complaint, though "delivery" is mostly said by happy buyers
            whole += _NUDGE * value
            push[i] += _NUDGE * value
        result = Reading(text, stars, says(whole), chance(whole), _deciders(push, words, turned, whole))
        for topic in TOPICS:
            if topic not in heard:
                continue
            scores = [h[0] for h in heard[topic]]
            score = 0.5 * min(scores) + 0.5 * sum(scores) / len(scores) + around
            pick = (min if score < 0 else max)(heard[topic], key=lambda h: h[0])
            _, start, end, pushes, here = pick
            result.topics[topic] = Said(says(score), score, (spans[start][0], spans[end - 1][1]), _deciders(pushes, words[start:end], here, score))
        return result

    def _weigh(self, words: list[Token], text: str, turned: dict[int, int]) -> tuple[float, np.ndarray, set[int]]:
        """The judge's score, with "koi masla nahi" taken as the praise it is. Also gives the places of those words."""
        calm = no_trouble(words, turned)
        rest = [i for i, w in enumerate(words) if i not in calm and not (calm and w.name in {"koi", "any"})]
        score, part = self.judge.read([words[i] for i in rest], text)
        push = np.zeros(len(words))
        push[rest] = part
        for i in calm & turned.keys():
            push[i] = _NO_TROUBLE
            score += _NO_TROUBLE
        return score, push, calm

    @staticmethod
    def _answers(cut: list[tuple[int, int, bool]], spans: list[tuple[int, int]], questions: list[tuple[int, str]]) -> list[tuple[int, int]]:
        """Pieces, cut again where a shop's question starts so that each answer stands alone."""
        starts = [next((i for i, s in enumerate(spans) if s[0] >= at), len(spans)) for at, _ in questions]
        found = []
        for a, b, _ in cut:
            edges = [a, *[s for s in starts if a < s < b], b]
            found.extend((x, y) for x, y in pairwise(edges) if y > x)
        return found
