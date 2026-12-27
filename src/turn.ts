/** The turning leaf. The new pages are already in place below; copies of the old ones move away over them. */

const TIME = 480;
let running: (() => void) | undefined;

export const copyPages = (pages: HTMLElement): HTMLElement => {
  const c = pages.cloneNode(true) as HTMLElement;
  c.classList.add("copy");
  c.inert = true;
  c.setAttribute("aria-hidden", "true");
  c.append(Object.assign(document.createElement("div"), { className: "shade" }));
  return c;
};

/** Stops a leaf that is still turning. */
export function settle() {
  running?.();
  running = undefined;
}

/** `ahead` turns to the next page, which in an Arabic book means that the left leaf goes to the right. */
export function turnLeaf(stage: HTMLElement, pages: HTMLElement, old: HTMLElement, ahead: boolean, sides: 1 | 2) {
  settle();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !stage.animate) return;
  const fresh = copyPages(pages);
  const easing = "cubic-bezier(.35,.1,.3,1)";
  const all = [old, fresh];
  const move = (el: HTMLElement, from: number, to: number) => {
    el.classList.add("leaf");
    const a = el.animate([{ transform: `rotateY(${from}deg)` }, { transform: `rotateY(${to}deg)` }], { duration: TIME, easing, fill: "both" });
    el.lastElementChild!.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: TIME, easing });
    return a;
  };
  let last: Animation;
  if (sides === 1) {
    // one page: the leaf hangs at the right edge
    for (const c of all) c.style.transformOrigin = "100% 50%";
    if (ahead) {
      stage.append(old);
      last = move(old, 0, 100);
    } else {
      stage.append(old, fresh);
      last = move(fresh, 100, 0);
    }
  } else {
    const LEFT = "inset(0 50% 0 0)", RIGHT = "inset(0 0 0 50%)";
    const still = old.cloneNode(true) as HTMLElement;
    all.push(still);
    still.style.clipPath = fresh.style.clipPath = ahead ? RIGHT : LEFT;
    old.style.clipPath = ahead ? LEFT : RIGHT;
    stage.append(still, old, fresh);
    const way = ahead ? 180 : -180;
    move(old, 0, way);
    last = move(fresh, -way, 0);
  }
  const done = () => all.forEach((c) => c.remove());
  running = done;
  last.onfinish = () => {
    done();
    if (running === done) running = undefined;
  };
}
