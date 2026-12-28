"""The engine's front door. Reviews are read in memory and nothing is kept."""

from __future__ import annotations

import re
from collections import Counter
from typing import Annotated

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from teesra import umpire
from teesra.umpire import Reading

MOST, LONGEST = 500, 3000
app = FastAPI(title="Teesra engine", docs_url=None, redoc_url=None, openapi_url=None)
umpire()  # load what it learned before the first question


class Review(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: Annotated[str, Field(max_length=LONGEST)]
    stars: Annotated[int, Field(ge=1, le=5)] | None = None


class Ask(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reviews: Annotated[list[Review], Field(min_length=1, max_length=MOST)]


@app.get("/api/decide")
def ready() -> dict[str, bool]:
    """The page calls this when it opens, so the engine is awake by the time someone pastes."""
    return {"ready": True}


@app.post("/api/decide")
def decide(ask: Ask) -> JSONResponse:
    return JSONResponse(decision([(r.text, r.stars) for r in ask.reviews]))


def decision(reviews: list[tuple[str, int | None]]) -> dict:
    """Reads every review. The page counts them and makes the calls, because there the line can be moved."""
    engine, seen, read = umpire(), set(), []
    skipped = Counter(same=0, urdu=0, empty=0)
    for text, stars in reviews:
        text = text.strip()
        key = re.sub(r"[\W_]+", "", text.lower())
        if not key:
            skipped["empty"] += 1
        elif key in seen and len(key) > 12:  # "good" twice is two buyers; a whole sentence twice is one, pasted again
            skipped["same"] += 1
        elif len(re.findall(r"[\u0600-\u06ff]", text)) > len(re.findall(r"[a-zA-Z]", text)):
            skipped["urdu"] += 1
        elif (result := engine.read(text, stars)) is None:
            skipped["empty"] += 1
        else:
            read.append(result)
        seen.add(key)
    return {"reviews": [_shown(r) for r in read], "skipped": dict(skipped)}


def _shown(r: Reading) -> dict:
    """Places in the text are pairs of start and end, in letters as JavaScript counts them."""
    at = _places(r.text)
    return {
        "text": r.text,
        "stars": r.stars,
        "says": r.says,
        "why": [[at[a], at[b]] for a, b in r.why],
        "topics": {
            topic: {"says": s.says, "strength": round(abs(s.score), 2), "piece": [at[s.piece[0]], at[s.piece[1]]], "why": [[at[a], at[b]] for a, b in s.why]}
            for topic, s in r.topics.items()
        },
    }


def _places(text: str) -> range | list[int]:
    """JavaScript counts most emoji as two letters. Python counts one."""
    if text.isascii():
        return range(len(text) + 1)
    places = [0]
    for letter in text:
        places.append(places[-1] + (2 if ord(letter) > 0xFFFF else 1))
    return places


@app.exception_handler(RequestValidationError)
async def not_understood(_, error: RequestValidationError) -> JSONResponse:
    kinds = {(e["type"], e["loc"][-1]) for e in error.errors()}
    if ("too_long", "reviews") in kinds:
        return JSONResponse({"message": f"That’s more than {MOST} reviews. {MOST} is plenty for a fair decision, so take some out."}, 413)
    if any(kind == "string_too_long" for kind, _ in kinds):
        return JSONResponse({"message": "One of those reviews is longer than 3,000 letters. Put each review on its own line."}, 413)
    return JSONResponse({"message": "That request wasn’t understood."}, 422)
