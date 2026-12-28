"""One word, many spellings.

Roman Urdu has no fixed spelling: bohat, bohot, boht and bht are all "very". This module gives every
spelling of a word the same name, so that what is learned about one spelling counts for the others.

Two things decide whether two spellings are the same word: how alike they sound (``distance``) and,
while the groups are being learned, whether people use them next to the same words.
"""

from __future__ import annotations

import re
from collections import defaultdict
from collections.abc import Iterable, Mapping

VOWELS = "aeiouy"

# Letters people swap for one another, and how surprising each swap is. Anything not listed costs 1.5.
_SWAPS = {
    "ao": 0.35, "au": 0.6, "ae": 0.45, "ai": 0.6, "ay": 0.5, "ei": 0.15, "ey": 0.15, "iy": 0.1,
    "ou": 0.2, "eo": 0.7, "io": 0.8, "iu": 0.8, "eu": 0.8, "oy": 0.8, "uy": 0.8, "uv": 0.4,
    "ov": 0.4, "jz": 0.4, "ck": 0.3, "sz": 0.7, "dt": 0.8,
}  # fmt: skip
_SAME_SOUND = (("ph", "f"), ("q", "k"), ("ck", "k"), ("w", "v"), ("x", "ks"))


def squeeze(word: str) -> str:
    """Small letters, and no letter more than twice in a row: "Achaaaaa" becomes "achaa"."""
    return re.sub(r"(.)\1{2,}", r"\1\1", word.lower())


def bones(word: str) -> str:
    """The consonants that carry a word. Spellings of one word nearly always share them."""
    word = re.sub(r"(.)\1+", r"\1", word)
    for a, b in (("ph", "f"), ("gh", "g"), ("kh", "x"), ("ch", "c"), ("sh", "s"), ("q", "k"), ("ck", "k"), ("w", "v")):
        word = word.replace(a, b)
    rest = re.sub(r"[aeiouy]", "", word)
    rest = re.sub(r"(?<=.)h", "", rest)  # a breathy h comes and goes inside a word
    return ("a" if word[:1] in VOWELS else "") + re.sub(r"(.)\1+", r"\1", rest)


def _plain(word: str) -> str:
    for a, b in _SAME_SOUND:
        word = word.replace(a, b)
    return re.sub(r"([^aeiou])\1+", r"\1", word)


def _extra(word: str, i: int) -> float:
    """What it costs to write a letter the other spelling leaves out."""
    letter, last = word[i], i == len(word) - 1
    doubled = i > 0 and word[i - 1] == letter
    if letter in VOWELS:
        if doubled:
            return 0.12
        if i == 0:
            return 0.8
        return 0.7 if last else 0.3  # the last vowel says he, she or they: acha, achi, achay
    if letter == "h":
        return 0.15 if i else 0.8
    if letter == "n" and last:
        return 0.45  # the nasal n: haan, main
    return 0.05 if doubled else 1.2


def distance(a: str, b: str) -> float:
    """How far apart two spellings sound. 0 is the same; over about 0.6 is usually another word."""
    a, b = _plain(a), _plain(b)
    row = [0.0]
    for j in range(len(b)):
        row.append(row[-1] + _extra(b, j))
    for i, x in enumerate(a):
        above, row = row, [row[0] + _extra(a, i)]
        for j, y in enumerate(b):
            swap = 0.0 if x == y else _SWAPS.get(min(x, y) + max(x, y), 1.5)
            if swap and i == len(a) - 1 and j == len(b) - 1 and x in VOWELS:
                swap *= 2.2
            row.append(min(above[j] + swap, above[j + 1] + _extra(a, i), row[j] + _extra(b, j)))
    return row[-1]


class Spellings:
    """The learned groups, and a careful guess for spellings never seen before."""

    def __init__(self, groups: Mapping[str, Iterable[str]]) -> None:
        self.name_of: dict[str, str] = {}
        self._by_bones: dict[str, list[str]] = defaultdict(list)
        for name, others in groups.items():
            for word in (name, *others):
                self.name_of[word] = name
            self._by_bones[bones(name)].append(name)
        self._guessed: dict[str, str] = {}

    def name(self, word: str) -> str:
        """The name of the group a spelling belongs to, or the spelling itself."""
        word = squeeze(word)
        known = self.name_of.get(word)
        if known:
            return known
        if word not in self._guessed:
            if len(self._guessed) > 20_000:
                self._guessed.clear()
            self._guessed[word] = self._guess(word)
        return self._guessed[word]

    def _guess(self, word: str) -> str:
        frame = bones(word)
        if len(frame) < 3 or len(word) > 20:  # too little to go on: ht could be hota, haat or hat
            return word
        near = [(distance(word, name), name) for name in self._by_bones.get(frame, ())]
        best = min(near, default=(9.0, word))
        return best[1] if best[0] <= 0.5 else word

    def spellings(self, name: str) -> list[str]:
        return [word for word, its in self.name_of.items() if its == name]
