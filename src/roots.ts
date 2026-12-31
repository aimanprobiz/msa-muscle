import { useEffect, useState } from "react";

/** The short meaning of a root. `basic` ones come from the dictionary, as the meaning of the root's basic verb. */
export interface RootMeaning { text: string; basic: boolean }

let all: Map<string, string> | undefined;

export function readRoots(file: string): Map<string, string> {
  return new Map(file.split(/\r?\n/).filter(Boolean).map((l) => [l.slice(0, l.indexOf(" ")), l.slice(l.indexOf(" ") + 1)] as const));
}

export function meaningOf(roots: Map<string, string>, root: string[]): RootMeaning | undefined {
  const text = roots.get(root.join(""));
  if (!text) return undefined;
  return text[0] === "~" ? { text: text.slice(1), basic: true } : { text, basic: false };
}

/** The list is a file of its own, so that the shelf opens without it. It is kept for offline use with the app. */
export function useRootMeaning(root: string[] | undefined): RootMeaning | undefined {
  const [, ready] = useState(!!all);
  useEffect(() => {
    if (all) return;
    let live = true;
    import("./roots.txt?raw").then((m) => {
      all = readRoots(m.default);
      if (live) ready(true);
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  return all && root?.length ? meaningOf(all, root) : undefined;
}
