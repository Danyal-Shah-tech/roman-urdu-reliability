"""Turns a review into numbers, and says which words decided the answer.

The judge is a straight-line model: every clue has a weight, and the weights are added up. That makes
it possible to say exactly how much each word counted, with nothing estimated afterwards.
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass
from zlib import crc32

import numpy as np

from .spelling import Spellings, squeeze

SLOTS = 1 << 18  # clues are kept by hash, so there is no word list to ship
_WORD = re.compile(r"[^\W\d_]+(?:['’`][^\W\d_]+)*")
_BREAK = re.compile(r"[.!?;\n|]+|,(?!\d)|\.{2,}")

NOT_AFTER = {"nahi", "na", "ni", "nh", "nae", "nay", "nah"}  # Urdu puts it after: masla nahi hai
NOT_BEFORE = {
    "mat",
    "not",
    "no",
    "never",
    "without",
    "dont",
    "didnt",
    "doesnt",
    "isnt",
    "wasnt",
    "cant",
    "couldnt",
    "wont",
    "nothing",
    "hardly",
    "bina",
    "baghair",
}
BUYING = re.compile(r"lena|len|lein|lo|le|khareed\w*|kharid\w*|mangwa\w*|manga\w*|buy|order|purchase|waste")
TROUBLE = {
    "masla",
    "issue",
    "issues",
    "problem",
    "problems",
    "shikayat",
    "complaint",
    "complaints",
    "nuqs",
    "kharabi",
    "ghalti",
    "kharab",
    "bura",
    "buri",
    "damage",
    "damaged",
    "museebat",
    "bad",
    "ganda",
    "gandi",
    "bekaar",
    "ghatiya",
    "fazool",
    "bakwas",
}
# "mayar nahi theek": here "nahi" comes first, and turns the praise that follows it.
_PRAISE = {"acha", "achi", "achay", "theek", "sahi", "khush", "pasand", "mutmaen", "behtar", "khaas"}
SMALL = set(
    """hai hay hain he h ha ho hi bhi b tha thi thay the ka ki ke k ko se sy koi to tou tu is was a an any it its of and aur or hua hui huay sun hwa itna itni bilkul bohat
    mein mera meri mere mujhe ne ny un unhon in inhon us iss usay isay yeh ye woh wo jo jis kuch par per ur aik ek ab jab tab sab baad waqt kyun kyunkay ke liye liay lye aap ap apne apni hum log
    gaya gayi raha rahi rahay kar karte karta karti kia kiya hota hoti hotay hona lag laga lagi lagta lagti waqai vaqata thora thori thoray i my me we you they this that these those for with on at be been
    are were am have had has do did does so very just would will as from by if when""".split()
)

# Pictures and scores the learning data had no examples of, with a fixed push each.
SIGNS = (
    (re.compile(r"[😡😠🤬👎😞😔😢😭💔🤮🤢😤😒🙁☹😖😫🖕]"), -1.6),
    (re.compile(r"[😍🥰😊👍👌🔥💯❤♥💕😘🤩💖🎉👏😁]"), 1.2),
    (re.compile(r"\b(?:10/10|5/5|100\s?%|(?:5|five|paanch)\s?stars?)(?!\w)", re.I), 1.2),
    (re.compile(r"(?<![\d/])(?:0/10|1/10|0/5|1/5|(?:0|zero|1|one)\s?stars?)(?!\w)", re.I), -1.6),
)


@dataclass(frozen=True, slots=True)
class Token:
    text: str  # squeezed, small letters
    name: str  # the name of its spelling group
    start: int
    end: int
    part: int  # which sentence it is in


def tokens(text: str, spellings: Spellings) -> list[Token]:
    breaks = [m.start() for m in _BREAK.finditer(text)]
    found, part = [], 0
    for m in _WORD.finditer(text):
        while part < len(breaks) and breaks[part] < m.start():
            part += 1
        word = squeeze(re.sub(r"['’`]", "", m.group()))
        found.append(Token(word, spellings.name(word), m.start(), m.end(), part))
    return found


def negated(words: list[Token]) -> dict[int, int]:
    """Which words a "nahi" or a "not" turns around, and the place of the word that turns each."""
    turned: dict[int, int] = {}
    for i, word in enumerate(words):
        if word.name in NOT_AFTER and i + 1 < len(words) and BUYING.fullmatch(words[i + 1].name):
            continue  # "bekaar hai, na lena": this "na" is about buying, not about "bekaar"
        if word.name in NOT_AFTER:
            after = words[i + 1] if i + 1 < len(words) and words[i + 1].part == word.part else None
            if after and after.name in _PRAISE and not (i and words[i - 1].name in _PRAISE | TROUBLE):
                turned[i + 1] = i
                continue
            step, limit = -1, 2
        elif word.name in NOT_BEFORE:
            step, limit = 1, 3
        else:
            continue
        j, taken = i + step, 0
        while 0 <= j < len(words) and taken < limit and abs(j - i) <= 5 and words[j].part == word.part:
            if words[j].name in NOT_AFTER or words[j].name in NOT_BEFORE:
                break
            if words[j].name not in SMALL:
                turned[j] = i
                taken += 1
            j += step
    return turned


def _slot(clue: str) -> int:
    return crc32(clue.encode()) & (SLOTS - 1)


def clues(words: list[Token]) -> tuple[list[tuple[int, tuple[int, ...]]], list[tuple[int, tuple[int, ...]]]]:
    """Two lists of clues, letters and words. Each clue is its slot and the words it came from."""
    turned = negated(words)
    letters, whole = [], []
    names = [("!" if i in turned else "") + w.name for i, w in enumerate(words)]
    for i, w in enumerate(words):
        mark, padded = "!" if i in turned else "", f" {w.text} "
        for n in range(2, 6):
            for k in range(max(1, len(padded) - n + 1)):
                letters.append((_slot(f"c{mark}{padded[k : k + n]}"), (i,)))
                if len(padded) <= n:
                    break
        whole.append((_slot("w" + names[i]), (i,)))
        if i + 1 < len(words) and words[i + 1].part == w.part:
            whole.append((_slot(f"w{names[i]} {names[i + 1]}"), (i, i + 1)))
            if i + 2 < len(words) and words[i + 2].part == w.part:
                whole.append((_slot(f"w{names[i]} {names[i + 1]} {names[i + 2]}"), (i, i + 1, i + 2)))
    return letters, whole


def vector(words: list[Token], idf: np.ndarray) -> tuple[np.ndarray, np.ndarray, list[list[tuple[int, ...]]]]:
    """Slots, their values, and the words behind each. Letters and words are each scaled to length 1."""
    all_slots, all_values, behind = [], [], []
    for kind in clues(words):
        where: dict[int, list[tuple[int, ...]]] = {}
        for slot, came_from in kind:
            where.setdefault(slot, []).append(came_from)
        if not where:
            continue
        slots = np.fromiter(where, dtype=np.int64, count=len(where))
        values = np.array([1 + math.log(len(v)) for v in where.values()]) * idf[slots]
        length = float(np.sqrt((values**2).sum()))
        all_slots.append(slots)
        all_values.append(values / length if length else values)
        behind.extend(where.values())
    if not all_slots:
        return np.zeros(0, dtype=np.int64), np.zeros(0), []
    return np.concatenate(all_slots), np.concatenate(all_values), behind


def signs(text: str) -> float:
    return sum(push for pattern, push in SIGNS if pattern.search(text))


@dataclass(frozen=True, slots=True)
class Judge:
    weights: np.ndarray
    idf: np.ndarray
    bias: float

    def read(self, words: list[Token], text: str = "") -> tuple[float, np.ndarray]:
        """The score (above 0 is happy) and how much each word pushed it."""
        slots, values, behind = vector(words, self.idf)
        push = np.zeros(len(words))
        parts = values * self.weights[slots]
        for part, came_from in zip(parts, behind, strict=True):
            for group in came_from:
                share = part / len(came_from) / len(group)
                for i in group:
                    push[i] += share
        return float(self.bias + parts.sum() + signs(text)), push


def chance(score: float) -> float:
    return 1 / (1 + math.exp(-max(-30.0, min(30.0, score))))
