'''Local, script-aware conversion. Never rewrite Latin spans or punctuation.'''
from functools import lru_cache
import unicodedata

import regex

from ..core.languages import resolve_language

RUN = regex.compile(r"[\p{Han}\p{Katakana}\p{Hiragana}ー]+|[\p{L}--\p{Latin}][[\p{L}\p{M}\u200c\u200d]--\p{Latin}]*", regex.V1)
ISO = dict(ru="rus", el="ell", ar="ara", ur="urd", fa="fas", uk="ukr", he="heb", ko="kor",
           bn="ben", ta="tam", te="tel", kn="kan", ml="mal", pa="pan", gu="guj", mr="mar",
           hi="hin", sr="srp", bg="bul", kk="kaz", be="bel", mk="mkd", yi="yid")
COMMON = {
    "آپ": "aap", "کیسے": "kaise", "ہیں": "hain", "میں": "main", "ہے": "hai", "اور": "aur",
    "مرحبا": "marhaba", "مرحبًا": "marhaban", "كيف": "kayf", "حالك": "halak", "السلام": "as-salam",
    "عليكم": "alaykum", "شكرا": "shukran", "こんにちは": "konnichiwa", "こんばんは": "konbanwa",
    "நீங்கள்": "neengal", "இருக்கிறீர்கள்": "irukkireergal", "வணக்கம்": "vanakkam",
    "ಕನ್ನಡ": "kannada", "മലയാളം": "malayalam", "ਪੰਜਾਬੀ": "punjabi", "বাংলা": "bangla",
}


@lru_cache(maxsize=1)
def universal():
    from uroman import Uroman
    return Uroman()


@lru_cache(maxsize=1)
def japanese():
    from pykakasi import kakasi
    return kakasi()


def convert(run, code):
    run = unicodedata.normalize("NFC", run)
    if run in COMMON:
        return COMMON[run]
    if regex.search(r"[\p{Katakana}\p{Hiragana}]", run) or (code == "ja" and regex.search(r"\p{Han}", run)):
        return " ".join(item["hepburn"] for item in japanese().convert(run))
    if regex.search(r"\p{Han}", run):
        from pypinyin import lazy_pinyin
        return " ".join(lazy_pinyin(run))
    if regex.search(r"\p{Thai}", run):
        from pythainlp.transliterate import romanize as thai
        return thai(run)
    text = universal().romanize_string(run, lcode=ISO.get(code))
    if regex.search(r"\p{Tamil}", run):
        return text.replace("ii", "ee").replace("ngk", "ng").replace("rkal", "rgal")
    return text


def romanize(word, language):
    code, _ = resolve_language(language)
    if regex.search(r"[\p{Katakana}\p{Hiragana}]", word):
        code = "ja"
    return RUN.sub(lambda m: convert(m.group(), code) or m.group(), word)
