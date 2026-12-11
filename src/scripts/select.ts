// the home page's song select: browse the tracks with the arrow keys, the mouse wheel
// or a click, and open one to slide its section in. the address follows along (/#blog),
// so links to a section work and the browser's back button closes it again.
// scrolling down through the list for four whole laps, without stopping, reveals a secret
// last track.

import { secret, sections, type SectionId } from "../data/site";
import { startDrift } from "./drift";
import { bezier, mix, run, type Run } from "./motion";
import { setSound, sfx, soundOn, unlock } from "./sound";

const TITLE = document.title;
const tracks = [...sections, secret];
const ISLAND = tracks.length - 1;
// how many laps down the list it takes to find the secret, and how long a pause
// (in milliseconds) counts as stopping
const LAPS = 4;
const PAUSE = 1200;

export function startSelect() {
  const root = document.documentElement;
  const page = document.querySelector<HTMLElement>(".ss")!;
  const wheel = page.querySelector<HTMLElement>(".ss-wheel")!;
  const rows = [...wheel.querySelectorAll<HTMLLIElement>("li")];
  const links = rows.map((row) => row.querySelector<HTMLAnchorElement>("a")!);
  const card = page.querySelector<HTMLElement>(".ss-card")!;
  const parts = page.querySelectorAll<HTMLElement>(".ss-section");
  const stage = {
    art: page.querySelector<HTMLElement>(".ss-stage-art")!,
    jacket: page.querySelector<HTMLImageElement>(".ss-jacket")!,
    number: page.querySelector<HTMLElement>(".ss-number")!,
    title: page.querySelector<HTMLElement>(".ss-title")!,
    kana: page.querySelector<HTMLElement>(".ss-kana")!,
    blurb: page.querySelector<HTMLElement>(".ss-blurb")!,
    watermark: page.querySelector<HTMLElement>(".ss-watermark")!,
    back: page.querySelector<HTMLButtonElement>(".ss-back")!,
  };
  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const narrow = matchMedia("(max-width: 759px), (max-height: 539px)");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const drift = startDrift(document.querySelector<HTMLCanvasElement>(".ss-drift")!, still);

  // on the big layout the cover turns: each thing as an animated picture of it going round
  const turning = (index: number) => index < sections.length && !narrow.matches && !still.matches;
  const turnSrc = (index: number) => `/jackets/turn/${tracks[index].id}.png`;

  // the secret starts hidden on every visit. count is how many tracks are in the list:
  // seven, or eight once it's found
  let found = false;
  let count = sections.length;
  rows[ISLAND].classList.add("locked");

  let selected = 0;
  let opened: SectionId | null = null;
  let offsets = rows.map(() => 0);
  let listScroll = 0;

  // ---------------------------------------------------------------- list

  // where each row sits, counted from the selected one: two above it, the rest below,
  // and the list wraps around
  const offsetOf = (index: number) => ((index - selected + count + 2) % count) - 2;

  function layout() {
    const height = wheel.clientHeight;
    // rows are 64px tall and the selected one 120px, so the rest move 28px apart to fit it.
    // there's room for two rows above the selected one and four below; a fifth below waits out of sight
    const step = Math.max(68, Math.min(84, (height - 120) / 6));
    const lift = 28;
    const above = 2 * step + lift + 32;
    const below = 4 * step + lift + 32;
    wheel.style.setProperty("--center", `${Math.max(above, (height - above - below) / 2 + above)}px`);
    const fade = [1, 0.72, 0.46, 0.28, 0.16, 0];
    // the gentle curve the rows sit on: a wide circle whose middle is off to the right
    const radius = 900;
    const next = rows.map((_, index) => (index < count ? offsetOf(index) : 0));
    let jumped = false;
    rows.forEach((row, index) => {
      if (index >= count) return;
      const offset = next[index];
      // a row that wraps from one end to the other jumps there instead of sliding across
      const wrapped = Math.abs(offset - offsets[index]) > 1;
      jumped ||= wrapped;
      row.classList.toggle("jump", wrapped);
      const y = Math.min(radius * 0.95, Math.abs(offset * step + Math.sign(offset) * lift));
      const angle = Math.asin(y / radius);
      row.style.setProperty("--y", `${Math.sign(offset) * y}px`);
      row.style.setProperty("--x", `${(Math.abs(offset) * 10 + radius - Math.sqrt(radius * radius - y * y)).toFixed(1)}px`);
      row.style.setProperty("--r", `${(-Math.sign(offset) * angle * 0.15 * (180 / Math.PI)).toFixed(2)}deg`);
      row.style.setProperty("--s", String(1 - Math.abs(offset) * 0.03));
      row.style.setProperty("--o", String(fade[Math.abs(offset)]));
      row.style.zIndex = String(10 - Math.abs(offset));
      row.style.visibility = offset > 4 ? "hidden" : "";
      if (offset === 0) links[index].setAttribute("aria-current", "true");
      else links[index].removeAttribute("aria-current");
    });
    offsets = next;
    if (jumped) {
      requestAnimationFrame(() => requestAnimationFrame(() => rows.forEach((row) => row.classList.remove("jump"))));
    }
  }

  function paint(index: number) {
    const track = tracks[index];
    root.style.setProperty("--color", track.color);
    root.style.setProperty("--tint", track.tint);
    root.style.setProperty("--deep", track.deep);
    themeColor?.setAttribute("content", track.tint);
    stage.jacket.src = turning(index) ? turnSrc(index) : links[index].querySelector("img")!.src;
    drift.color(track.color);
    stage.number.textContent = String(index + 1).padStart(2, "0");
    stage.title.textContent = track.title;
    stage.kana.textContent = track.kana;
    stage.blurb.textContent = track.blurb;
    stage.watermark.textContent = "watermark" in track ? track.watermark : track.kana;
  }

  // the page's curves: a soft landing, a plain ease-out, and the card's slower start
  const EASE = bezier(0.2, 0.8, 0.2, 1);
  const EASE_OUT = bezier(0, 0, 0.58, 1);
  const UNFOLD = bezier(0.55, 0, 0.2, 1);
  const moving = () => !still.matches && !narrow.matches;
  // the song select is scaled up on big screens; this turns screen pixels into its own
  const scale = () => page.getBoundingClientRect().width / page.offsetWidth || 1;

  // stepping through quickly (a fast spin, or a held arrow key): the rows hurry along and
  // the big cover just swaps in place, instead of flying in for every track it passes
  const FAST = 200;
  let lastSelect = 0;
  let slowDown = 0;

  function select(index: number, quiet = false) {
    const next = (index + count) % count;
    if (next === selected && !quiet) return;
    // where the new track's little cover is right now, before the list moves
    const from = links[next].querySelector("img")!.getBoundingClientRect();
    const now = performance.now();
    const fast = !quiet && now - lastSelect < FAST;
    if (!quiet) lastSelect = now;
    root.classList.toggle("ss-fast", fast);
    clearTimeout(slowDown);
    if (fast) slowDown = window.setTimeout(() => root.classList.remove("ss-fast"), FAST + 60);
    selected = next;
    paint(selected);
    layout();
    if (quiet) return;
    sfx.tick();
    if (!moving() || opened) return;
    if (fast) swap();
    else fly(from);
  }

  // a quick, quiet change of cover for when the list is spinning fast
  function swap() {
    flight.forEach((move) => move.cancel());
    flight = [run(stage.jacket, (e) => ({ opacity: String(mix(0.75, 1, e)) }), { duration: 140, easing: EASE_OUT })];
  }

  // the big cover comes in from the direction of the little one in the list (starting partway
  // there, so it never sits on top of the list), and the words fade up under it
  let flight: Run[] = [];
  function fly(from: DOMRect) {
    // a quick spin starts a new flight before the last one lands: measure from where it ends
    flight.forEach((move) => move.cancel());
    const k = scale();
    const to = stage.jacket.getBoundingClientRect();
    const size = stage.jacket.offsetWidth * k;
    const PART = 0.45;
    const dx = ((from.left + from.width / 2 - (to.left + to.width / 2)) / k) * PART;
    const dy = ((from.top + from.height / 2 - (to.top + to.height / 2)) / k) * PART;
    const grow = 1 - (1 - from.width / size) * PART;
    flight = [
      run(
        stage.jacket,
        (e) => ({
          transform: `translate(${mix(dx, 0, e)}px, ${mix(dy, 0, e)}px) scale(${mix(grow, 1, e)}) rotate(${mix(-1, -2, e)}deg)`,
          opacity: String(mix(0.3, 1, e)),
        }),
        { duration: 340, easing: EASE },
      ),
      ...[stage.number, stage.title, stage.kana, stage.blurb].map((part, i) =>
        run(part, (e) => ({ transform: `translateY(${mix(8, 0, e)}px)`, opacity: String(e) }), {
          duration: 260,
          delay: 60 + i * 30,
          easing: EASE,
        }),
      ),
    ];
  }

  // opening and closing change the left side's layout (a smaller cover, a narrower column,
  // the back button). everything there glides from where it was to where it ends up, together
  let morphs: Run[] = [];
  function morph(change: () => void) {
    if (!moving()) {
      change();
      return;
    }
    [...morphs, ...flight].forEach((move) => move.cancel());
    const k = scale();
    const parts = [stage.jacket, stage.number, stage.title, stage.kana, stage.blurb];
    const before = parts.map((part) => part.getBoundingClientRect());
    const titleSize = parseFloat(getComputedStyle(stage.title).fontSize);
    const hadBack = stage.back.offsetParent !== null;
    // the stage's own transitions wait until the glide is over
    root.classList.add("ss-morphing");
    change();
    const after = parts.map((part) => part.getBoundingClientRect());
    const glide = { duration: 480, easing: EASE };
    const runs = parts.map((part, i) => {
      const [a, b] = [before[i], after[i]];
      if (part === stage.jacket) {
        const dx = (a.left + a.width / 2 - (b.left + b.width / 2)) / k;
        const dy = (a.top + a.height / 2 - (b.top + b.height / 2)) / k;
        const grow = a.width / b.width;
        return run(
          part,
          (e) => ({ transform: `translate(${mix(dx, 0, e)}px, ${mix(dy, 0, e)}px) scale(${mix(grow, 1, e)}) rotate(-2deg)` }),
          glide,
        );
      }
      // the title changes size too; the rest only move
      const grow = part === stage.title ? titleSize / parseFloat(getComputedStyle(stage.title).fontSize) : 1;
      const [dx, dy] = [(a.left - b.left) / k, (a.top - b.top) / k];
      return run(
        part,
        (e) => ({
          "transform-origin": "0 0",
          transform: `translate(${mix(dx, 0, e)}px, ${mix(dy, 0, e)}px) scale(${mix(grow, 1, e)})`,
        }),
        glide,
      );
    });
    if (!hadBack && stage.back.offsetParent !== null) {
      runs.push(
        run(stage.back, (e) => ({ opacity: String(e), transform: `translateY(${mix(10, 0, e)}px)` }), {
          duration: 320,
          delay: 200,
          easing: EASE,
        }),
      );
    }
    morphs = runs;
    Promise.all(runs.map((move) => move.done)).then(() => {
      if (morphs === runs) root.classList.remove("ss-morphing");
    });
  }

  // opening a track: its card unfolds out of the row that was clicked or picked
  function unfold(from: DOMRect, id: SectionId) {
    const k = scale();
    root.classList.add("ss-unfolding");
    // where the row sits inside the card, side by side, in the song select's own pixels
    const box = card.getBoundingClientRect();
    const sides = [from.top - box.top, box.right - from.right, box.bottom - from.bottom, from.left - box.left].map((side) =>
      Math.max(0, side / k),
    );
    run(
      card,
      (e) => ({
        "clip-path": `inset(${sides.map((side) => `${mix(side, 0, e).toFixed(1)}px`).join(" ")} round ${mix(14, 18, e)}px)`,
      }),
      { duration: 460, easing: UNFOLD },
    ).done.then(() => root.classList.remove("ss-unfolding"));
    const section = page.querySelector<HTMLElement>(`.ss-section[data-section="${id}"]`);
    if (section) {
      run(section, (e) => ({ opacity: String(e), transform: `translateY(${mix(10, 0, e)}px)` }), {
        duration: 300,
        delay: 160,
        easing: EASE,
      });
    }
  }

  // ---------------------------------------------------------------- the secret track

  let downRun = 0;
  let lastDown = 0;

  // one step through the list. going down LAPS whole laps without stopping or turning
  // back, then past the last track, finds the secret
  function move(step: number) {
    if (step < 0) {
      downRun = 0;
      select(selected - 1);
      return;
    }
    const now = performance.now();
    downRun = now - lastDown > PAUSE ? 1 : downRun + 1;
    lastDown = now;
    if (!found && selected === sections.length - 1 && downRun >= sections.length * LAPS) reveal();
    else select(selected + 1);
  }

  function reveal() {
    found = true;
    count = tracks.length;
    rows[ISLAND].classList.remove("locked");
    rows[ISLAND].classList.add("revealed");
    select(ISLAND, true);
    sfx.secret();
    if (!still.matches) {
      run(
        stage.art,
        (e) => ({
          transform: `scale(${mix(0.9, 1, e)}) rotate(${mix(-4, 0, e)}deg)`,
          opacity: String(e),
          filter: `brightness(${mix(2, 1, e)})`,
        }),
        { duration: 520, easing: EASE },
      );
    }
  }

  // off to the island, with a quick fade to its night colors
  function leave() {
    sfx.pickup();
    if (still.matches) {
      location.href = "/island/";
      return;
    }
    root.classList.add("ss-leaving");
    setTimeout(() => (location.href = "/island/"), 380);
  }

  // coming back with the browser's back button can restore the page mid-fade
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) root.classList.remove("ss-leaving");
  });

  // ---------------------------------------------------------------- opening a track

  function show(id: SectionId | null) {
    opened = id;
    root.classList.toggle("ss-open", id !== null);
    parts.forEach((part) => (part.hidden = part.dataset.section !== id));
    const section = sections.find((item) => item.id === id);
    document.title = section ? `${section.title} · sodapines` : TITLE;
  }

  function open(id: SectionId, push = true) {
    const index = sections.findIndex((section) => section.id === id);
    if (index < 0) return;
    if (narrow.matches && !opened) listScroll = window.scrollY;
    downRun = 0;
    const from = opened ? null : links[index].getBoundingClientRect();
    morph(() => {
      select(index, true);
      show(id);
    });
    if (from && moving()) unfold(from, id);
    if (push) history.pushState({ open: id }, "", `#${id}`);
    if (narrow.matches) window.scrollTo(0, 0);
    card.scrollTop = 0;
    page.querySelector<HTMLElement>(`.ss-section[data-section="${id}"]`)?.focus({ preventScroll: true });
    sfx.pickup();
  }

  // the selected track: a section opens, the secret leaves for the island
  const go = (index: number) => (index === ISLAND ? leave() : open(sections[index].id));

  function close() {
    if (!opened) return;
    // if we opened it, going back in history closes it (popstate does the rest)
    if (history.state?.open) {
      history.back();
      return;
    }
    history.replaceState(null, "", location.pathname + location.search);
    closed();
  }

  function closed() {
    morph(() => show(null));
    sfx.setdown();
    if (narrow.matches) window.scrollTo(0, listScroll);
    links[selected].focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- input

  links.forEach((link, index) =>
    link.addEventListener("click", (event) => {
      event.preventDefault();
      go(index);
    }),
  );

  stage.art.addEventListener("click", () => {
    if (!opened) go(selected);
  });
  stage.back.addEventListener("click", close);

  window.addEventListener("popstate", () => {
    const id = location.hash.slice(1) as SectionId;
    if (sections.some((section) => section.id === id)) {
      if (id !== opened) open(id, false);
    } else if (opened) {
      closed();
    }
  });

  const inList = () => document.activeElement?.closest(".ss-wheel li") ?? null;

  window.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (opened) {
      if (event.key === "Escape") close();
      return;
    }
    if (narrow.matches) return;
    const typing = event.target instanceof HTMLElement && event.target.closest("a, button, input, textarea");
    const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0;
    if (step && (!typing || inList())) {
      event.preventDefault();
      const focused = inList();
      move(step);
      if (focused) links[selected].focus({ preventScroll: true });
    } else if (event.key === "Enter" && !typing) {
      event.preventDefault();
      go(selected);
    }
  });

  // the mouse wheel and trackpads spin the list: a row per wheel notch, or per 45px or so
  // of trackpad travel, carrying the rest over so slow scrolls still move
  const NOTCH = 45;
  let spin = 0;
  let lastWheel = 0;
  let lastStep = 0;
  page.addEventListener(
    "wheel",
    (event) => {
      if (opened || narrow.matches) return;
      const dy = event.deltaMode === 1 ? event.deltaY * 32 : event.deltaMode === 2 ? event.deltaY * 400 : event.deltaY;
      if (!dy) return;
      const now = performance.now();
      // a new gesture, or a change of direction, starts counting again
      if (now - lastWheel > 200 || Math.sign(dy) !== Math.sign(spin)) spin = 0;
      lastWheel = now;
      spin += dy;
      if (Math.abs(spin) < NOTCH || now - lastStep < 50) return;
      const direction = Math.sign(spin);
      const focused = inList();
      move(direction);
      if (focused) links[selected].focus({ preventScroll: true });
      // keep a little left over, but never bank up a long queue of steps
      spin = direction * Math.min(Math.abs(spin) - NOTCH, NOTCH);
      lastStep = now;
    },
    { passive: true },
  );

  // ---------------------------------------------------------------- sound

  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("keydown", unlock, true);
  const soundButton = page.querySelector<HTMLButtonElement>(".ss-sound")!;
  const showSound = () => {
    soundButton.textContent = soundOn() ? "sound on" : "sound off";
    soundButton.setAttribute("aria-pressed", String(soundOn()));
  };
  showSound();
  soundButton.addEventListener("click", () => {
    setSound(!soundOn());
    showSound();
    sfx.tick();
  });

  // ---------------------------------------------------------------- start

  // big windows: lay out at laptop size and scale up to fill them (see select.css)
  const fit = () => {
    root.style.setProperty("--k", String(Math.min(1.6, Math.max(1, Math.min(innerWidth / 1280, innerHeight / 800)))));
    layout();
  };
  window.addEventListener("resize", fit);
  // the list's spacing comes from its height. Safari can start this script before the
  // stylesheet arrives, when the list is still the long plain one, so lay it out again
  // whenever its size changes, not just when the window does
  new ResizeObserver(() => layout()).observe(wheel);
  const fromLink = location.hash.slice(1) as SectionId;
  const start = Math.max(0, sections.findIndex((section) => section.id === fromLink));
  select(start, true);
  root.classList.add("ss-ready");
  narrow.addEventListener("change", () => paint(selected));
  // fetch the other turning covers once things are quiet, so switching tracks doesn't wait
  if (turning(0)) {
    const fetchAll = () => sections.forEach((_, index) => (new Image().src = turnSrc(index)));
    if ("requestIdleCallback" in window) requestIdleCallback(fetchAll, { timeout: 3000 });
    else setTimeout(fetchAll, 1500);
  }
  if (sections[start].id === fromLink) {
    show(fromLink);
    card.scrollTop = 0;
  } else {
    show(null);
  }
}
