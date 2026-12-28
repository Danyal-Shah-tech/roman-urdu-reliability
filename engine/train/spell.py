"""Learns which spellings are the same word, from how they sound and the words around them."""

from __future__ import annotations

import csv
import re
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

from teesra.spelling import bones, distance, squeeze
from train.sources import Review


def words_in(text: str) -> list[str]:
    return [squeeze(w) for w in re.findall(r"[a-z]+", re.sub(r"['’`]", "", text.lower()))]


def neighbours(docs: list[list[str]], counts: Counter[str], least: int = 8, size: int = 80) -> dict[str, np.ndarray]:
    """A direction for every common word, from the company it keeps (PPMI, then SVD)."""
    common = [w for w, c in counts.items() if c >= least]
    at = {w: i for i, w in enumerate(common)}
    seen = np.zeros((len(common), len(common)))
    for doc in docs:
        ids = [at.get(w, -1) for w in doc]
        for i, a in enumerate(ids):
            for j in range(i + 1, min(len(ids), i + 4)):
                if a >= 0 and ids[j] >= 0:
                    seen[a, ids[j]] += 1 / (j - i)
                    seen[ids[j], a] += 1 / (j - i)
    rows = seen.sum(1) + 1e-9
    columns = rows**0.75 / (rows**0.75).sum()
    with np.errstate(divide="ignore"):
        ppmi = np.maximum(np.log(seen / (rows[:, None] * columns[None])) - 1, 0)
    # The largest directions of a symmetric matrix times itself: a few rounds of block power steps.
    q = np.random.default_rng(0).normal(size=(len(common), size + 20))
    for _ in range(12):
        q, _r = np.linalg.qr(ppmi.T @ (ppmi @ q))
    u, s, _v = np.linalg.svd(ppmi @ q, full_matrices=False)
    e = u[:, :size] * np.sqrt(s[:size])
    e /= np.linalg.norm(e, axis=1, keepdims=True) + 1e-9
    return {w: e[i] for w, i in at.items()}


def by_hand() -> tuple[dict[str, str], set[frozenset[str]]]:
    """The short list that settles what sound and company get wrong."""
    together: dict[str, str] = {}
    apart: set[frozenset[str]] = set()
    with Path(__file__).with_name("spellings.csv").open(newline="") as file:
        for row in csv.DictReader(file):
            for word in row["others"].split():
                if row["keep"] == "together":
                    together[word] = row["name"]
                else:
                    apart.add(frozenset((word, row["name"])))
    return together, apart


def groups(reviews: list[Review]) -> tuple[dict[str, list[str]], Counter[str]]:
    docs = [list(d) for d in dict.fromkeys(tuple(words_in(r.text)) for r in reviews) if d]
    counts = Counter(w for d in docs for w in d)
    company = neighbours(docs, counts)
    together, apart = by_hand()
    # In a fixed order, so that learning again gives exactly the same engine.
    names = sorted(set(together.values()) | {w for pair in apart for w in pair if w not in together})
    found: dict[str, list[str]] = {name: [w for w, n in together.items() if n == name] for name in names}
    heads: dict[str, list[str]] = defaultdict(list)
    for name in names:
        heads[bones(name)].append(name)
    for word, count in counts.most_common():
        if count < 2 or len(word) < 2 or word in together or word in found:
            continue
        frame, best = bones(word), None
        for head in heads[frame]:
            if frozenset((word, head)) in apart:
                continue
            far, limit = distance(word, head), 0.55 if len(frame) > 2 else 0.42
            alike = float(company[word] @ company[head]) if word in company and head in company else None
            if alike is None:
                fits, score = far <= limit, -far
            else:
                fits = (far <= limit and alike > 0.15) or (far <= limit * 1.7 and alike > 0.42)
                fits, score = fits and not (count >= 30 and alike < 0.2), alike - far
            if fits and (best is None or score > best[0]):
                best = (score, head)
        if best:
            found[best[1]].append(word)
        else:
            heads[frame].append(word)
            found[word] = []
    return {name: sorted(others, key=lambda w: -counts[w]) for name, others in found.items()}, counts
