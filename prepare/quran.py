"""Quran text is written in its own spelling, with small marks that no other text has. The dictionary knows only today's
spelling, so a word is looked up in that, and shown as it was written. The twin in the app is src/prep/quran.ts.

Usage: python quran.py   (checks the examples in quran.json, which prepare/quran.test.ts checks in the app)
"""
import json, re, sys

# marks that belong to the letter before them: long vowels, tanween, silent letters and signs for stopping
QURAN_MARKS = "\u0305\u0653-\u0657\u065c\u065e\u06d6-\u06dc\u06df-\u06e8\u06ea-\u06ed\u08f0-\u08f2"
QURAN = re.compile(f"[{QURAN_MARKS}\u0671\u06cc]|\u0640?\u0670|^.[\u064e-\u0650]?\u0651|\u0650\u0651?ى|ءَا|[\u064e-\u0650\u0652]ء.|^[وف]?ءَ|آ(?=[\u064b-\u0652]*(?:[ءؤئ]|.\u0651|$))")

FATHA, DAMMA, KASRA, SHADDA, SUKUN = "\u064e\u064f\u0650\u0651\u0652"
MADDA, ABOVE, BELOW, LONG, SILENT, MEEM = "\u0653\u0654\u0655\u0670\u06df\u06e2"
VOWELS = (FATHA, DAMMA, KASRA)
TANWEEN = {FATHA: "\u064b", DAMMA: "\u064c", KASRA: "\u064d"}
# the same sign typed in different ways
SAME = {
    "\u06e1": SUKUN, "\u08f0": "\u064b", "\u065e": "\u064b", "\u08f1": "\u064c", "\u0657": "\u064c", "\u08f2": "\u064d", "\u0656": "\u064d",
    "\u06e4": MADDA, "\u06e0": "", "\u06ed": MEEM, "\u06cc": "ي", "ٱ": "ا", "آ": "ا\u0653", "أ": "ا\u0654", "إ": "ا\u0655", "ؤ": "و\u0654", "ئ": "ي\u0654",
}
SEATS = {"ا\u0654": "أ", "ا\u0655": "إ", "و\u0654": "ؤ", "ي\u0654": "ئ", "ى\u0654": "ئ"}
# words that are still written without their long a today
SHORT = re.compile("[وفبكلأ]*(?:ال)?(?:ءله|له|لهكم|لهنا|لهه|لههم|لهك|لهي|إله.*|رحمن|ه(?:ذ.*|ؤلاء|كذا)|ذلك.*|أولئك.*|لكن.*)")
# endings that are written with another letter today; the first group is one man's verb, which has no alif after its و
ENDINGS = [
    (re.compile("[وفلأ]*(?:[يتنأ](?:تلو|دعو|رجو|عفو|شكو|بلو|ربو|محو|خلو)|أولو|ملاقو|باسطو|بنو)ا"), "drop"),
    (re.compile("(?:[وف]?لد|.*أقص)ا"), "ى"),
    (re.compile("[وف]?[رن]آ"), "أى"),
    (re.compile("[وف]?.+ءو"), "ا"),
    (re.compile("[وفل]*[يتنأم]حي"), "ي"),
]


def is_quran(w):
    return bool(QURAN.search(w))


def parse(w):
    if "\u06e1" in w:  # where the sukun has a sign of its own, a round one says that the letter is silent
        w = w.replace(SUKUN, SILENT)
    out = []
    for c in "".join(SAME.get(c, c) for c in w):
        if re.match("[\u0621-\u064a\u06e5\u06e6]", c):
            out.append([c, set()])
        elif c in "\u06e7\u06e8":
            on = out.pop()[1] if out and out[-1][0] == "\u0640" else set()
            out.append(["ي" if c == "\u06e7" else "ن", on])
        elif re.match("[\u064b-\u0655\u0670\u06df\u06e2]", c) and out:
            out[-1][1].add(c)
    return out


def standard(w):
    """{"word": today's spelling, "call": يَا or هَا that is joined to it, "plain": both without tashkil, "opening": letters that open a surah}"""
    ls = parse(w)
    opening = all(not m & set(VOWELS) for _, m in ls) and any(MADDA in m and c != "ا" for c, m in ls)
    kept = []
    for c, m in ls:  # tatweel only carries what is on it
        seat = next((h for h in (ABOVE, BELOW) if h in m), None)
        if seat:
            kept.append([SEATS.get(c + seat, "ء"), m - {seat}])
        elif c != "\u0640":
            kept.append([c, m])
        elif kept:
            kept[-1][1] |= m
    ls = kept
    if not ls:
        return {"word": w}
    ls[0][1].discard(SHADDA)

    call = None
    at = 1 if ls[0][0] in "وف" else 0
    if len(ls) - at > 2 and LONG in ls[at][1] and (ls[at][0] == "ي" or ls[at][0] == "ه" and ls[at + 1][0] == "أ"):
        call = ["يَا", "O"] if ls[at][0] == "ي" else ["هَا", "look, here"]
        del ls[at]

    # two letters that share one place: الليل, اللاتي, واسأل
    lam = next((i for i in range(1, len(ls)) if ls[i][0] == "ل" and ls[i - 1][0] == "ا"), -1)
    if 0 < lam < 3 and SHADDA in ls[lam][1] and (LONG in ls[lam][1] or re.match("يل|ذان", "".join(c for c, _ in ls[lam + 1:]))):
        ls.insert(lam, ["ل", set()])
    if re.match("[وف]س[ءأ]ل", "".join(c for c, _ in ls)) and not ls[1][1] & set(VOWELS):
        ls.insert(1, ["ا", set()])

    skeleton = "".join(c for c, _ in ls)
    short = SHORT.fullmatch(skeleton)
    out = []
    for i, (c, m) in enumerate(ls):
        last = i == len(ls) - 1
        after, on = ls[i + 1] if not last else ("", set())
        before = out[-1] if out else None
        own = bool(m & {*VOWELS, *TANWEEN.values()})
        long, silent, small, madda = LONG in m, SILENT in m or c == "ا" and SUKUN in m, MEEM in m, MADDA in m
        m -= {LONG, SILENT, MEEM, MADDA}
        if small and last:
            m = {TANWEEN.get(v, v) for v in m}
        if c in "\u06e5\u06e6":
            y = c == "\u06e6"
            if not last or y and before and before[0] == "ي":
                out.append(["ي" if y else "و", m])
            continue
        if silent and c == "ا":
            if last and before and before[0] == "ؤ":
                before[0] = "ء" if len(out) < 2 or out[-2][0] in "اآ" else "أ"
            elif before and before[0] == "و" if last else "مائ" in skeleton:
                out.append([c, set()])
            continue
        if silent and not (c == "و" and after == "ل"):
            continue
        if c == "أ" and madda:
            out.append(["آ", set()])
            continue
        if c == "ا" and madda and not last and after not in "ءأإؤئ" and not on & {SHADDA, SUKUN}:
            out.append(["آ", set()])
            continue
        if long and not own and c in "وىي":
            out.append(["ى" if last and c != "و" else "ا", set()])
            continue
        if c == "ا" and before and before[0] in "ءأ" and FATHA in before[1] and not own:
            out[-1] = ["آ", set()]
            continue
        if c == "ى" and (own or not last or before and KASRA in before[1]):
            c = "ي"
        if c == "ا" and last and before and before[0] == "أ" and TANWEEN[FATHA] in before[1]:
            continue
        if c == "ء" and i == 0 and (after == "أ" or after == "ا" and MADDA in on):
            if after == "ا":
                continue
            c = "أ"
        # an a that is long makes one letter with its hamza, as in بآيات
        prefix = i < 3 and before and before[0] in "بلك"
        joins = FATHA in m and not small and (prefix or not before or KASRA not in before[1]) and (long or after == "ا" and not on)
        if c == "ء" and before:
            c = "أ" if joins else "إ" if i == 1 and before[0] == "أ" and KASRA in m else c if last else seat_of(before, m)
        if long and not short:
            out += [["آ", set()]] if c in "ءأ" else [[c, m], ["ا", set()]]
        else:
            out.append([c, m | {LONG} if long else m])
    plain = "".join(c for c, _ in out)
    to = next((to for rx, to in ENDINGS if rx.fullmatch(plain)), None)
    none = not out or not out[-1][1]
    if to == "drop":
        out.pop()
    elif to == "ى" and none and TANWEEN[FATHA] not in out[-2][1]:
        out[-1] = ["ى", set()]
    elif to == "أى":
        out[-1:] = [["أ", {FATHA}], ["ى", set()]]
    elif to == "ا" and none and DAMMA in out[-2][1]:
        out.append(["ا", set()])
    elif to == "ي":
        out.append(["ي", set()])
    res = {"word": "".join(c + "".join(sorted(m)) for c, m in out), "opening": opening}
    if call:
        bare = "".join(c for c, _ in out)
        res.update(call=call, plain=f"{bare[:at]}{call[0].replace(FATHA, '')} {bare[at:]}")
    return res


def seat_of(before, own):
    """The letter that carries a hamza inside a word."""
    c, m = before
    has = lambda v: v in own or TANWEEN[v] in own
    if has(KASRA) or KASRA in m or c == "ي" and not m & set(VOWELS):
        return "ئ"
    if c in "او" and has(FATHA) and FATHA not in m or TANWEEN[FATHA] in own and FATHA not in m:
        return "ء"
    return "ؤ" if has(DAMMA) or DAMMA in m else "أ"


if __name__ == "__main__":
    from pathlib import Path
    from prepare import bare, tokenize
    cases = json.loads(Path(__file__).with_name("quran.json").read_text(encoding="utf-8"))
    wrong = [(q, want, got) for q, want in cases if (got := " ".join(t.get("quran", {}).get("plain") or bare(t["src"]) for t in tokenize(q))) != want]
    print(*wrong, f"{len(cases)} checked, {len(wrong)} wrong", sep="\n")
    sys.exit(bool(wrong))
