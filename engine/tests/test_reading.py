import pytest

from teesra import umpire

read = umpire().read


def says(text):
    return {topic: said.says for topic, said in read(text).topics.items()}


@pytest.mark.parametrize(
    ("text", "want"),
    [
        ("size theek hai koi masla nahi, lekin rang tasveer se alag hai", {"size": "happy", "colour": "unhappy"}),
        ("kapra acha hai par size chota hai", {"quality": "happy", "size": "unhappy"}),
        ("quality achi nahi hai, 2 dhulai ke baad rang utar gaya", {"quality": "unhappy", "colour": "unhappy"}),
        ("mayar nahi theek tha", {"quality": "unhappy"}),
        ("battery 1 din b nahi chalti", {"works": "unhappy"}),
        ("price bht ziyada hai", {"price": "unhappy"}),
        ("bohat kam qeemat mein achi cheez", {"price": "happy"}),
        ("order abhi tak nahi mila", {"delivery": "unhappy"}),
        ("maza nahi aya", {}),
        ("Fast delivery and good packing", {"delivery": "happy"}),
        ("fabric is great but too small", {"quality": "happy", "size": "unhappy"}),
    ],
)
def test_what_is_said_about_each_thing(text, want):
    assert says(text) == want


def test_the_shops_own_questions_are_not_opinions():
    assert says("Material Quality:good Fit:good Style:good") == {"quality": "happy", "size": "happy", "colour": "happy"}
    said = says("Material Quality:bohat ghatiya stuff Fit:Large order ki thi M bheja hai")
    assert said["quality"] == "unhappy"
    assert said["size"] == "unhappy"


@pytest.mark.parametrize(
    ("text", "want"),
    [
        ("bht achi cheez hai", "happy"),
        ("bilkul bekar cheez mat lena", "unhappy"),
        ("bura nahi hai", "happy"),
        ("😡😡 fazool", "unhappy"),
        ("not bad at all", "happy"),
        ("acha nahi hai", "unhappy"),
    ],
)
def test_whole_review(text, want):
    assert read(text).says == want


@pytest.mark.parametrize("text", ["ok", "masla hai", "delivery late thi"])
def test_faint_praise_and_plain_complaints_are_not_overdone(text):
    assert read(text).says in ("unclear", "unhappy")


@pytest.mark.parametrize("text", ["may ny xil mangwaya tha aur mujhy l mila hai", "Fit:Large order ki thi M bheja hai", "ordered xl but got medium"])
def test_the_wrong_size_came(text):
    size = read(text).topics["size"]
    assert size.says == "unhappy"
    assert len(size.why) == 2


@pytest.mark.parametrize("text", ["medium mangwaya tha aur medium hi mila, perfect", "bachay ke l mangwaya tha acha mila"])
def test_the_right_size_came(text):
    size = read(text).topics.get("size")
    assert size is None or size.says != "unhappy"


@pytest.mark.parametrize("text", ["colour same as picture", "bilkul same as described", "color exactly same as shown in the picture"])
def test_the_same_as_shown_is_praise(text):
    assert read(text).says == "happy" and says(text) == {"colour": "happy"}


@pytest.mark.parametrize("text", ["not same as picture", "colour is not the same as shown", "same as picture nahi hai"])
def test_not_the_same_as_shown_is_a_complaint(text):
    assert says(text) == {"colour": "unhappy"}


def test_sending_it_back_is_not_about_delivery_unless_that_went_wrong():
    assert says("size small aya wapis kar diya") == {"size": "unhappy"}
    assert says("size chota tha return nahi kar rahe") == {"size": "unhappy", "delivery": "unhappy"}
    assert says("wapis kar diya") == {"delivery": "unhappy"}


def test_no_problem_is_praise():
    assert read("koi masla nahi").chance > read("masla hai").chance


def test_reasons_point_into_the_text():
    text = "kapra acha hai par size chota hai"
    said = read(text).topics["size"]
    assert text[slice(*said.piece)] == "par size chota hai"
    assert [text[a:b] for a, b in said.why] == ["chota"]


def test_the_score_is_the_sum_of_the_words():
    engine = umpire()
    from teesra.reading import tokens

    words = tokens("shirt ka kapra bohat acha hai", engine.spellings)
    score, push = engine.judge.read(words)
    assert score == pytest.approx(engine.judge.bias + push.sum())


def test_nothing_to_read():
    assert read("") is None
    assert read("123 !!") is None
    assert read("آپ کا شکریہ") is None or read("آپ کا شکریہ").topics == {}
