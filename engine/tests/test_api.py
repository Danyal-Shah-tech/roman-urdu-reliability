from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def ask(*reviews):
    return client.post("/api/decide", json={"reviews": [r if isinstance(r, dict) else {"text": r} for r in reviews]})


def test_ready():
    assert client.get("/api/decide").json() == {"ready": True}


def test_decision():
    body = ask({"text": "size chota hai", "stars": 4}, "size bilkul theek hai", "bht achi quality").json()
    assert [r["stars"] for r in body["reviews"]] == [4, None, None]
    assert [r["topics"]["size"]["says"] for r in body["reviews"][:2]] == ["unhappy", "happy"]
    assert body["reviews"][2]["says"] == "happy"


def test_the_same_review_pasted_twice_counts_once():
    body = ask("Size chota hai, wapis kar diya", "size chota hai wapis kar diya!", "good", "good").json()
    assert len(body["reviews"]) == 3
    assert body["skipped"] == {"same": 1, "urdu": 0, "empty": 0}


def test_what_it_cannot_read_is_said():
    assert ask("کپڑا بہت اچھا ہے", "...", "acha hai").json()["skipped"] == {"same": 0, "urdu": 1, "empty": 1}


def test_places_match_javascript_after_an_emoji():
    text = "😍 size chota hai"
    said = ask(text).json()["reviews"][0]["topics"]["size"]
    start, end = said["why"][0]
    assert text.encode("utf-16-le")[start * 2 : end * 2].decode("utf-16-le") == "chota"


def test_limits():
    assert ask(*["acha"] * 501).status_code == 413
    assert "500" in ask(*["acha"] * 501).json()["message"]
    assert ask("a" * 3001).status_code == 413
    assert ask().status_code == 422
    assert client.post("/api/decide", json={"reviews": [{"text": "a", "stars": 9}]}).status_code == 422
    assert client.post("/api/decide", json={"reviews": [{"text": "a", "name": "x"}]}).status_code == 422
