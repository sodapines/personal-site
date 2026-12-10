// the home page's song select: browse the tracks with the arrow keys, the mouse wheel
// or a click, and open one to slide its section in. the address follows along (/#blog),
// so links to a section work and the browser's back button closes it again.
// scrolling down through the list for four whole laps, without stopping, reveals a secret
// last track.

import { secret, sections, type SectionId } from "../data/site";
import { startDrift } from "./drift";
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
    const next = rows.map((_, index) => (index < count ? offsetOf(index) : 0));
    let jumped = false;
    rows.forEach((row, index) => {
      if (index >= count) return;
      const offset = next[index];
      // a row that wraps from one end to the other jumps there instead of sliding across
      const wrapped = Math.abs(offset - offsets[index]) > 1;
      jumped ||= wrapped;
      row.classList.toggle("jump", wrapped);
      row.style.setProperty("--y", `${offset * step + Math.sign(offset) * lift}px`);
      row.style.setProperty("--x", `${Math.abs(offset) * 24}px`);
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

  function select(index: number, quiet = false) {
    const next = (index + count) % count;
    if (next === selected && !quiet) return;
    selected = next;
    paint(selected);
    layout();
    if (quiet) return;
    sfx.tick();
    if (!still.matches) {
      stage.art.animate([{ transform: "scale(0.97)", opacity: 0.7 }, { transform: "none", opacity: 1 }], {
        duration: 170,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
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
      stage.art.animate(
        [
          { transform: "scale(0.9) rotate(-4deg)", opacity: 0, filter: "brightness(2)" },
          { transform: "none", opacity: 1, filter: "none" },
        ],
        { duration: 520, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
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
    select(index, true);
    show(id);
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
    show(null);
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
