"""Check that the app explains words exactly as prepare.py does.

Usage: python parity.py camel_morph_msa_v1.0.db fixes.json book.json 4000   (words from a book, plus random dictionary words)
Writes parity.json for prepare/parity.test.ts.
"""
import json, random, sys

import prepare as P
from chain import Chains

db, fixes, book, count = sys.argv[1:5]
data = json.load(open(fixes, encoding="utf-8"))
only_here = {P.tidy(w) for w in data.pop("only_here", [])}  # the app's dictionary leaves these out
fixes = {k: {P.tidy(w): v for w, v in d.items()} for k, d in data.items()}
words = P.Words(db)
chains = Chains(db, P)
known = {t[2] for c in json.load(open(book, encoding="utf-8"))["chapters"] for p in c["paras"] for t in p}
random.seed(7)
surfaces = random.sample(sorted(words.an._db.stem_hash), int(count))
joins = [("", ""), ("ال", ""), ("و", "ها"), ("وال", ""), ("لل", ""), ("ي", "ون"), ("", "ات"), ("", "ين"), ("ف", ""), ("ب", "ه"), ("", "وا"), ("", "تم")]
for s in surfaces:
    a, b = random.choice(joins)
    found = words.an.analyze(a + s + b) or words.an.analyze(s)
    if found:
        known.add(P.tidy(P.pretty(random.choice(found)["diac"])))
glosses, lemmas, by_word = {**P.COMMON, **fixes["glosses"]}, fixes["lemmas"], fixes["entries"]
out = {}
for w in sorted(known):
    if by_word.get(w, {}).get("kind") == "name" or w in only_here:
        continue
    e, a, doubt = words.entry(w)
    if e and e.get("lemma") in glosses:
        e["gloss"] = glosses[e["lemma"]]
    if e and e.get("lemma") in lemmas:
        e.update(lemmas[e["lemma"]])
    if w in by_word:
        e, doubt = {k: v for k, v in {**(e or {}), **by_word[w]}.items() if v is not None}, False
    shown = P.fill(w, a["diac"]) if a and not doubt else w
    if e and (steps := chains.steps(e, shown)):
        e["steps"] = steps
    if e:
        e.pop("chain", None)
    out[w] = [shown, e, doubt]
json.dump(out, open("parity.json", "w", encoding="utf-8"), ensure_ascii=False)
print(len(out), "words")
