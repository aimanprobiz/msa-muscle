"""Join saved shamela.ws pages into the plain text that prepare.py reads.

Usage: python shamela.py out.txt page1.html page2.html ... [--until "heading"]
"""
import argparse, html, re

ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("pages", nargs="+")
ap.add_argument("--until", help="stop before this heading")
ap.add_argument("--meta", default="", help="header lines, separated by |")
a = ap.parse_args()

lines, stop = [], False
for path in a.pages:
    src = open(path, encoding="utf-8").read()
    body = re.search(r'<div[^>]*class="[^"]*nass[^"]*"[^>]*>(.*?)</div>', src, re.S).group(1)
    first = True
    for p in re.findall(r"<p[^>]*>(.*?)</p>", body, re.S):
        p = re.sub(r"<a [^>]*btn_tag.*?</a>", "", p, flags=re.S)
        text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", p))).strip()
        if not text:
            continue
        head = re.fullmatch(r"\[(.+)\]", text)
        if head and a.until and head[1] == a.until:
            stop = True
            break
        if head:
            lines.append("# " + head[1])
        elif first and lines and not lines[-1].startswith("#") and not re.search(r"[.!؟:]$", lines[-1]):
            lines[-1] += " " + text  # a paragraph that runs over the page break
        else:
            lines.append(text)
        first = False
    if stop:
        break
open(a.out, "w", encoding="utf-8").write("\n".join(a.meta.split("|")) + "\n\n" + "\n".join(lines) + "\n")
