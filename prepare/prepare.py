"""Turn a plain Arabic text into a prepared book for MSA Muscle.

Usage: python prepare.py book.txt out.json --db camel_morph_msa_v1.0.db

book.txt starts with "key: value" lines (title, titleEn, author, source), then a
blank line, then the text. A line starting with "# " opens a chapter; every other
non-empty line is a paragraph.
"""
import argparse, json, re, sys
from collections import Counter

from quran import QURAN_MARKS, is_quran, standard

HARAKAT = "\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652\u0670"
LETTER = "\u0621-\u063a\u0641-\u064a\u0671\u06cc"
PART = f"[{LETTER}\u064b-\u0652\u0670{QURAN_MARKS}]"
# some Quran texts have a gap before a small alif, or between a tanween and its silent letter
WORD = re.compile(f"[{LETTER}](?:\u08f0[ \u200f]+[اى](?![{LETTER}])|[ \u00a0]\u0670|{PART}|\u0640+(?={PART}))*")
MARKS = re.compile(f"[{HARAKAT}\u0640]")
STOP = re.compile(r"[.،؛:؟!()\[\]«»{}﴿﴾\"]")


def bare(s):
    return MARKS.sub("", s).replace("\u0671", "ا")


def letters(s):
    """[(letter, marks)] for a word, tatweel removed."""
    out = []
    for c in s.replace("\u0640", "").replace("\u0671", "ا"):
        if c in HARAKAT:
            if out:
                out[-1][1].add(c)
        else:
            out.append([c, set()])
    return out


def loose(c):
    return "ا" if c in "أإآا" else c


# ---------- text and tashkil ----------

def tokenize(paragraph):
    toks, last = [], 0
    for m in WORD.finditer(paragraph):
        t = {"pre": paragraph[last:m.start()], "src": m.group()}
        if is_quran(t["src"]):  # looked up in today's spelling, shown as it was written
            t["quran"] = {**standard(t["src"]), "shown": re.sub("[ \u00a0\u200f]", "", t["src"])}
            t["src"] = t["quran"]["word"]
        toks.append(t)
        last = m.end()
    if toks:
        toks[-1]["post"] = paragraph[last:]
    return toks


def chunks(toks, size=40):
    cur = []
    for i, t in enumerate(toks):
        if cur and ((STOP.search(t["pre"]) and len(cur) >= 12) or len(cur) >= size):
            yield cur
            cur = []
        cur.append(i)
    if cur:
        yield cur


def tidy(w):
    """Repair small slips in the tashkil models' spelling."""
    w = re.sub("إ(?![\u064b-\u0652])", "إِ", w)
    w = re.sub("ا([\u064b])", r"\1ا", w)
    out = []
    for i, (c, m) in enumerate(letters(w)):
        if c in "اى" and i > 0 and "\u064b" not in m:
            m = m & {"\u0670"}
        out.append(c + "".join(sorted(m, key=lambda x: (x != "\u0651", x))))
    return "".join(out)


def reading(diac):
    """A dictionary reading as a book writes it, with the tanween before its silent letter: هُدًى, إِذًا."""
    return tidy(re.sub("\u064e?([اى])\u064b", "\u064b\\1", pretty(diac)))


def fill(w, diac):
    """Add a vowel the model left off a doubled letter, taken from the dictionary."""
    a, b = letters(w), letters(reading(diac))
    if len(a) != len(b):
        return w
    for (_, x), (_, y) in list(zip(a, b))[:-1]:
        if x == {"\u0651"} and "\u0651" in y:
            x |= y
    return "".join(c + "".join(sorted(m, key=lambda x: (x != "\u0651", x))) for c, m in a)


def endings_differ(a, b):
    la, lb = letters(a), letters(b)
    vow = set(HARAKAT) - {"\u0651", "\u0670"}
    x, y = la[-1][1] & vow, lb[-1][1] & vow
    return len(la) == len(lb) and bool(x) and bool(y) and x != y


def align(src_words, out_words):
    if len(src_words) == len(out_words) and all(
        [loose(c) for c, _ in letters(a)] == [loose(c) for c, _ in letters(b)]
        for a, b in zip(src_words, out_words)
    ):
        return out_words
    import difflib
    a = ["".join(loose(c) for c, _ in letters(w)) for w in src_words]
    b = ["".join(loose(c) for c, _ in letters(w)) for w in out_words]
    res = [None] * len(a)
    for i, j, n in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(n):
            res[i + k] = out_words[j + k]
    return res


def vowelled_in_source(t):
    """Whether the text has its own tashkil here. The Quran leaves out more signs, as in ٱلدِّين."""
    ls, quran = letters(t["src"]), "quran" in t
    need = [m for c, m in ls[:-1] if c not in "اىآ"]
    if quran and not need:
        return bool(ls[-1][1])
    return len(ls) > 1 and need and sum(bool(m) for m in need) >= (0.3 if quran else 0.7) * len(need)


def conflict(a, b):
    """True when both readings put a different vowel on the same inner letter."""
    la, lb = letters(a), letters(b)
    if len(la) != len(lb):
        return False
    vow = set(HARAKAT) - {"\u0651", "\u0670"}
    for (_, x), (_, y) in list(zip(la, lb))[:-1]:
        vx, vy = x & vow, y & vow
        if vx and vy and vx != vy:
            return True
    return False


def add_tashkil(paras, fixed):
    from catt_tashkeel import CATTEncoderOnly, CATTEncoderDecoder
    jobs = [(p, idx) for p in paras for idx in chunks(p)]
    texts = [" ".join(bare(p[i]["src"]) for i in idx) for p, idx in jobs]
    for key, cls in (("w", CATTEncoderOnly), ("alt", CATTEncoderDecoder)):
        model = cls()
        for n in range(0, len(texts), 16):
            outs = model.do_tashkeel_batch(texts[n:n + 16], verbose=False)
            for (p, idx), out in zip(jobs[n:n + 16], outs):
                got = align([bare(p[i]["src"]) for i in idx], WORD.findall(out))
                for i, w in zip(idx, got):
                    p[i][key] = w and tidy(w)
    for p in paras:
        for n, t in enumerate(p):
            if vowelled_in_source(t):
                t["w"], t["unsure"] = tidy(t["src"]), False
            else:
                w, alt = t.get("w"), t.pop("alt", None)
                t["unsure"] = w is None or (alt is not None and conflict(w, alt))
                t["w"] = w or t["src"]
                joined = n + 1 < len(p) and bare(p[n + 1]["src"]).startswith("ا")
                t["ending"] = bool(w and alt and not joined and endings_differ(w, alt))
            t.pop("alt", None)
            after = bare(p[n + 1]["src"]) if n + 1 < len(p) else ""
            for key in (f"{t['w']} {after}", t["w"]):
                if key in fixed:
                    t["w"], t["unsure"], t["ending"] = fixed[key], False, False
                    break
            pause = n + 1 < len(p) and p[n + 1].get("pre", "").strip()
            if after.startswith("ا") and not pause and t["w"].endswith("\u0652"):  # helping vowel before ال
                t["w"] = t["w"][:-1] + ("\u064f" if t["w"].endswith("هُمْ") or t["w"].endswith("هِمْ") else "\u0650")
            if len(bare(t["src"])) == 1:
                t["w"] = t["src"]


# ---------- word analysis ----------

def norm(p):
    """One spelling for patterns: shadda before the vowel, no fatha before alif."""
    p = re.sub("([\u064e\u064f\u0650])\u0651", "\u0651\\1", p)
    return p.replace("\u064eا", "ا")


FORMS = {
    "1َ2َ3": 1, "1َ2ِ3": 1, "1َ2ُ3": 1, "1َ2َّ3": 2, "1َا2َ3": 3, "أَ1ْ2َ3": 4,
    "تَ1َ2َّ3": 5, "تَ1َا2َ3": 6, "ٱِنْ1َ2َ3": 7, "ٱِ1ْتَ2َ3": 8, "ٱِ1ْ2َ3ّ": 9,
    "ٱِسْتَ1ْ2َ3": 10,
}
MASDAR = {
    "تَ1ْ2ِي3": 2, "تَ1ْ2ِ3+َة": 2, "مُ1َا2َ3+َة": 3, "إِ1ْ2َا3": 4, "تَ1َ2ُّ3": 5,
    "تَ1َا2ُ3": 6, "ٱِنْ1ِ2َا3": 7, "ٱِ1ْتِ2َا3": 8, "ٱِسْتِ1ْ2َا3": 10,
}
ACTIVE = {
    "1َا2ِ3": 1, "مُ1َ2ِّ3": 2, "مُ1َا2ِ3": 3, "مُ1ْ2ِ3": 4, "مُتَ1َ2ِّ3": 5,
    "مُتَ1َا2ِ3": 6, "مُنْ1َ2ِ3": 7, "مُ1ْتَ2ِ3": 8, "مُسْتَ1ْ2ِ3": 10,
}
PASSIVE = {
    "مَ1ْ2ُو3": 1, "مُ1َ2َّ3": 2, "مُ1َا2َ3": 3, "مُ1ْ2َ3": 4, "مُ1ْتَ2َ3": 8,
    "مُسْتَ1ْ2َ3": 10,
}
MASDAR.update({"إِ1َا3+َة": 4, "ٱِسْتِ1َا3+َة": 10})
FORMS["تَ1َ2ّ3"] = 5
FORMS, MASDAR, ACTIVE, PASSIVE = ({norm(k): v for k, v in d.items()} for d in (FORMS, MASDAR, ACTIVE, PASSIVE))
PRC = {
    "wa_conj": ("وَ", "and"), "wa_sub": ("وَ", "while"), "wa_prep": ("وَ", "and"),
    "fa_conj": ("فَ", "so, then"), "fa_rc": ("فَ", "then"), "fa_sub": ("فَ", "so that"),
    "bi_prep": ("بِ", "with, by, in"), "bi_part": ("بِ", "with, by"),
    "li_prep": ("لِ", "for, to"), "la_prep": ("لَ", "for, to"), "li_jus": ("لِ", "let"),
    "li_sub": ("لِ", "in order to"), "la_rc": ("لَ", "would"), "la_emph": ("لَ", "indeed"),
    "ka_prep": ("كَ", "like"), "ta_prep": ("تَ", "by (oath)"), "sa_fut": ("سَ", "will"),
    "Aa_prt": ("أَ", "question"), "Al_det": ("الـ", "the"),
}
ENC = {
    "1s": ("ي", "me, my"), "1p": ("نا", "us, our"), "2ms": ("كَ", "you, your"),
    "2fs": ("كِ", "you, your"), "2d": ("كُما", "you two"), "2mp": ("كُم", "you all"),
    "2fp": ("كُنَّ", "you all"), "3ms": ("ه", "him, his, it"), "3fs": ("ها", "her, it"),
    "3d": ("هُما", "both of them"), "3mp": ("هُم", "them, their"), "3fp": ("هُنَّ", "them, their"),
}
PARTICLES = {
    "prep": "harf-jarr", "conj": "harf", "conj_sub": "harf", "part_neg": "harf-negation",
    "part_voc": "harf", "part_verb": "harf", "part_interrog": "harf", "part_focus": "harf",
    "part_restrict": "harf", "part_fut": "harf", "part": "harf", "part_det": "harf",
    "part_connect": "harf", "verb_pseudo": "harf-nasb", "interj": "harf",
    "pron": "pronoun", "pron_dem": "ism-ishara", "pron_rel": "ism-mawsul",
    "pron_interrog": "question-word", "adv_interrog": "question-word", "adv_rel": "adverb",
    "pron_exclam": "question-word", "adv": "adverb", "noun_prop": "name", "noun_num": "number",
    "adj_num": "number", "digit": "number", "adj_comp": "comparative", "noun_quant": "noun",
    "abbrev": "noun", "verb_nom": "noun", "adj": "adjective", "noun": "noun",
}


def pretty(s):
    s = s.replace("ٱلْ", "الْ").replace("ٱل", "ال").replace("ٱ", "ا").replace("+", "")
    return re.sub("(?<=[\u0621-\u064a\u0651])(?<!^)(?<![\u064e\u064f\u0650اأإآ])ا(?!$|\u064b)", "َا", s) if s else s


def wazn(p):
    p = re.sub("-.*$", "", p).translate(str.maketrans("1234", "فعلل"))
    p = re.sub("ّ(?![\u064e\u064f\u0650])(?=.)", "َّ", p)
    return tidy(re.sub("([\u064e\u064f\u0650])(ّ?)\\1", r"\1\2", pretty(p)))


def lemma_text(lex, pos):
    s = pretty(re.sub(r"[-_]\d+$", "", lex))
    if pos == "verb" and s and s[-1] not in "ىايو" + HARAKAT.replace("\u0651", ""):
        s += "َ"
    return s


def gloss(s):
    parts = [g.replace("_", " ").strip() for g in re.split(r"[;,/]", s or "")]
    parts = [g for g in dict.fromkeys(parts) if g and g != "NO_ANALYSIS"]
    return ", ".join(parts[:4])


def vowel_score(word, diac):
    """(inner mismatches, ending mismatch, letters where one has a vowel and the other a sukun and that often says nothing)"""
    a, b = letters(word), letters(reading(diac))
    if len(a) != len(b):
        return 9, 1, 0
    vow = set(HARAKAT) - {"\u0652", "\u0670"}
    bad = slips = 0
    for i, ((ca, x), (cb, y)) in enumerate(zip(a[:-1], b[:-1])):
        if loose(ca) != loose(cb):
            return 9, 1, 0
        # ال and long vowels are written with or without marks: not evidence
        if not y and not (x & vow):
            continue
        after_al = i > 1 and "".join(c for c, _ in a[i - 2:i]) in ("ال", "لل")
        if (x & {"\u0651"}) != (y & {"\u0651"}) and i > 0 and not after_al:
            bad += 1
        vx, vy = x & vow - {"\u0651"}, y & vow - {"\u0651"}
        if vx and vy:
            bad += vx != vy
        elif bool(vx) != bool(vy) and cb not in "اويىل" and ca not in "اويىل":
            bad += 1
        elif (vx and "\u0652" in y or vy and "\u0652" in x) and not (i > 0 and a[i - 1][0] in "ال"):  # خَلَقَ is not خَلْقَ
            slips += 1
    x, y = a[-1][1] & vow, b[-1][1] & vow
    if "\u0652" in a[-1][1] and y or "\u0652" in b[-1][1] and x:  # فَعَلْتَ is not فَعَلَتْ
        slips += 1
    return bad, int(bool(x) and bool(y) and x != y), slips


def none(v):
    return v in (None, "", "0", "na")


FATHA = re.compile("\u064e\u0651?$|\u0651\u064e$")
CLOSE = 0.6  # how much better a noun may score and still give way. Scores of one spelling are often equal


def he_did(a):
    """He did it: a past verb with nothing in front but "and" or "so"."""
    return (a["pos"] == "verb" and a.get("asp") == "p" and a.get("vox") == "a"
            and (a.get("per"), a.get("gen"), a.get("num")) == ("3", "m", "s")
            and none(a.get("prc0")) and none(a.get("prc1")) and none(a.get("prc3"))
            and (none(a.get("prc2")) or a["prc2"].endswith("_conj")))


def yields(a, word):
    """Whether a reading gives way to a past verb that is spelled the same, as ذَهَبَ is gold and he went.

    "never": it can't end in this fatha at all. "close": it could, but only as the first half of an "of" pair.
    """
    bare_end = none(a.get("enc0"))
    if a["pos"] == "abbrev":
        return "never"
    if bare_end and FATHA.search(word) and a["diac"].endswith("\u0652") and not a["diac"].endswith("مِنْ"):
        return "never"
    if a["pos"] == "verb":
        return "never" if a.get("mod") == "j" and not bare_end else None
    # colours and the like (أَفْعَل) end in a plain fatha on their own, and رَبَّ is the Lord
    if (a["pos"] not in ("noun", "adj") or a.get("cas") not in ("a", "u") or not none(a.get("prc0"))
            or not none(a.get("prc1")) or norm(a.get("pattern_abstract", "")).startswith("أَ1ْ2") or a["stem"] == "رَبّ"):
        return None
    if bare_end:
        return "close" if FATHA.search(word) else None
    # with "his" or "her" the noun stands well by itself, and مَالَهُ or حَقَّهُ is mostly the noun
    return None if re.search("ا|\u0651", a["stem"]) else "close"


class Words:
    def __init__(self, db):
        from camel_tools.morphology.analyzer import Analyzer
        from camel_tools.morphology.database import MorphologyDB
        self.an = Analyzer(MorphologyDB(db), cache_size=50000)

    def best(self, word, noun=False):
        """With `noun`, the sentence has room for a noun here."""
        ranked = []
        for a in self.an.analyze(bare(word)):
            if "أَلِ" in a["diac"] or "أَلْ" in a["diac"][:4] and bare(word).startswith("ال"):
                continue
            bad, end, slips = vowel_score(word, a["diac"])
            proper = a["pos"] == "noun_prop"
            unvowelled = proper and not re.search(f"[{HARAKAT}]", a.get("lex", ""))
            cost = (
                10 * bad + 3 * end + slips + 2 * (a["pos"] == "abbrev") + 4 * proper + 6 * unvowelled
                + 1.0 * (a.get("per") in ("1", "2"))
                + 0.5 * (a.get("prc2") == "wa_sub")
                + 1.5 * (a.get("source") == "spvar")
                + min(-float(a.get("lex_logprob") or -99), 30) / 12
            )
            ranked.append((cost, bad, a, not bad and not end and he_did(a)))
        if not ranked:
            return None, 9
        ranked.sort(key=lambda r: r[0])
        low, wrong, pick, _ = ranked[0]
        verb = next((r for r in ranked if r[3]), None)
        why = yields(pick, word) if verb else None
        if why == "never" or (why == "close" and not noun and none(pick.get("enc0")) == none(verb[2].get("enc0"))
                              and verb[0] - low <= CLOSE):
            return verb[2], 0
        return pick, wrong

    def participle(self, word):
        """Participles the dictionary lacks, rebuilt from their verb."""
        core = bare(word)
        pre = []
        for p, k in (("و", "wa_conj"), ("ف", "fa_conj"), ("ب", "bi_prep"), ("ك", "ka_prep")):
            if core.startswith(p + "ال"):
                core, pre = core[1:], pre + [k]
        if core.startswith("ال"):
            core, pre = core[2:], pre + ["Al_det"]
        elif core.startswith("لل"):
            core, pre = core[2:], pre + ["li_prep", "Al_det"]
        for suf in ("ون", "ين", "ات", "ان", "ة", ""):
            if not core.endswith(suf):
                continue
            stem = core[: len(core) - len(suf)] if suf else core
            for rx, build, form, passive in (
                (r"^م(.)(.)و(.)$", "{0}{1}{2}", 1, True),
                (r"^مست(.)(.)(.)$", "است{0}{1}{2}", 10, False),
                (r"^مت(.)ا(.)(.)$", "ت{0}ا{1}{2}", 6, False),
                (r"^من(.)(.)(.)$", "ان{0}{1}{2}", 7, False),
                (r"^م(.)ت(.)(.)$", "ا{0}ت{1}{2}", 8, False),
            ):
                m = re.match(rx, stem)
                if not m:
                    continue
                verb = build.format(*m.groups())
                for a in self.an.analyze(verb):
                    if (a["pos"] == "verb" and a.get("asp") == "p" and a.get("vox") == "a"
                            and a.get("per") == "3" and a.get("gen") == "m" and a.get("num") == "s"
                            and FORMS.get(norm(a["pattern_abstract"])) == form
                            and all(a.get(p, "0") in ("0", "na") for p in ("prc1", "prc2", "prc3", "enc0"))):
                        return a, form, passive, pre
        return None

    def entry(self, word, noun=False):
        a, bad = self.best(word, noun)
        if a is None or (bad > 1 and a["pos"] == "noun_prop"):
            got = self.participle(word)
            if got:
                v, form, passive, pre = got
                return {
                    "gloss": f"{'done to: ' if passive else 'one who does: '}{gloss(v['stemgloss'])}",
                    "root": v["root"].split("."), "kind": "ism-maful" if passive else "ism-fail",
                    "form": form, "lemma": lemma_text(v["lex"], "verb"),
                    "wazn": wazn(v["pattern_abstract"]) + "َ", "rebuilt": True,
                    "before": [list(PRC[p]) for p in pre], "after": [],
                }, None, True
        if a is None:
            return None, None, True
        lem = tidy(lemma_text(a["lex"], a["pos"]))
        if lem in ("عَلَى", "إِلَى"):
            a = {**a, "pos": "prep", "root": "", "pattern_abstract": ""}
        pos, pat = a["pos"], a.get("pattern_abstract", "")
        root = [r for r in a.get("root", "").split(".") if r]
        if "NTWS" in root or any(r in "#؟?" for r in root) or len(root) < 3:
            root = []
        e = {"gloss": gloss(a.get("stemgloss") or a.get("gloss")), "root": root,
             "lemma": lem, "kind": PARTICLES.get(pos, "noun")}
        if pat and root and "NTWS" not in pat:
            e["wazn"] = wazn(pat) + ("َ" if pos == "verb" else "")
        pat = norm(pat)
        key = re.sub(r"\+َة$", "", pat)
        if pos == "noun_prop" and lem not in ("مُحَمَّد", "اللَّٰه"):
            e["root"], root = [], []
            e.pop("wazn", None)
        if pos == "verb":
            e["kind"] = {"p": "past", "i": "present", "c": "command"}.get(a.get("asp"), "past")
            e["form"] = FORMS.get(pat) or (11 if len(root) == 4 else None)
            e["passive"] = a.get("vox") == "p"
            e["who"] = "".join(a.get(k, "") for k in ("per", "gen", "num")).replace("na", "")
            e["mood"] = {"s": "nasb", "j": "jazm"}.get(a.get("mod"))
        elif pos in ("noun", "adj") and root:
            broken = a.get("num") == "p" and a.get("form_num") == "s" and pat != "1َ2َ3" and bare(lem) != bare(pretty(a["stem"]))
            if broken:
                e["kind"] = "broken-plural"
                e["adj"] = pos == "adj" or None
            elif pat in MASDAR:
                e["kind"], e["form"] = "masdar", MASDAR[pat]
            elif key in ACTIVE:
                e["kind"], e["form"] = "ism-fail", ACTIVE[key]
            elif key in PASSIVE and (pos == "adj" or PASSIVE[key] < 4):
                e["kind"], e["form"] = "ism-maful", PASSIVE[key]
            elif lem.endswith("يّ") and pat.endswith(("ِيّ", "ِيّ+َة", "ِيّ")):
                e["kind"] = "adjective"
        if lem in ZARF:
            e["kind"] = "zarf"
        if pos in ("noun", "adj", "noun_prop", "noun_num", "noun_quant", "adj_comp"):
            e["num"] = a.get("num")
            e["gen"] = a.get("gen")
        e["before"] = [list(PRC[a[p]]) for p in ("prc3", "prc2", "prc1", "prc0") if a.get(p) in PRC]
        enc = a.get("enc0", "0").split("_")[0]
        e["after"] = [list(ENC[enc])] if enc in ENC else []
        return {k: v for k, v in e.items() if v not in (None, "", False)}, a, bad > 0


COMMON = {
    "لَا": "no, not", "حَتَّى": "until, so that, even", "مَا": "what, that which, not",
    "عَنْ": "about, from", "إِلَى": "to, towards", "عَلَى": "on, upon", "ثُمَّ": "then",
    "رَجُل": "man", "أَمْر": "matter, command", "عِلْم": "knowledge", "صَاحِب": "companion, owner",
    "يَوْم": "day", "صَبَاح": "morning", "كَانَ": "to be",
}
ZARF = {"قَبْل", "بَعْد", "بَيْن", "حَوْل", "لَدَى", "مَع", "مُنْذُ", "حِين", "عَقِب", "عِنْد", "تَحْت", "فَوْق"}
COMMON = {tidy(k): v for k, v in COMMON.items()}
KANA = {"كَانَ", "أَصْبَحَ", "لَيْسَ", "ظَلَّ", "بَاتَ", "صَارَ"}


def noun_fits(prev, prev_word, prev_entry, before, word, after, nxt, next_word):
    """Whether the neighbours leave room for a noun where the spelling also allows a verb. The twin of nounFits in src/prep/words.ts."""
    if prev_word and not STOP.search(before) and (
            re.search("^[وف]?َ?(لَا|يَا)$", prev_word)
            or prev and prev["pos"] == "verb" and (prev_entry or {}).get("lemma") not in KANA):
        return True
    if re.search("[\u064e\u0651]$", word) and re.match(r"\s*[0-9٠-٩]", after):
        return True
    if (not nxt or STOP.search(after) or nxt["pos"] not in ("noun", "adj", "noun_prop", "noun_quant", "noun_num")
            or nxt.get("cas") not in ("g", "u") or not none(nxt.get("prc1")) or not none(nxt.get("prc2"))):
        return False
    # السَّمَاوَاتِ looks the same as an object
    return (not none(nxt.get("enc0")) and nxt["cas"] == "g") or bool(re.search("[\u0650\u064d]\u0651?$", next_word) and not re.search("َ?اتِ$", next_word))


def role(prev, cur, prev_entry, joined):
    """Only the sentence roles that follow from the neighbouring word."""
    if not cur or cur["pos"] not in ("noun", "adj", "noun_prop", "noun_quant", "noun_num"):
        return None
    if cur.get("prc1", "0") in ("bi_prep", "li_prep", "la_prep", "ka_prep") and cur.get("cas") == "g":
        return "majrur"
    if not prev or not joined or cur.get("prc2", "0") not in ("0", "na"):
        return None
    if prev["pos"] == "prep" and prev.get("enc0", "0") in ("0", "na") and cur.get("cas") == "g":
        return "majrur"
    if (prev["pos"] in ("noun", "noun_quant") and cur["pos"] != "adj" and cur.get("cas") == "g"
            and prev.get("prc0", "0") != "Al_det" and prev.get("enc0", "0") in ("0", "na")):
        return "mudaf-ilayh"
    if (prev["pos"] == "verb" and cur.get("cas") == "n" and prev.get("per") == "3"
            and prev.get("num") == "s" and cur["pos"] != "adj"):
        if prev_entry.get("lemma") in KANA:
            return "ism-kana"
        return "naib-fail" if prev.get("vox") == "p" else "fail"
    return None


OPENING = {"gloss": "separate letters that open a surah, read by their names"}


def analyse(paras, db, glosses, fixed, by_lemma):
    from chain import Chains
    chains = Chains(db, sys.modules[__name__])
    words, entries, index, cache = Words(db), [], {}, {}
    shown = {}
    for p in paras:
        prev = prev_e = prev_w = None
        for i, t in enumerate(p):
            w = t["w"]
            after = p[i + 1]["pre"] if i + 1 < len(p) else t.get("post") or ""
            next_w = p[i + 1]["w"] if i + 1 < len(p) else None
            noun = noun_fits(prev, prev_w, prev_e, t["pre"], w, after, words.best(next_w)[0] if next_w else None, next_w)
            key = w, noun
            if key not in cache:
                e, a, doubt = words.entry(w, noun)
                if e and e.get("lemma") in glosses:
                    e["gloss"] = glosses[e["lemma"]]
                if e and e.get("lemma") in by_lemma:
                    e.update(by_lemma[e["lemma"]])
                if w in fixed:
                    e, doubt = {**(e or {}), **fixed[w]}, False
                    e = {k: v for k, v in e.items() if v is not None}
                if a and not doubt:
                    shown[key] = fill(w, a["diac"])
                if e and (steps := chains.steps(e, shown.get(key, w))):
                    e = {**e, "steps": steps}
                cache[key] = e, a, doubt
            e, a, doubt = cache[key]
            quran = t.get("quran", {})
            if quran.get("opening"):
                e, a, doubt, t["unsure"], t["ending"] = OPENING, None, False, False, False
            elif e and quran.get("call"):  # after "and" or "so"
                before = e.get("before", [])
                at = int(bool(before) and before[0][0] in ("وَ", "فَ"))
                e = {**e, "before": [*before[:at], quran["call"], *before[at:]]}
            if e:
                k = json.dumps(e, ensure_ascii=False, sort_keys=True)
                if k not in index:
                    index[k] = len(entries)
                    entries.append(e)
                t["e"] = index[k]
            t["unsure"] = bool(t["unsure"] or doubt)
            t["w"] = quran["shown"] if quran and (quran["opening"] or vowelled_in_source(t)) else shown.get(key, w)
            r = role(prev, a, prev_e, not STOP.search(t["pre"]))
            if e and (e.get("kind") == "adjective" or any(x[0] in ("وَ", "فَ") for x in e.get("before", []))):
                r = None
            if r and not t["unsure"] and not t.get("ending"):
                t["r"] = r
            prev, prev_e, prev_w = a, e, shown.get(key, w)
    return entries


def read_text(path):
    lines = open(path, encoding="utf-8").read().replace("\ufeff", "").splitlines()
    meta, i = {}, 0
    while i < len(lines) and (m := re.match(r"(\w+):\s*(.+)", lines[i])):
        meta[m[1]] = m[2].strip()
        i += 1
    chapters, part = [], None
    for line in lines[i:]:
        line = re.sub(r"\s+", " ", line).strip()
        if line.startswith("## "):  # a part of the book: it holds the chapters that follow
            part = line[3:]
        elif line.startswith(("# ", "### ")):  # ### is a smaller heading inside a chapter
            chapters.append({"title": line.lstrip("# "), "part": part, "sub": line.startswith("###"), "paras": []})
        elif line:
            if not chapters:
                chapters.append({"title": meta.get("title", ""), "paras": []})
            toks = tokenize(line)
            if toks:
                chapters[-1]["paras"].append(toks)
    return meta, [c for i, c in enumerate(chapters) if c["paras"] or (chapters[i + 1:] and chapters[i + 1].get("sub") and not c.get("sub"))]


def stay(pre):
    """A sign for stopping stays on the line of the word before it."""
    return re.sub("^ (?=[\u06d6-\u06dc])", "\u00a0", pre)


def pack(t):
    out = [stay(t["pre"]), t.get("quran", {}).get("plain") or t["src"], t["w"], t.get("e", -1)]
    extra = {k: v for k, v in (("r", t.get("r")), ("u", t["unsure"] or None), ("n", t.get("ending")), ("z", t.get("post"))) if v}
    return out + ([extra] if extra else [])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("text")
    ap.add_argument("out")
    ap.add_argument("--db", required=True)
    ap.add_argument("--fixes", help="JSON of checked corrections: glosses by lemma, tashkil and entries by word")
    args = ap.parse_args()
    meta, chapters = read_text(args.text)
    if "title" not in meta:
        sys.exit("The text file needs a 'title:' line at the top.")
    paras = [p for c in chapters for p in c["paras"]]
    fixes = json.load(open(args.fixes, encoding="utf-8")) if args.fixes else {}
    for part in ("tashkil", "glosses", "entries", "lemmas"):
        fixes[part] = {tidy(k): v for k, v in fixes.get(part, {}).items()}
    add_tashkil(paras, {k: tidy(v) for k, v in fixes["tashkil"].items()})
    entries = analyse(paras, args.db, {**COMMON, **fixes["glosses"]}, fixes["entries"], fixes["lemmas"])
    book = {
        "format": "msa-muscle-book", "version": 1,
        "id": re.sub(r"\W+", "-", meta.get("titleEn", meta["title"])).strip("-").lower(),
        **meta,
        "credits": "Tashkil by CATT (Apache 2.0). Word data from Camel Morph MSA, CAMeL Lab (CC BY 4.0).",
        "entries": entries,
        "chapters": [{"title": c["title"], **({"part": c["part"]} if c.get("part") else {}), **({"sub": True} if c.get("sub") else {}), "paras": [[pack(t) for t in p] for p in c["paras"]]} for c in chapters],
    }
    json.dump(book, open(args.out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    toks = [t for p in paras for t in p]
    print(f"{len(toks)} words, {sum('e' in t for t in toks)} explained, "
          f"{sum(t['unsure'] for t in toks)} marked unsure, roles: {dict(Counter(t.get('r') for t in toks if 'r' in t))}")


if __name__ == "__main__":
    main()
