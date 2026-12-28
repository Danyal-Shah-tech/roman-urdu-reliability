import pytest

from teesra import umpire
from teesra.spelling import bones, distance, squeeze

spellings = umpire().spellings


@pytest.mark.parametrize(
    "words",
    [
        "bohat bohot bht boht bhot bahut",
        "nahi nai nhi nahin",
        "istemaal istemal istamal istimaal",
        "behtareen behtreen behtereen",
        "zabardast zbrdst zabrdast",
        "quality qualty qulity",
        "delivery dilivery",
    ],
)
def test_one_word_many_spellings(words):
    assert len({spellings.name(w) for w in words.split()}) == 1


@pytest.mark.parametrize("pair", ["bura bara", "bari buri", "kam kaam", "pehla peela", "hai hi", "rang range", "masla masool", "acha bacha"])
def test_different_words_stay_apart(pair):
    a, b = pair.split()
    assert spellings.name(a) != spellings.name(b)


def test_a_spelling_nobody_used_before_is_guessed():
    assert spellings.name("zabaardast") == "zabardast"
    assert spellings.name("BEHTAREEEEN") == "behtareen"
    assert spellings.name("xqzt") == "xqzt"


def test_sound():
    assert squeeze("Achaaaaa") == "achaa"
    assert bones("bohat") == bones("bht")
    assert distance("kharab", "khrab") < distance("kharab", "khatam")
    assert distance("acha", "acha") == 0
