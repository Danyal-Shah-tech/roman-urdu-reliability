"""Teesra's engine: reads shop reviews written in Roman Urdu or English."""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path

import numpy as np

from .reading import Judge
from .spelling import Spellings
from .umpire import Umpire

_DATA = Path(__file__).resolve().parents[1] / "data"


@cache
def umpire() -> Umpire:
    """The engine with what it has learned, loaded once."""
    with np.load(_DATA / "judge.npz") as file:
        judge = Judge(file["weights"].astype(np.float64), file["idf"].astype(np.float64), float(file["bias"]))
    groups = json.loads((_DATA / "spellings.json").read_text())
    return Umpire(judge, Spellings({name: others.split() for name, others in groups.items()}))
