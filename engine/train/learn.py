"""Logistic regression with L-BFGS, in NumPy only."""

from __future__ import annotations

from collections import deque

import numpy as np


class Sparse:
    """Rows of (slot, value) pairs."""

    def __init__(self, rows: list[tuple[np.ndarray, np.ndarray]], width: int) -> None:
        self.n, self.width = len(rows), width
        self.row = np.repeat(np.arange(self.n), [len(s) for s, _ in rows])
        self.slot = np.concatenate([s for s, _ in rows]) if rows else np.zeros(0, dtype=np.int64)
        self.value = np.concatenate([v for _, v in rows]) if rows else np.zeros(0)

    def dot(self, w: np.ndarray) -> np.ndarray:
        return np.bincount(self.row, self.value * w[self.slot], minlength=self.n)

    def back(self, r: np.ndarray) -> np.ndarray:
        return np.bincount(self.slot, self.value * r[self.row], minlength=self.width)


def fit(x: Sparse, y: np.ndarray, weight: np.ndarray, c: float = 4.0, steps: int = 200) -> tuple[np.ndarray, float]:
    """Weights and bias that fit y (0 or 1) best, kept small by an L2 penalty."""

    def loss(p: np.ndarray) -> tuple[float, np.ndarray]:
        w, b = p[:-1], p[-1]
        z = x.dot(w) + b
        r = weight * (1 / (1 + np.exp(-np.clip(z, -30, 30))) - y)
        value = float((weight * (np.logaddexp(0, z) - y * z)).sum() * c + 0.5 * (w @ w))
        return value, np.append(x.back(r) * c + w, r.sum() * c)

    p = np.zeros(x.width + 1)
    value, grad = loss(p)
    memory: deque = deque(maxlen=12)
    for _ in range(steps):
        q, kept = grad.copy(), []
        for s, d, rho in reversed(memory):
            a = rho * (s @ q)
            q -= a * d
            kept.append(a)
        if memory:
            s, d, _r = memory[-1]
            q *= (s @ d) / (d @ d)
        for (s, d, rho), a in zip(memory, reversed(kept), strict=True):
            q += s * (a - rho * (d @ q))
        slope, step = -(grad @ q), 1.0 if memory else 1.0 / max(1.0, float(np.linalg.norm(grad)))
        for _try in range(30):
            new = p - step * q
            new_value, new_grad = loss(new)
            if new_value <= value + 1e-4 * step * slope:
                break
            step *= 0.5
        else:
            break
        s, d = new - p, new_grad - grad
        if s @ d > 1e-12:
            memory.append((s, d, 1 / (s @ d)))
        done = value - new_value < 1e-6 * max(1.0, abs(value))
        p, value, grad = new, new_value, new_grad
        if done:
            break
    return p[:-1], float(p[-1])
