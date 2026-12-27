"""The steps from the root letters to the word on the page.

Each step is [arabic, note, root letter positions, changed letter positions].
Positions count letters, not vowel marks, so the app can colour them.
"""
import re
from difflib import SequenceMatcher

ADDS = {
    1: "Form I: only the root letters, with vowels", 2: "Form II: double the middle letter",
    3: "Form III: add ا after the first letter", 4: "Form IV: add أَ in front",
    5: "Form V: add تَ in front and double the middle letter",
    6: "Form VI: add تَ in front and ا after the first letter", 7: "Form VII: add اِنْ in front",
    8: "Form VIII: add اِ in front and تَ after the first letter",
    9: "Form IX: add اِ in front and double the last letter", 10: "Form X: add اِسْتَ in front",
    11: "a verb with four root letters",
}
WAZN = {
    2: "فَعَّلَ", 3: "فَاعَلَ", 4: "أَفْعَلَ", 5: "تَفَعَّلَ", 6: "تَفَاعَلَ", 7: "اِنْفَعَلَ",
    8: "اِفْتَعَلَ", 9: "اِفْعَلَّ", 10: "اِسْتَفْعَلَ", 11: "فَعْلَلَ",
}
HE = {"asp": "p", "per": "3", "gen": "m", "num": "s"}
WHO = {
    "3ms": "he", "3fs": "she or it", "3md": "both of them", "3fd": "both of them", "3mp": "they",
    "3fp": "they, women", "2ms": "you", "2fs": "you, a woman", "2mp": "you all", "1us": "I", "1up": "we",
}
MOOD = {"nasb": "with the light ending (نصب)", "jazm": "with the lightest ending (جزم)"}
NAMES = {
    "الـ": "the", "ه": "his, him or it", "ها": "her or it", "ي": "my or me", "هُم": "their or them", "نا": "our or us",
    "هُما": "their or them, for two",
}
HAMZA = "أإؤئآء"


# noun patterns that belong to a verb form, so the steps can pass through that verb
FORM_OF = {
    "إِفْعَالَة": 4, "إِفْعَال": 4, "مُفْعِل": 4, "مُفْعَل": 4, "مُفَعَّل": 2, "مُفَعِّل": 2, "مُفَاعِل": 3, "مُفَاعَل": 3,
    "مُتَفَعِّل": 5, "مُتَفَاعِل": 6, "مُنْفَعِل": 7, "مُنْفَعَل": 7, "مُفْتَعِل": 8, "مُفْتَعَل": 8,
    "مُسْتَفْعِل": 10, "مُسْتَفْعَل": 10,
}
BUILT = {"noun", "adjective", "comparative", "zarf", "masdar", "ism-fail", "ism-maful", "broken-plural", "number", "adverb"}


def seat_hamza(s):
    """Write each loose hamza on the seat its neighbours ask for."""
    def one(m):
        before, own = m[1], m[2]
        if "\u0650" in before + own or before.endswith("ي\u0652"):
            return before + "ئ" + own
        if "\u064f" in before + own:
            return before + "ؤ" + own
        if before.endswith("ا") or (before.endswith("\u0652") and not own) or not before:
            return before + "ء" + own
        return before + "أ" + own
    return re.sub("((?:[ء-ي][\u064b-\u0652]*)?)ء([\u064b-\u0652]?)(?=[ء-ي])", one, s)


def seat(c):
    return "ء" if c in HAMZA else c


class Chains:
    def __init__(self, db_path, tools):
        from camel_tools.morphology.database import MorphologyDB
        from camel_tools.morphology.generator import Generator
        self.t = tools  # the prepare module: letters, tidy, pretty, wazn, norm, FORMS
        db = MorphologyDB(db_path, "g")
        self.gen = Generator(db)
        self.verbs, self.by_lemma, self.lemmas = {}, {}, set()
        for lex, stems in db.lemma_hash.items():
            for s in stems:
                if s["pos"] == "verb":
                    form = 11 if s["root"].count(".") == 3 else tools.FORMS.get(tools.norm(s["pattern_abstract"]))
                    logp = float(s.get("lex_logprob") or -99)
                    self.verbs.setdefault((s["root"], form), {})[lex] = logp
                    self.by_lemma[(s["root"], self.plain(tools.lemma_text(lex, "verb")))] = lex
                else:
                    self.lemmas.add(self.plain(tools.lemma_text(lex, "noun")))

    def plain(self, s):
        s = self.t.tidy(s).replace("\u0652", "").replace("\u0670", "").replace("ءا", "آ").replace("أَا", "آ")
        return re.sub("^(ا\u0650?|إ\u0650)(?=.[^\u064e-\u0651])", "ا", s)

    def he(self, lex, like="", **feats):
        """The "he" form of a verb. With two spellings, take the one closest to the word in the text."""
        found = [self.t.tidy(self.t.pretty(r["diac"]))
                 for r in self.gen.generate(lex, {"pos": "verb", **HE, "vox": "a", "mod": "i", **feats})]
        return max(found, key=lambda x: SequenceMatcher(None, x, like).ratio(), default=None)

    # ----- letters -----
    def fill(self, wazn, root):
        """Put the root letters into a pattern, before any letter changes."""
        out, pos, i, lams = "", [], -1, 0
        for c in wazn:
            if c not in self.t.HARAKAT:
                i += 1
            k = {"ف": 0, "ع": 1}.get(c)
            if c == "ل":
                k, lams = 2 + lams, lams + 1
            if k is None:
                out += c
            else:
                k = min(k, len(root) - 1)
                out += "ء" if root[k] in HAMZA else root[k]
                pos.append(i)
        return self.t.tidy(self.seat_first(out)), pos, "ل" in wazn and "ع" in wazn and "ف" in wazn

    def seat_first(self, s):
        m = re.match("ء([\u064e\u064f\u0650\u0652]?)", s)
        if m:
            s = ("إ" if m[1] == "\u0650" else "أ") + s[1:]
        return seat_hamza(s)

    def same(self, a, b):
        def key(s):
            s = self.plain(s)
            s = re.sub("آ", "ءا", s)
            s = re.sub(f"[{HAMZA}]", "ء", s)
            return re.sub("[\u064e](?=[اىة])|\u0650(?=ي)|\u064f(?=و)", "", s)
        return key(a) == key(b)

    def find(self, text, root, lo=0, hi=None):
        """Where the root letters sit in a word, and which letters took the place of a weak one."""
        ls = self.t.letters(text)
        shadda = ["\u0651" in m for _, m in ls]
        ls = ["ءا" if c == "آ" else seat(c) for c, _ in ls]
        hi = len(ls) if hi is None else hi
        want = [seat(c) for c in root]
        best = None

        def walk(k, i, at):
            nonlocal best
            if k == len(want):
                used = [x for x in at if x is not None]
                if used:
                    cost = (10 * at.count(None) + used[-1] - used[0], -used[0])
                    if best is None or cost < best[0]:
                        best = (cost, list(at))
                return
            for j in range(i, hi):
                if want[k] in ls[j]:
                    walk(k + 1, j + 1, at + [j])
            if k and want[k] == want[k - 1] and at[-1] is not None and shadda[at[-1]]:
                walk(k + 1, i, at + [at[-1]])
            if want[k] in "ويءه":
                walk(k + 1, i, at + [None])

        walk(0, lo, [])
        if not best:
            return [], []
        at, changed = best[1], []
        for k, x in enumerate(at):
            if x is not None:
                continue
            before = max([y for y in at[:k] if y is not None] + changed, default=lo - 1)
            after = min([y for y in at[k + 1:] if y is not None], default=hi)
            if k == 0:  # only a letter right before the next root letter, and never the first one
                spots = [after - 1] if after - 1 > lo else []
            else:
                spots = range(before + 1, after)
            spots = [j for j in spots if ls[j][-1] in "اىويءت"]
            if len(spots) > 1 and ls[spots[0]] == "ا" and ls[spots[1]] == "ء":
                spots = spots[1:]
            changed += spots[:1]
        return sorted({x for x in at if x is not None}), changed

    # ----- steps -----
    def change(self, root):
        f, a, l = root[:3]
        weak = lambda c: c in "وي"
        if len(root) == 3:
            if weak(l) and (weak(a) or weak(f)):
                return "لفيف: a weak letter changes"
            if weak(l):
                return f"ناقص: the weak last letter {l} changes"
            if weak(a):
                return f"أجوف: the weak middle letter {a} changes"
            if a == l:
                return "مضاعف: the two matching letters join"
            if weak(f):
                return f"مثال: the weak first letter {f} changes"
            if any(c in HAMZA for c in root):
                return "مهموز: the hamza changes"
        return "a letter changes to make it easier to say"

    def build(self, steps, root, wazn, real, note):
        """Add a pattern step, and a second one when the letters change."""
        shape, pos, whole = self.fill(wazn, root)
        if whole and self.same(shape, real):
            self.add(steps, root, real, note)
        elif whole:
            steps.append([shape, note, pos, []])
            self.add(steps, root, real, self.change(root))
        else:
            self.add(steps, root, real, f"{note}. One weak root letter drops")

    def add(self, steps, root, text, note):
        text = self.t.tidy(text)
        if len(steps) > 1 and self.plain(steps[-1][0]) == self.plain(text):
            return
        found, changed = self.find(text, root)
        if " changes" in note:
            if "آ" in text:
                note = note.split(":")[0] + ": the two sounds join and are written آ"
            elif len(changed) == 1:
                note = note.replace(" changes", f" becomes {self.t.letters(text)[changed[0]][0]}")
        if len(steps) > 1 and len(root) == 3 and len(found) + len(changed) < len(steps[-1][2]) + len(steps[-1][3]):
            gone = [c for c in root if c in "وي" and c not in [x for x, _ in self.t.letters(text)]]
            if gone and "join" not in note:
                note = note.replace(" changes", " drops") if " changes" in note else f"{note}, and the weak {gone[0]} drops"
        steps.append([text, note, found, changed])

    def pattern_of(self, text, root):
        """Read the pattern off a word whose root letters all show."""
        at, changed = self.find(text, root)
        if changed or len(at) != len(root):
            return None
        names = dict(zip(at, "فعلل"))
        return self.t.tidy("".join(names.get(i, c) + "".join(m) for i, (c, m) in enumerate(self.t.letters(text))))

    def verb(self, steps, root, form, lex=None, lemma=None):
        """root -> (Form I shape) -> the basic verb."""
        key = ".".join(root)
        if not lex:
            found = self.verbs.get((key, form), {})
            if not found:
                return None
            lex = max(found, key=found.get)
        past = self.he(lex, like=lemma or "") or lemma or self.t.lemma_text(lex, "verb")
        if form == 1 or form not in WAZN:
            ls = self.t.letters(past)
            mid = next((v for v in "\u0650\u064f" if len(ls) == 3 and v in ls[1][1]), "\u064e")
            if len(root) == 3 and root[1] in "وي" and ls[1][0] == "ا" and "ا" in (self.he(lex, asp="i") or ""):
                mid = "\u0650"  # like خَافَ يَخَافُ, from خَوِفَ
            wazn = "فَع" + mid + "لَ"
        else:
            wazn = WAZN[form]
        self.build(steps, root, wazn, past, f"{ADDS.get(form, 'basic verb')} ({wazn})")
        return lex

    def core(self, word, before, after):
        """The word without the pieces joined to it, and where it starts and ends."""
        ls = self.t.letters(word)
        pieces = [self.t.bare(p) for p, _ in before]
        lo = sum(len(p) for p in pieces)
        if "ال" in pieces and "ل" in pieces and self.t.bare(word).find("لل") in (0, 1):
            lo -= 1
        hi = len(ls) - sum(len(self.t.bare(p)) for p, _ in after)
        part = [[c, set(m)] for c, m in ls[lo:hi]]
        if not part:
            return word, 0, len(ls), False
        if "ال" in pieces:
            part[0][1].discard("\u0651")
        text = self.t.tidy("".join(c + "".join(sorted(m)) for c, m in part))
        return text, lo, hi, bool(after) and part[-1][0] == "ت"

    def steps(self, e, word):
        root, kind, form = e.get("root"), e.get("kind"), e.get("form")
        verb = kind in ("past", "present", "command")
        if not root or not e.get("lemma") or not (verb or kind in BUILT):
            return []
        lemma, wazn = e["lemma"], e.get("wazn", "")
        before, after = e.get("before", []), e.get("after", [])
        word = self.t.tidy(word)
        core, lo, hi, tied = self.core(word, before, after)
        steps = [[" ".join(root), "the root letters", [], []]]
        if e.get("chain"):  # a path written by hand
            for text, note in e["chain"]:
                self.add(steps, root, text, note)
        elif verb:
            self.verb_steps(steps, e, root, core, bool(after))
        else:
            self.noun_steps(steps, e, root, core)
        if len(steps) == 1:
            return []
        if not verb:
            self.ending(steps, e, root, core, tied)
        return self.join(steps, root, word, before, after, lo, hi)

    def verb_steps(self, steps, e, root, core, joined):
        kind, passive, mood = e["kind"], e.get("passive"), e.get("mood")
        lex = self.by_lemma.get((".".join(root), self.plain(e["lemma"])))
        lex = self.verb(steps, root, e.get("form") or 1, lex, e["lemma"])
        who = WHO.get(e.get("who"), "")
        if joined and re.search("\u064f?و$", core):
            core += "ا"
        if not lex:
            self.add(steps, root, core, f"{kind}, “{who}”")
            return
        if passive:
            self.add(steps, root, self.he(lex, vox="p") or e["lemma"], "passive: the doer isn't named")
        if kind != "past":
            now = self.he(lex, like=core, asp="i", vox="p" if passive else "a")
            if now:
                self.add(steps, root, now, "present tense, “he”")
        if kind == "command":
            self.add(steps, root, core, "command: take off the front of the present and its last vowel")
            return
        strip = lambda s: re.sub("[\u064e-\u0650\u0652]$", "", s)
        if mood and strip(steps[-1][0]) == strip(core):
            self.add(steps, root, core, MOOD[mood])
        else:
            self.add(steps, root, core, f"the “{who}” form" + (f", {MOOD[mood]}" if mood else ""))

    def noun_steps(self, steps, e, root, core):
        kind, lemma, wazn = e["kind"], e["lemma"], e.get("wazn", "")
        form = e.get("form") or FORM_OF.get(wazn)
        if e.get("rebuilt"):  # the lemma is the verb, and the word itself isn't in the dictionary
            self.verb(steps, root, form)
            return
        if form and (form != 1 or kind in ("masdar", "ism-maful") or (kind == "ism-fail" and not lemma.endswith("ة"))):
            self.verb(steps, root, form)
        if kind == "broken-plural":
            one = self.pattern_of(lemma, root)
            self.add(steps, root, lemma, "the singular" + (f", pattern {one}" if one else ""))
            single = re.sub("(\u064bا?|[\u064c-\u0650])$", "", core)
            self.build(steps, root, wazn, single, f"broken plural pattern {wazn}")
            return
        end = next((x for x in ("ِيَّة", "ِيّ") if lemma.endswith(x)), None)
        if end:
            stem = lemma[:-len(end)]
            base = next((b for b in (stem, *([stem + "َة"] if wazn.startswith("فَعِيل") else [])) if self.plain(re.sub("ئ|ؤ|أ$", "ء", b)) in self.lemmas), None)
            if base:
                base = re.sub("(?<=.)[ئؤ]$", "ء", base)
                one = self.pattern_of(base, root)
                self.add(steps, root, base, "the word it comes from" + (f", pattern {one}" if one else ""))
                self.add(steps, root, lemma, "add يّ to make it an adjective" if end == "ِيّ" else "add يَّة to make a new noun from it")
                return
        if not wazn:
            wazn = self.pattern_of(lemma, root)
        if wazn:
            name = {"masdar": "masdar (the name of the action), ", "ism-fail": "اسم فاعل (the doer), ",
                    "ism-maful": "اسم مفعول (what it is done to), "}.get(kind, "")
            self.build(steps, root, wazn, lemma, f"{name}pattern {wazn}")

    def ending(self, steps, e, root, core, tied):
        """Feminine, pair and plural endings."""
        kind, was = e.get("kind"), self.key(steps[-1][0])
        now = self.key(core)
        if tied and not now.endswith("ات"):
            now = now[:-1] + "ة"
        if now in (was, was + "ا"):
            return
        num = e.get("num")
        if kind == "broken-plural":
            note = "another form of the word"
        elif num == "d":
            fem = re.search("ت(ين|ان)$", now) and not was.endswith(("ة", "ت"))
            note = "add ة for the feminine and make it a pair" if fem else "make it a pair"
        elif num == "p" or now.endswith(("ين", "ون", "ات")):
            note = "add the plural ending"
        else:
            note = "add ة for the feminine" if now.endswith("ة") else "another form of the word"
        self.add(steps, root, core, note)

    def key(self, s):
        return re.sub("^[إأ]", "ا", self.t.bare(s))

    def join(self, steps, root, word, before, after, lo, hi):
        spot = self.find(word, root, lo, hi)
        if steps[-1][0] == word:
            steps[-1][2:] = spot
        elif before or after:
            joined = " and ".join(f"{p} ({NAMES.get(p, m)})" for p, m in [*before, *after])
            steps.append([word, f"join {joined}", *spot])
        elif self.plain(steps[-1][0]) == self.plain(word):
            steps[-1] = [word, steps[-1][1], *spot]
        else:
            steps.append([word, "the ending it takes in this sentence", *spot])
        return steps
