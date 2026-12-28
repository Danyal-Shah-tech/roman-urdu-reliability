"""Learns everything the engine ships with: python -m train.build

It never learns from the three products shown on the site.
"""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

import numpy as np

from teesra.reading import SLOTS, Judge, Token, clues, tokens, vector
from teesra.spelling import Spellings
from train import learn, sources, spell

DATA = Path(__file__).resolve().parents[1] / "data"
COMMENTS, ENGLISH = 0.1, 0.2  # how much a comment, or an English review, counts next to a Daraz review


class Lessons:
    """Every review the engine may learn from, read once."""

    def __init__(self, spellings: Spellings) -> None:
        daraz, comments, english = sources.daraz(), [r for r in sources.roman_urdu() if r.label != "Neutral"], sources.english()
        self.reviews = [*daraz, *comments, *english]
        self.kind = np.repeat([0, 1, 2], [len(daraz), len(comments), len(english)])
        self.words: list[list[Token]] = [tokens(r.text, spellings) for r in self.reviews]
        # Buyers' own stars say what they think. Three stars could mean anything, so those are left out.
        self.happy = np.array(
            [int(r.label == "Positive") if k == 1 else (-1 if r.stars == 3 else int(r.stars > 3)) for r, k in zip(self.reviews, self.kind, strict=True)]
        )
        self.weight = np.array([1.0, COMMENTS, ENGLISH])[self.kind]
        self.idf = self._idf()
        self.rows = [vector(w, self.idf)[:2] for w in self.words]
        seen: set[str] = set()
        self.first = np.zeros(len(self.reviews), dtype=bool)  # the same words twice teach nothing new
        for i, words in enumerate(self.words):
            key = " ".join(w.text for w in words)
            self.first[i] = key not in seen
            seen.add(key)

    def _idf(self) -> np.ndarray:
        times = np.zeros(SLOTS)
        for words in self.words:
            letters, whole = clues(words)
            times[list({slot for slot, _ in letters + whole})] += 1
        idf = np.log((1 + len(self.words)) / (1 + times)) + 1
        idf[times < 2] = 0
        return idf

    def judge(self, use: np.ndarray) -> Judge:
        """A judge that has learned from the chosen reviews only."""
        chosen = np.flatnonzero(use & (self.happy >= 0) & self.first)
        y, weight = self.happy[chosen].astype(float), self.weight[chosen].copy()
        total = weight.sum()
        for side in (0, 1):  # happy buyers write most reviews, so unhappy ones count for more
            weight[y == side] *= total / 2 / weight[y == side].sum()
        weights, bias = learn.fit(learn.Sparse([self.rows[i] for i in chosen], SLOTS), y, weight, c=5)
        return Judge(weights, self.idf, bias)


def learn_spellings() -> tuple[Spellings, dict[str, list[str]], Counter[str]]:
    groups, counts = spell.groups([*sources.daraz(), *sources.roman_urdu()])
    return Spellings(groups), groups, counts


def main() -> None:
    spellings, groups, counts = learn_spellings()
    lessons = Lessons(spellings)
    judge = lessons.judge(np.array([r.product not in sources.SHOWN for r in lessons.reviews]))
    DATA.mkdir(exist_ok=True)
    # A clue that barely moves the answer is dropped, so the file stays small.
    weights = np.where(np.abs(judge.weights * judge.idf) < 0.02, 0, judge.weights)
    np.savez_compressed(DATA / "judge.npz", weights=weights.astype(np.float16), idf=judge.idf.astype(np.float16), bias=np.float32(judge.bias))
    kept = {name: others for name, others in sorted(groups.items()) if others or counts[name] >= 3}
    (DATA / "spellings.json").write_text(json.dumps({n: " ".join(o) for n, o in kept.items()}, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{int((weights != 0).sum()):,} clues, {len(kept):,} words, {sum(len(o) for o in kept.values()):,} other spellings")


if __name__ == "__main__":
    main()
