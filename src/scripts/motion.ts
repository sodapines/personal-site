// a small animator that runs on the page's own clock, for the song select's moves.
//
// why not element.animate() or CSS transitions: browsers can run transform and opacity
// animations on their graphics side, and on some machines that side starts a new animation
// a frame before it paints the layout change that came with it. opening a track shrinks the
// cover and glides it from its old size, so for that one frame the old, big cover showed at
// the glide's starting scale: a flash of a much bigger cover. this sets inline styles once a
// frame instead, so every painted frame has the layout and the motion together.

export type Easing = (x: number) => number;

// the same curves CSS's cubic-bezier() draws: find where the curve is at x, return its y
export function bezier(x1: number, y1: number, x2: number, y2: number): Easing {
  const at = (t: number, p1: number, p2: number) => 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let low = 0;
    let high = 1;
    let t = x;
    for (let i = 0; i < 24; i++) {
      if (at(t, x1, x2) < x) low = t;
      else high = t;
      t = (low + high) / 2;
    }
    return at(t, y1, y2);
  };
}

export const mix = (from: number, to: number, e: number) => from + (to - from) * e;

export type Run = { cancel(): void; done: Promise<void> };

type Styles = Record<string, string>;

// animate one element: frame(e) gives its inline styles at progress e (0 to 1, eased).
// the first frame applies straight away, even with a delay, like fill: "backwards". the
// element's own CSS transitions are off while it runs, or each frame would start one. at the
// end, or on cancel, the inline styles go and the stylesheet takes over again
export function run(
  element: HTMLElement,
  frame: (e: number) => Styles,
  { duration, delay = 0, easing }: { duration: number; delay?: number; easing: Easing },
): Run {
  const touched = new Set<string>(["transition"]);
  const apply = (styles: Styles) => {
    for (const [name, value] of Object.entries(styles)) {
      touched.add(name);
      element.style.setProperty(name, value);
    }
  };
  let finish = () => {};
  const done = new Promise<void>((resolve) => (finish = resolve));
  let request = 0;
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    cancelAnimationFrame(request);
    touched.forEach((name) => element.style.removeProperty(name));
    finish();
  };
  element.style.setProperty("transition", "none");
  apply(frame(0));
  const start = performance.now() + delay;
  const tick = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    apply(frame(easing(t)));
    if (t < 1) request = requestAnimationFrame(tick);
    else end();
  };
  request = requestAnimationFrame(tick);
  return { cancel: end, done };
}
