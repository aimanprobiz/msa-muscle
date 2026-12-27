/** The turning leaf. The new pages are already in place below; copies of the old ones move away over them. */

const TIME = 560;
let running: (() => void) | undefined;

/** A picture of the pages to move away. Only the paragraphs on them and on the pages beside them are copied: a whole chapter would make the turn slow. */
export const copyPages = (pages: HTMLElement): HTMLElement => {
  const flow = pages.querySelector<HTMLElement>(".flow")!;
  const short = nearby(pages, flow);
  const c = pages.cloneNode(!short) as HTMLElement;
  if (short) c.append(...[...pages.children].map((e) => (e === flow ? short : e.cloneNode(true))));
  c.classList.add("copy");
  c.inert = true;
  c.setAttribute("aria-hidden", "true");
  c.append(Object.assign(document.createElement("div"), { className: "shade" }));
  return c;
};

function nearby(pages: HTMLElement, flow: HTMLElement): HTMLElement | undefined {
  const blocks = [...flow.querySelectorAll<HTMLElement>(":scope > section > *")];
  if (blocks.length < 4) return undefined;
  const view = pages.getBoundingClientRect(), box = flow.getBoundingClientRect(), css = getComputedStyle(flow);
  const paper = parseFloat(css.columnWidth) + parseFloat(css.columnGap);
  const near = blocks.filter((b) => [...b.getClientRects()].some((r) => r.right > view.left - paper && r.left < view.right + paper));
  const first = near[0]?.getClientRects()[0];
  if (!first) return undefined;
  const c = flow.cloneNode(false) as HTMLElement, section = document.createElement("section"), space = document.createElement("div");
  // the first paragraph starts as far down its page as in the book
  space.style.height = `${first.top - box.top}px`;
  section.append(space, ...near.map((b) => b.cloneNode(true)));
  (section.children[1] as HTMLElement).style.marginTop = "0";
  c.append(section);
  const skipped = Math.round((box.right - first.right) / paper);
  c.style.transform = `translateX(${new DOMMatrix(css.transform).m41 - skipped * paper}px)`;
  return c;
}

/** Stops a leaf that is still turning. */
export function settle() {
  running?.();
  running = undefined;
}

/** Copies move away, and then the pages below show. */
function clear(last: Animation, tidy: () => void) {
  running = tidy;
  last.onfinish = () => {
    tidy();
    if (running === tidy) running = undefined;
  };
}
const quiet = (stage: HTMLElement) => matchMedia("(prefers-reduced-motion: reduce)").matches || !stage.animate;
const easing = "cubic-bezier(.35,.1,.3,1)";

function swing(el: HTMLElement, from: number, to: number) {
  el.classList.add("leaf");
  el.lastElementChild!.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: TIME, easing });
  return el.animate([{ transform: `rotateY(${from}deg)` }, { transform: `rotateY(${to}deg)` }], { duration: TIME, easing, fill: "both" });
}

/** Two pages side by side. `ahead` turns to the next page, which in an Arabic book means that the left leaf goes to the right. */
export function turnLeaf(stage: HTMLElement, pages: HTMLElement, old: HTMLElement, ahead: boolean) {
  settle();
  if (quiet(stage)) return;
  const LEFT = "inset(0 50% 0 0)", RIGHT = "inset(0 0 0 50%)";
  const fresh = copyPages(pages), still = old.cloneNode(true) as HTMLElement;
  still.style.clipPath = fresh.style.clipPath = ahead ? RIGHT : LEFT;
  old.style.clipPath = ahead ? LEFT : RIGHT;
  stage.append(still, old, fresh);
  const way = ahead ? 180 : -180;
  swing(old, 0, way);
  clear(swing(fresh, -way, 0), () => [old, fresh, still].forEach((c) => c.remove()));
}

interface Bound {
  ahead: boolean;
  /** by one page, not a jump */
  one: boolean;
  /** whether the page is the right half of the open book, before and after */
  from: boolean;
  to: boolean;
  paper: number;
  peek: number;
  outer: number;
}

/**
 * One page at a time, as if you look at one half of an open book. From the right page to the left one the eye only moves
 * across the spine. From the left page on, its leaf turns over the spine, and the eye follows it to the right page.
 */
export function turnBound(stage: HTMLElement, pages: HTMLElement, old: HTMLElement, { ahead, one, from, to, paper, peek, outer }: Bound) {
  settle();
  if (quiet(stage)) return;
  const desk = stage.parentElement!;
  const fresh = copyPages(pages);
  /** the page before or after a copied one, or blank paper at the end of its section */
  const beside = (page: HTMLElement, way: 1 | -1) => {
    const c = page.cloneNode(true) as HTMLElement;
    const flow = c.querySelector<HTMLElement>(".flow")!;
    flow.style.transform = `translateX(${new DOMMatrix(flow.style.transform).m41 + way * paper}px)`;
    c.querySelectorAll(".margins").forEach((m) => m.remove());
    return c;
  };
  const spread = Object.assign(document.createElement("div"), { className: "spread" });
  Object.assign(spread.style, { top: `${stage.offsetTop}px`, left: "0", width: `${2 * paper}px`, height: `${stage.offsetHeight}px` });
  const put = (c: HTMLElement, right: boolean) => {
    c.style.width = `${paper}px`;
    c.style.left = `${right ? paper : 0}px`;
    c.style.transformOrigin = right ? "0 50%" : "100% 50%";
    spread.append(c);
    return c;
  };
  const eye = (right: boolean) => ({ transform: `translateX(${right ? peek - paper : outer}px)` });
  const slide = one && from !== to && ahead === from;
  if (slide) {
    put(old, from);
    put(fresh, to);
  } else {
    const oldRight = from ? old : beside(old, -1), oldLeft = from ? beside(old, 1) : old;
    const newRight = to ? fresh : beside(fresh, -1), newLeft = to ? beside(fresh, 1) : fresh;
    put(ahead ? oldRight : newRight, true);
    put(ahead ? newLeft : oldLeft, false);
    const way = ahead ? 180 : -180;
    swing(put(ahead ? oldLeft : oldRight, !ahead), 0, way);
    swing(put(ahead ? newRight : newLeft, ahead), -way, 0);
  }
  spread.append(Object.assign(document.createElement("i"), { className: "spine" }));
  (spread.lastElementChild as HTMLElement).style.left = `${paper}px`;
  desk.append(spread);
  desk.classList.add("turning");
  clear(spread.animate([eye(from), eye(to)], { duration: slide ? 340 : TIME, easing, fill: "both" }), () => {
    spread.remove();
    desk.classList.remove("turning");
  });
}
