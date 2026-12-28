"""Reads the three products that visitors can open on the site: python -m train.examples"""

from __future__ import annotations

import json
from pathlib import Path

from main import decision
from train import sources

OUT = Path(__file__).resolve().parents[2] / "web" / "data" / "examples"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for product, name in sources.SHOWN.items():
        read = decision([(r.text, r.stars) for r in sources.daraz() if r.product == product])
        (OUT / f"{name}.json").write_text(json.dumps(read, ensure_ascii=False, separators=(",", ":")) + "\n")
        print(name, len(read["reviews"]), read["skipped"])


if __name__ == "__main__":
    main()
