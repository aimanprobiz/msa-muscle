"""Shrink the Camel Morph database to what the app needs to explain words on the device.

Usage: python compact.py camel_morph_msa_v1.0.db fixes.json ../src/tools/words.bin
"""
import gzip, json, os, sys
from multiprocessing import Pool

import prepare as P
from chain import HE, Chains, FORM_OF

FEATS = "pos per gen form_gen num form_num asp vox mod cas prc3 prc2 prc1 prc0 enc0".split()
AFFIX = FEATS[1:]


class Table:
    """Numbers for repeated strings."""
    def __init__(self):
        self.at, self.rows = {}, []

    def __call__(self, x):
        if x not in self.at:
            self.at[x] = len(self.rows)
            self.rows.append(x)
        return self.at[x]


def tell(lex):
    """The "he" forms the steps pass through: past, passive past, present, passive present."""
    def forms(**f):
        out = [P.tidy(P.pretty(r["diac"])) for r in CH.gen.generate(lex, {"pos": "verb", **HE, "vox": "a", "mod": "i", **f})]
        return " ".join(dict.fromkeys(out))
    return "\t".join([lex, forms(), forms(vox="p"), forms(asp="i"), forms(asp="i", vox="p")])


def main():
    global CH
    db_path, fixes_path, out = sys.argv[1:4]
    from camel_tools.morphology.database import MorphologyDB
    CH = Chains(db_path, P)
    db = MorphologyDB(db_path, "a")
    cats, combos, patterns, glosses = Table(), Table(), Table(), Table()

    def affixes(table):
        rows = {}
        for surface, found in table.items():
            seen = dict.fromkeys(
                (cats(c), a.get("diac", ""), *(("" if a.get(f, "") == "-" else a.get(f, "")) for f in AFFIX)) for c, a in found)
            rows[surface] = [[r[0], r[1], combos(r[2:])] for r in seen]
        return rows

    head = {"prefixes": affixes(db.prefix_hash), "suffixes": affixes(db.suffix_hash)}
    lines = []
    for surface in sorted(db.stem_hash):
        rows = []
        for c, a in db.stem_hash[surface]:
            d, lex = a["diac"], a["lex"]
            rows.append("|".join(map(str, (
                cats(c), d, "" if lex == d else lex, a.get("root", ""), patterns(a.get("pattern_abstract", "")),
                glosses(a.get("gloss", "")), combos(tuple(a.get(f, "") for f in FEATS)),
                "" if float(a.get("lex_logprob") or -99) == -99 else a["lex_logprob"]))))
        lines.append(surface + "\t" + "\t".join(dict.fromkeys(rows)))

    def compat(table):
        return {cats(a): sorted(cats(b) for b in bs) for a, bs in table.items()}

    verbs = [f"{root}|{form or ''}|{max(d, key=d.get)}" for (root, form), d in CH.verbs.items()]
    by_lemma = [f"{root}|{lemma}|{lex}" for (root, lemma), lex in CH.by_lemma.items()]
    with Pool(4) as pool:
        told = pool.map(tell, sorted({l for d in CH.verbs.values() for l in d}), chunksize=50)

    # the only lemmas the steps look up: what يّ and يَّة words may come from
    bases = set()
    for lemma in CH.lemmas:
        for end in ("ِيَّة", "ِيّ"):
            if lemma.endswith(CH.plain("ب" + end)[1:]):
                stem = lemma[: -len(CH.plain("ب" + end)[1:])]
                for b in (stem, stem + "َة"):
                    b = P.re.sub("ئ|ؤ|أ$", "ء", b)
                    if b in CH.lemmas:
                        bases.add(b)
    fixes = json.load(open(fixes_path, encoding="utf-8"))
    tidy_keys = lambda d: {P.tidy(k): v for k, v in d.items()}
    head.update(
        combos=[list(c) for c in combos.rows], patterns=patterns.rows, ab=compat(db.prefix_stem_compat),
        bc=compat(db.stem_suffix_compat), ac=compat(db.prefix_suffix_compat), bases=sorted(bases),
        glosses={**P.COMMON, **tidy_keys(fixes["glosses"])}, lemmas=tidy_keys(fixes["lemmas"]),
        words={k: v for k, v in tidy_keys(fixes["entries"]).items() if v.get("kind") != "name" and k not in {P.tidy(w) for w in fixes.get("only_here", [])}},
    )
    parts = [json.dumps(head, ensure_ascii=False, separators=(",", ":")), "\n".join(glosses.rows), "\n".join(lines),
             "\n".join(verbs), "\n".join(by_lemma), "\n".join(told)]
    raw = "\u0001".join(parts).encode()
    with open(out, "wb") as f:
        f.write(gzip.compress(raw, 9, mtime=0))
    print([len(p) for p in parts], len(raw), os.path.getsize(out))


if __name__ == "__main__":
    main()
