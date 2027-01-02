"""Maps the language names the interface shows (or ISO codes) to Whisper language codes."""

NAMES = dict(pair.split(":") for pair in (
    "en:English zh:Chinese de:German es:Spanish ru:Russian ko:Korean fr:French ja:Japanese pt:Portuguese tr:Turkish "
    "pl:Polish ca:Catalan nl:Dutch ar:Arabic sv:Swedish it:Italian id:Indonesian hi:Hindi fi:Finnish vi:Vietnamese "
    "he:Hebrew uk:Ukrainian el:Greek ms:Malay cs:Czech ro:Romanian da:Danish hu:Hungarian ta:Tamil no:Norwegian "
    "th:Thai ur:Urdu hr:Croatian bg:Bulgarian lt:Lithuanian la:Latin mi:Maori ml:Malayalam cy:Welsh sk:Slovak "
    "te:Telugu fa:Persian lv:Latvian bn:Bengali sr:Serbian az:Azerbaijani sl:Slovenian kn:Kannada et:Estonian "
    "mk:Macedonian br:Breton eu:Basque is:Icelandic hy:Armenian ne:Nepali mn:Mongolian bs:Bosnian kk:Kazakh "
    "sq:Albanian sw:Swahili gl:Galician mr:Marathi pa:Punjabi si:Sinhala km:Khmer sn:Shona yo:Yoruba so:Somali "
    "af:Afrikaans oc:Occitan ka:Georgian be:Belarusian tg:Tajik sd:Sindhi gu:Gujarati am:Amharic yi:Yiddish lo:Lao "
    "uz:Uzbek fo:Faroese ht:Haitian_Creole ps:Pashto tk:Turkmen nn:Nynorsk mt:Maltese sa:Sanskrit lb:Luxembourgish "
    "my:Myanmar bo:Tibetan tl:Tagalog mg:Malagasy as:Assamese tt:Tatar haw:Hawaiian ln:Lingala ha:Hausa ba:Bashkir "
    "jw:Javanese su:Sundanese yue:Cantonese"
).split())
WHISPER = frozenset(NAMES)
NAMES.update(dict(pair.split(":") for pair in (
    "brx:Bodo doi:Dogri ks:Kashmiri kok:Konkani mai:Maithili mni:Manipuri or:Odia sat:Santali "
    "bho:Bhojpuri hne:Chhattisgarhi bgc:Haryanvi bhb:Bhili"
).split()))
CORE = frozenset("en as bn brx doi gu hi kn ks kok mai ml mni mr ne or pa sa sat sd ta te ur bho bhb".split())
FLEX = CORE | {"hne", "bgc"}
NAMES = {code: name.replace("_", " ") for code, name in NAMES.items()}
_BY_NAME = {name.lower(): code for code, name in NAMES.items()}


def resolve_language(value: str) -> tuple[str | None, bool]:
    """Returns (Whisper code or None for auto-detect, is_hinglish). Raises ValueError if unknown."""
    v = (value or "").strip().lower()
    if v in ("", "auto"):
        return None, False
    if v == "hinglish":
        return None, True
    if v in NAMES:
        return v, False
    if v in _BY_NAME:
        return _BY_NAME[v], False
    raise ValueError(f"Unknown language: {value!r}")
