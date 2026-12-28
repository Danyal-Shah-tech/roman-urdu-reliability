"""Reads the review files the engine learns from. reviews/README.md says where each came from."""

from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path

HERE = Path(__file__).resolve().parents[2] / "reviews"

# The three products visitors can open on the site. The engine never learns from them.
SHOWN = {"MA305FA1KY528NAFAMZ": "shirts", "SU455FA18NJ18NAFAMZ": "watch", "OA551FA1B35TGNAFAMZ": "shoes"}


@dataclass(frozen=True, slots=True)
class Review:
    row: int
    text: str
    stars: int  # 0 when the file has none
    product: str
    label: str = ""


def _rows(name: str) -> list[dict[str, str]]:
    with (HERE / name).open(encoding="utf-8", errors="replace", newline="") as file:
        return list(csv.DictReader(file))


def daraz() -> list[Review]:
    return [Review(i, r["Reviews"].strip(), int(r["Rating"]), r["Product_ID"], r["Sentiment"]) for i, r in enumerate(_rows("daraz.csv"))]


def roman_urdu() -> list[Review]:
    """Everyday Roman Urdu comments, judged good, bad or neutral by the people who collected them."""
    with (HERE / "roman_urdu.csv").open(encoding="utf-8", errors="replace", newline="") as file:
        found = {r[0].strip(): "Negative" if r[1] == "Neative" else r[1] for r in csv.reader(file) if len(r) > 1 and r[0].strip()}
    return [Review(i, text, 0, "", label) for i, (text, label) in enumerate(found.items())]


def english() -> list[Review]:
    return [Review(i, r["review"], int(r["stars"]), f"en{r['product']}") for i, r in enumerate(_rows("english_clothes.csv"))]
