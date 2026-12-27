"""Write the short meaning of each root for the word card.

Usage: python roots.py ../src/tools/words.bin ../src/roots.txt
roots.txt here was written by hand, for the most common roots. Other roots take the meaning of their basic verb (Form I)
from the dictionary, and are marked with ~.
"""
import gzip, sys
from pathlib import Path

words, out = sys.argv[1:3]
hand = [l.split(" ", 1) for l in Path(__file__).with_name("roots.txt").read_text(encoding="utf-8").splitlines() if l]
_, glosses, stems, verbs, *_ = gzip.decompress(Path(words).read_bytes()).decode().split("\x01")
glosses = glosses.split("\n")
basic = {}
for line in verbs.split("\n"):
    root, form, lemma = line.split("|")
    if form == "1":
        basic.setdefault(root, lemma)
meaning = {}
for line in stems.split("\n"):
    for row in line.split("\t")[1:]:
        cat, diac, lemma, root, _, gloss, *_ = row.split("|")
        if basic.get(root) == (lemma or diac) and glosses[int(gloss)] not in ("", "NO_ANALYSIS"):
            meaning.setdefault(root.replace(".", ""), glosses[int(gloss)])
known = {root for root, _ in hand}
rows = [f"{root} {text}" for root, text in hand]
rows += [f"{root} ~{', '.join(text.replace('_', ' ').split(';')[:3])}" for root, text in sorted(meaning.items()) if root not in known and len(root) in (3, 4)]
Path(out).write_text("\n".join(rows) + "\n", encoding="utf-8")
print(len(hand), "by hand,", len(rows) - len(hand), "from the dictionary")
