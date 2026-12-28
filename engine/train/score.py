"""Checks the engine against reviews that were read and judged one by one: python -m train.score

judged.csv has two parts. "building" was used while the engine was being made. "last" was drawn and
judged after the engine was finished, so its first result was the only fair test. ``FIRST_LOOK`` keeps
that result; running this again shows how today's engine does.

Every review is read by a judge that never saw any review of the same product.
"""

from __future__ import annotations

import csv
import json
import random
import re
from collections import Counter
from pathlib import Path

import numpy as np

from teesra.reading import Judge, squeeze, tokens
from teesra.spelling import Spellings
from teesra.umpire import Umpire
from train.build import Lessons, learn_spellings

FIRST_LOOK = {"reviews": 130, "whole": {"right": 112, "answered": 113, "clear": 118}, "topics": {"right": 121, "answered": 128, "clear": 151}}
FOLDS = 5


def folds(products: list[str]) -> np.ndarray:
    """Splits by product, so nothing about a product leaks from learning into the test."""
    sizes, where = [0] * FOLDS, {}
    for product, n in Counter(products).most_common():
        where[product] = int(np.argmin(sizes))
        sizes[where[product]] += n
    return np.array([where[p] for p in products])


def respell(text: str, rng: random.Random) -> str:
    """Spells a review the way someone else might: bohat acha hai -> boht achha hay."""
    ways = (
        lambda w: re.sub(r"(?<=[^aeiou])[aeiou](?=[^aeiou])", "", w, count=1),
        lambda w: w.replace("aa", "a", 1) if "aa" in w else re.sub(r"a(?=[^aeiou])", "aa", w, count=1),
        lambda w: w.replace("ee", "i", 1) if "ee" in w else re.sub(r"i(?=[^aeiou])", "ee", w, count=1),
        lambda w: w.replace("q", "k") if "q" in w else w.replace("w", "v"),
        lambda w: w.replace("oo", "u", 1) if "oo" in w else re.sub(r"(?<=[^aeiou])o(?=[^aeiou])", "u", w, count=1),
        lambda w: w[:-1] + "ay" if w.endswith("ai") else w + "h" if w.endswith("a") else w,
    )
    return re.sub(r"[A-Za-z]{4,}", lambda m: rng.choice(ways)(m.group().lower()) or m.group() if rng.random() < 0.4 else m.group(), text)


class AsWritten(Spellings):
    """Takes every spelling as its own word, to see what the grouping is worth."""

    def __init__(self) -> None:
        super().__init__({})

    def name(self, word: str) -> str:
        return squeeze(word)


def judges(lessons: Lessons) -> tuple[list[Judge], np.ndarray]:
    fold = np.full(len(lessons.reviews), -1)
    for kind in (0, 2):
        at = np.flatnonzero(lessons.kind == kind)
        fold[at] = folds([lessons.reviews[i].product for i in at])
    return [lessons.judge(fold != k) for k in range(FOLDS)], fold


def main() -> None:
    spellings, groups, _ = learn_spellings()
    lessons = Lessons(spellings)
    each, fold = judges(lessons)
    umpires = [Umpire(judge, spellings) for judge in each]
    start = {"daraz": 0, "english_clothes": int(np.flatnonzero(lessons.kind == 2)[0])}
    with Path(__file__).with_name("judged.csv").open(newline="") as file:
        judged = list(csv.DictReader(file))
    places = [start[row["file"]] + int(row["row"]) for row in judged]

    scores: dict[str, object] = {"firstLook": FIRST_LOOK}
    for part in ("building", "last"):
        whole, topics = Counter(), Counter()
        for row, at in zip(judged, places, strict=True):
            if row["part"] != part:
                continue
            read = umpires[fold[at]].read(lessons.reviews[at].text)
            assert read
            if row["whole"] in ("happy", "unhappy"):
                whole["clear"] += 1
                whole["answered"] += read.says != "unclear"
                whole["right"] += read.says == row["whole"]
            for topic, view in (pair.split(":") for pair in row["topics"].split()):
                if view != "mixed":
                    said = read.topics.get(topic)
                    topics["clear"] += 1
                    topics["answered"] += bool(said) and said.says != "unclear"
                    topics["right"] += bool(said) and said.says == view
        scores[part] = {"whole": dict(whole), "topics": dict(topics)}
        print(part, scores[part])

    # Does the answer change when only the spelling does? And do the same words still decide it?
    plain = Lessons(AsWritten())
    without, _ = judges(plain)
    clear = [at for row, at in zip(judged, places, strict=True) if row["file"] == "daraz" and row["whole"] in ("happy", "unhappy")]
    flips, kept = Counter(), {"grouped": [], "asWritten": []}
    rounds = 5
    for seed in range(rounds):
        rng = random.Random(seed)
        for at in clear:
            text = lessons.reviews[at].text
            other = respell(text, rng)
            for name, judge, its in (("grouped", each[fold[at]], spellings), ("asWritten", without[fold[at]], plain_spellings)):
                (a, pushed_a), (b, pushed_b) = (judge.read(tokens(t, its)) for t in (text, other))
                flips[name] += (a > 0) != (b > 0)
                if (a > 0) == (b > 0) and len(pushed_a) == len(pushed_b) >= 6:
                    top_a, top_b = (set(np.argsort(-p * np.sign(a))[:3]) for p in (pushed_a, pushed_b))
                    kept[name].append(len(top_a & top_b) / 3)
    n = rounds * len(clear)
    scores["respelled"] = {
        "reviews": len(clear),
        "rounds": rounds,
        "grouped": flips["grouped"] / n,
        "asWritten": flips["asWritten"] / n,
        "sameWordsGrouped": float(np.mean(kept["grouped"])),
        "sameWordsAsWritten": float(np.mean(kept["asWritten"])),
    }
    print(scores["respelled"])
    stars = [
        (r.stars > 3) == (row["whole"] == "happy")
        for row, at in zip(judged, places, strict=True)
        if row["whole"] in ("happy", "unhappy") and (r := lessons.reviews[at]).stars != 3
    ]
    labels = [
        (r.label == "Positive") == (row["whole"] == "happy")
        for row, at in zip(judged, places, strict=True)
        if row["whole"] in ("happy", "unhappy") and (r := lessons.reviews[at]).label in ("Positive", "Negative")
    ]
    scores["agree"] = {"stars": sum(stars) / len(stars), "starsOf": len(stars), "labels": sum(labels) / len(labels), "labelsOf": len(labels)}
    print(scores["agree"])
    scores["learnedFrom"] = {
        "daraz": int((lessons.first & (lessons.kind == 0) & (lessons.happy >= 0)).sum()),
        "comments": int((lessons.first & (lessons.kind == 1)).sum()),
        "english": int((lessons.first & (lessons.kind == 2)).sum()),
    }
    scores["spellings"] = {
        "words": sum(1 for o in groups.values() if o),
        "examples": {w: [w, *groups[w][:11]] for w in ("bohat", "nahi", "istemaal", "behtareen", "kharab")},
    }
    # The site shows these numbers, so they are written where it reads them.
    site = Path(__file__).resolve().parents[2] / "web" / "data" / "scores.json"
    site.write_text(json.dumps(scores, indent=1, ensure_ascii=False) + "\n")


plain_spellings = AsWritten()

if __name__ == "__main__":
    main()
