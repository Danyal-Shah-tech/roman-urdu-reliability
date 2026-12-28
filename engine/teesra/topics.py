"""Finds what a buyer is talking about, and which part of the review talks about it."""

from __future__ import annotations

import re

from .reading import BUYING, TROUBLE, Token

# Buyers' words for each topic, by spelling-group name or by pattern. Roman Urdu first, then English.
# The first list settles the topic. The second only counts where nothing in the first is said nearby.
_WORDS: dict[str, tuple[str, str]] = {
    "size": (
        r"""siz\w* fit fits fitted fitting\w* fiting\w* naap paimaish tang tight dheel\w* dhel[aei] loose loos lambai lambi lamba chorai gardan galay gala neck
        skrh\w* skr sukar\w* sukr\w* sikur\w* shrink\w* shrunk shrank xs xl xil ail xxl xxxl kalayi jasamat smaller larger bigger shorter length waist petite baazu huge oversized boxy baggy roomy snug cropped clingy""",
        r"""foot""",
    ),
    "colour": (
        r"""rang\w* (?!colony)colou?r\w*
        tasweer image images print pattern listed display fade\w* faded mutabqat tashheer ishtihar advertised description tafseel website_par""",
        r"""dikha\w* dekha(?:ya|ye|yi) dukha\w* wazahat shown jaisay wohi same""",
    ),
    "price": (
        r"""qeemat\w* price\w* rate rates paison paisa rupay rupees rs sasta mehnga mehghan costly cheap cheaper expensive discount discunt muashi saudey soda deal ofer offer affordable budget""",
        r"""munasib worth value money sale raqam""",
    ),
    "delivery": (
        r"""tarseel deliver\w* parcel packag\w* packing packed dabba dabbay box courier koryir rider ship\w* dispatch\w* dspich pouncha\w* pohanch\w* pohnch\w* pounch\w*
        mousool wusool masool bar_waqat wapis wapsi return\w* refund\w* exchange\w* replace\w* missing gayab service khidmat""",
        r"""jaldi late der received receive bhej\w* bheja bheji bhaij\w* seller vendor vindr intzaar milee""",
    ),
    "quality": (
        r"""quality\w* qualit mayar\w* miyaar\w* mayaar\w* miyar\w* kapra kapray kapron cloth fabric\w* stuff material\w* mawaad mitril maadi maday madday cotton roi resham lawn silai stitch\w* tankay
        tane naram soft khurd\w* rough patl\w* thin thick mota moti motay mouti mazboot\w* paidaar durable strong phat\w* phata toot\w* toota tear torn ripped hole holes surakh dhaag\w* thread\w*
        chamra chamray leather rexine rekseen plastic\w* silicon\w* steel naqli original copy fake ghatiya comfort\w* aramday aramdeh pursukoon raahat garam warm finishing istehkaam jersey haalat condition texture comfy scratchy itchy sheer thru cheaply stained rust expire expired""",
        r"""halka halki halkay aram arram asli banaya bana class cheap_looking""",
    ),
    "works": (
        r"""work works working worked battery batt?e?r?y? batter bttery charg\w* connect\w* bluetooth app apps alarm\w* ularam notification\w* waterproof sensor\w* blade\w* kaat\w* kaatna cut cuts cutting cutter\w*
        slic\w* chop\w* dicing sharp result\w* asar\w* effect\w* sound awaz audio bass camera display screen button buttons motor pump function\w* features khususiyaat performance karkardagi monitor steps calorie tracker speed""",
        r"""kaam chal chalta chalti chalte chalay chalana chalne istemaal used using asan aasani easy helpful madadgaar mufeed faida time set adjust taiz""",
    ),
}
TOPICS = tuple(_WORDS)


# "bara" is big, but "bara mushkil" is very hard, and a "chhota bhai" is a little brother. These are about size only
# when the sentence says so of the thing itself: "bohat bara hai", "runs small".
_BIG = "chota choti chotay chote chhota chhoti chhotay chhootey chhotey bara barra barri bari barray barha big large small short long huge"
_IS = {
    "hai",
    "hain",
    "tha",
    "thi",
    "thay",
    "ho",
    "hota",
    "hoti",
    "hotay",
    "hua",
    "hui",
    "aya",
    "aaya",
    "aayi",
    "aye",
    "nikla",
    "nikli",
    "niklay",
    "lag",
    "laga",
    "lagi",
    "raha",
    "rahi",
    "gaya",
    "gayi",
    "nahi",
    "mila",
    "mili",
}
_RUNS = {"is", "was", "are", "were", "runs", "run", "ran", "too", "very", "bit", "little", "so", "way", "quite", "looks", "fits", "fit"}
# A colour's name is about colour only when it is the wrong one, the right one, or next to the word itself.
_SHADES = (
    "safaid peela peelay peeli neela neelay surkh siyah kala kaala kaali kali laal yellow white black red blue green grey gray pink maroon navy golden brown"
)
_SENT = r"jagah bajaye bijae instead ghalat bhej\w* bheja bheji bhaij\w* bhaijtay mangwa\w* mangaya mila mili nikla nikli not rang color utar\w*"


def _finder(words: str) -> re.Pattern[str]:
    return re.compile("(?:" + "|".join(words.split()) + ")")


_SURE = {topic: _finder(sure) for topic, (sure, _) in _WORDS.items()}
_MAYBE = {topic: _finder(maybe) for topic, (_, maybe) in _WORDS.items()}

_BIG_WORD, _SHADE, _SENT_WORD = _finder(_BIG), _finder(_SHADES), _finder(_SENT)


def _about_size(words: list[Token], i: int) -> bool:
    after = words[i + 1].name if i + 1 < len(words) and words[i + 1].part == words[i].part else ""
    before = words[i - 1].text if i else ""
    return after in _IS or before in _RUNS or any(_SURE["size"].fullmatch(w.name) for w in words[max(0, i - 2) : i + 3])


# Words that say it went wrong, or right, for one topic though they mean nothing by themselves.
_LEANS: dict[str, tuple[tuple[re.Pattern[str], float], ...]] = {
    topic: tuple((_finder(words), push) for words, push in pairs)
    for topic, pairs in {
        "size": (
            (
                r"chota choti chotay chote chhota chhoti chhotay chhootey chhotey bara barri bari barray big small large huge oversized boxy baggy clingy tang tight dheel\w* dhel[aei] loose loos farq faraq mukhtalif alag different skrh\w* sukar\w* sukr\w* shrink\w* shrunk shrank ghalat issue bajaye jagah smaller larger bigger shorter",
                -1.7,
            ),
            (r"perfect perfectly durust sahi exact foot fits fit true", 0.7),
        ),
        "colour": (
            (r"mukhtalif alag different dosra dosri dosray doosra ghalat fade\w* bajaye bijae jagah instead khatam utar\w* aur_hai dhundla\w*", -1.3),
            (r"mutabiq same wohi exact exactly", 0.8),
        ),
        "price": ((r"mehnga mehghan costly expensive overpriced", -2.4), (r"ziyada high", -2.2), (r"sasta munasib kam cheap affordable worth reasonable", 1.0)),
        "delivery": (
            (r"late intzaar ghalat missing gayab toota tooti damage\w* damaged adhoora wapis return\w* refund\w* never slow der", -2.4),
            (r"jaldi fast quick quickly time free muft", 1.0),
        ),
        "quality": (
            (r"phat\w* phata toot\w* toota torn ripped hole holes surakh patl\w* thin rough scratchy itchy cheaply cheap naqli fake expire expired rust", -1.0),
        ),
        "works": ((r"mushkil masla band stopped atak\w* adjust kam waek weak slow", -1.0), (r"asan aasani easy", 0.8)),
    }.items()
}

# True of every topic.
_ALWAYS = (
    (_finder("masla issue issues problem problems shikayat complaint complaints nuqs kharabi ghalti"), -1.0),
    (_finder("theek ok okay sahi fine"), 0.8),
)

BUT = {"lekin", "but", "however", "although", "though", "agarchay", "halaank", "halanke", "albata", "jabkay", "jabke", "warna", "taham", "except", "siwaye"}
_SOFT_BUT = {"par", "per", "pr", "bas", "bus"}  # "but" only after a finished sentence; otherwise "on" or "enough"
_AND = {"aur", "and", "neez", "phir", "jab", "kyunkay", "kyunke", "kiunkay", "because", "since", "plus", "also", "while"}
_VERB = {
    "hai",
    "hain",
    "tha",
    "thi",
    "thay",
    "the",
    "nahi",
    "ho",
    "raha",
    "rahi",
    "rahay",
    "gaya",
    "gayi",
    "gaye",
    "gai",
    "kiya",
    "karta",
    "karti",
    "karte",
    "is",
    "was",
    "are",
    "were",
    "mila",
    "mili",
    "milay",
    "aya",
    "aayi",
    "aaya",
    "nikla",
    "nikli",
    "hua",
    "hui",
    "huay",
    "karen",
}

# Shops ask about these by name, and buyers answer after the colon: "Material Quality:good Fit:large".
_ASKED = re.compile(
    r"\b(?:(?P<quality>material(?:\s+quality)?|(?:build\s+|print\s+)?quality|fabric|stitching|comfort)|(?P<size>fit|size|fitting)|(?P<colour>colou?r|style|design|appearance)"
    r"|(?P<works>performance|battery(?:\s+life)?|ease\s+of\s+use|sound(?:\s+quality)?|functionality|effectiveness)|(?P<price>value\s+for\s+money|price|value)|(?P<delivery>delivery|packaging|packing|service))\s*:",
    re.I,
)


# A few phrases mean something their words don't: "kam miyaar" is poor quality, though "kam qeemat" is good news.
_KAM, _GOT = r"(?:kam|kaam|low|poor)", r"(?:mila|mili|milay|aya|aayi|aaya|pouncha\w*|bheja|bheji|mousool)"
_NOT_POST = {
    "maza",
    "pasand",
    "samajh",
    "nazar",
    "faida",
    "experience",
    "tajurbah",
    "masla",
    "farq",
    "khayalat",
    "yaqeen",
    "koi",
}  # "maza nahi aya" is about fun, not post
_SHOP = r"(?:tasweer|image|images|shown|displayed|display|described|description|advertised|advertisement|listed)"  # how the shop showed it
_PHRASES: tuple[tuple[str, bool, re.Pattern[str], float], ...] = tuple(
    (topic, sure, re.compile(rf"(?<!\S)(?:{phrase})(?!\S)"), push)
    for topic, sure, phrase, push in (
        ("", False, rf"(?:mat|na|nah|nahi|never|dont|not) (?:to )?(?:{BUYING.pattern})(?: karna| karen| karo)?", -4.0),  # a warning about the whole thing
        ("quality", True, rf"{_KAM} (?:miyaar|mayar|quality)|(?:rd|third|c) class|see thru|falling apart", -2.5),
        ("quality", True, r"well made", 1.5),
        ("price", True, rf"{_KAM} (?:qeemat|price|rates?|paison)", 1.0),
        (
            "price",
            True,
            r"(?:qeemat|price|rate) (?:kam|kaam) (?:honi|hona|ho|karo|karen)|(?:paisa|paison|paisay|raqam)(?: ki| ka| ko)? (?:zaya|barbaad|nuqsaan)",
            -2.5,
        ),
        (
            "delivery",
            True,
            rf"(?:not|didnt|never|nut) (?:receive|received|arrive|arrived|get)|nahi {_GOT}|{_GOT} (?:hi |bhi |b )?nahi|return (?:bhi |b |hi )?nahi",
            -2.5,
        ),
        ("delivery", False, r"mil (?:gaya|gayi)|(?:mila|mili) hai", 0.0),
        ("works", True, r"kaam (?:hi |bhi |b )?nahi|nahi (?:chal\w*|kaam)|chal(?:ti|ta|a|i)? nahi|not work\w*|doesnt work|stopped working", -2.5),
        ("colour", True, r"(?:waisa|jaisa|mutabiq|same) (?:bilkul |bhi |hi )*nahi|nahi (?:hi )?(?:waisa|jaisa)", -2.5),
        (
            "colour",
            True,
            r"(?:jaisa|waisa|same)(?: \S+){0,3} (?:dekha|dekhaya|dikhaya|tasweer|kahtay)(?: \S+){0,2} (?:waisa|wohi|same)|tasweer (?:ke |ki |k )?(?:jaisa|jaisay|jaisi|mutabiq|tarah|terhan)(?! nahi)|(?:waisa|same) hi (?:hai|tha|thi|mila|mili|nikla|nikli)",
            1.2,
        ),
        (
            "colour",
            True,
            rf"(?<!nahi )(?<!not )(?<!not the )(?:(?:exact|exactly|bilkul) )?same (?:as|like|to) (?:(?:it |is |was |in |on |the |given |shown |seen ){{0,3}}{_SHOP}|shown)(?! nahi)",
            2.0,
        ),
    )
)


def phrases(words: list[Token]) -> list[tuple[str, bool, int, int, float]]:
    """Topic, whether it settles the topic, first and last word, and push."""
    names, starts, at = " ".join(w.name for w in words), {}, 0
    for i, w in enumerate(words):
        starts[at] = i
        at += len(w.name) + 1
    found = []
    for topic, sure, find, push in _PHRASES:
        for m in find.finditer(names):
            first = starts[m.start()]
            if topic == "delivery" and push and any(w.name in _NOT_POST for w in words[max(0, first - 3) : first]):
                continue
            found.append((topic, sure, first, first + m.group().count(" "), push))
    return found


_SIZES = {"xs": 0, "s": 1, "small": 1, "m": 2, "medium": 2, "l": 3, "large": 3, "xl": 4, "xil": 4, "ail": 4, "xxl": 5, "xxxl": 6}
_ORDERED = re.compile(r"mangwa\w*|manga\w*|order\w*|kaha|bola|select\w*|chahiye|chahye|asked|bought")
_CAME = re.compile(r"mila|mili|mil|aya|aaya|aayi|bhej\w*|bheja|bheji|bhaij\w*|diya|di|nikla|nikli|received")
_GOT_ENGLISH = {"got", "received", "sent", "came", "get"}


def wrong_size(words: list[Token]) -> tuple[int, int] | None:
    """ "XL mangwaya tha aur L mila": one size ordered, another delivered. Gives the places of both."""
    ordered = came = None
    for i, w in enumerate(words):
        if w.text not in _SIZES:
            continue
        near, after = words[max(0, i - 2) : i + 4], words[i + 1 : i + 3]
        if any(_CAME.fullmatch(x.name) or _CAME.fullmatch(x.text) for x in after) or (i and words[i - 1].text in _GOT_ENGLISH):
            came = i
        elif len(w.text) == 1 and not any(_ORDERED.fullmatch(x.name) for x in after):
            continue  # a lone "l" is often short for "liye"
        elif any(_ORDERED.fullmatch(x.name) or _ORDERED.fullmatch(x.text) for x in near):
            ordered = i
    if ordered is None or came is None or _SIZES[words[ordered].text] == _SIZES[words[came].text] or abs(ordered - came) > 14:
        return None
    return min(ordered, came), max(ordered, came)


# "Size small aya, wapis kar diya" is about size. Sending it back is only about the post when nothing else is named, or when it goes wrong.
_RETURNED = _finder(r"wapis wapsi return\w* refund\w* exchange\w* replace\w*")
_REFUSED = {"nahi", "not", "never", "policy", "seller", "daraz", "paisa", "paison", "raqam", "money", "din", "days", "late", "der"}


def topics_in(words: list[Token]) -> dict[str, list[int]]:
    """The topics a piece is about, each with the places of the words that say so."""
    sure: dict[str, list[int]] = {}
    maybe: dict[str, list[int]] = {}
    for topic, settles, first, last, _ in phrases(words):
        if not topic:
            continue
        (sure if settles else maybe).setdefault(topic, []).extend(range(first, last + 1))
    sent = any(_SENT_WORD.fullmatch(w.name) for w in words)
    for i, w in enumerate(words):
        if _BIG_WORD.fullmatch(w.name) and _about_size(words, i):
            maybe.setdefault("size", []).append(i)
        elif sent and _SHADE.fullmatch(w.name):
            sure.setdefault("colour", []).append(i)
        for topic in TOPICS:
            if _SURE[topic].fullmatch(w.name) or _SURE[topic].fullmatch(w.text):
                sure.setdefault(topic, []).append(i)
            elif _MAYBE[topic].fullmatch(w.name) or _MAYBE[topic].fullmatch(w.text):
                maybe.setdefault(topic, []).append(i)
    others = any(topic != "delivery" for topic in sure) or "size" in maybe
    if others and all(_RETURNED.fullmatch(words[i].name) for i in sure.get("delivery", [])) and not any(w.name in _REFUSED for w in words):
        sure.pop("delivery", None)
    return sure or maybe


def no_trouble(words: list[Token], turned: dict[int, int]) -> set[int]:
    """Places of "koi masla nahi": trouble that a "nahi" takes away, and the "nahi" itself."""
    return {at for i, by in turned.items() if words[i].name in TROUBLE for at in (i, by)}


def lean(topic: str, words: list[Token], turned: dict[int, int]) -> dict[int, float]:
    """How far each word leans the answer for this one topic. A "nahi" turns the lean around."""
    found: dict[int, float] = {}
    for find, push in (*_ALWAYS, *_LEANS[topic]):
        for i, w in enumerate(words):
            if topic == "size" and _BIG_WORD.fullmatch(w.name) and not _about_size(words, i):
                continue
            if find.fullmatch(w.name) or find.fullmatch(w.text):
                found[i] = -push * 0.7 if i in turned else push
    for its, _, first, last, push in phrases(words):
        if its == topic and push:
            for i in range(first, last + 1):
                found[i] = push / (last - first + 1)
    return found


def asked(text: str) -> tuple[str, list[tuple[int, str]]]:
    """The text with the shop's own questions blanked out, where each answer starts, and its topic."""
    found = [(m.start(), m.end(), next(t for t, said in m.groupdict().items() if said)) for m in _ASKED.finditer(text)]
    for start, end, _ in found:
        text = text[:start] + "." + " " * (end - start - 1) + text[end:]  # same length, so places still match
    return text, [(end, topic) for _, end, topic in found]


def pieces(words: list[Token]) -> list[tuple[int, int, bool]]:
    """Cuts a review where the subject can change. Each piece is start, end, and whether a "but" leads into it."""
    cuts: list[tuple[int, bool]] = [(0, False)]
    for i, w in enumerate(words):
        start = cuts[-1][0]
        if i - start < 2:
            continue
        finished = words[i - 1].name in _VERB
        said = any(x.name in _VERB for x in words[start:i])
        if w.part != words[i - 1].part:
            cuts.append((i, False))
        elif (w.name in BUT or (w.name in _SOFT_BUT and finished)) and len(words) - i >= 2:
            cuts.append((i, True))
        elif w.name in _AND and said and i - start >= 3 and len(words) - i >= 3:
            cuts.append((i, False))
    ends = [start for start, _ in cuts[1:]] + [len(words)]
    return [(a, b, but) for (a, but), b in zip(cuts, ends, strict=True) if b > a]
