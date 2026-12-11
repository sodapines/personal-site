# sdp.moe

A small personal website for kzen / sodapines, built with [Astro](https://astro.build).

## Running it

- `npm install` - install dependencies
- `npm run dev` - start a local preview at http://localhost:4321
- `npm run build` - build the site into `dist/`

## Writing a post

The easy way: open [Pages CMS](https://app.pagescms.org), pick this repository, and write the post there. Saving commits it to `main`, which deploys the site.

To do it by hand, add a Markdown file to `src/content/blog/`:

```md
---
title: Post title
date: 2026-04-30
---

Post text goes here.
```

The filename becomes the URL, so `my-post.md` lives at `/blog/my-post/`.

## Files

- `src/data/site.ts` - the site's words: projects, songs, likes, contact, the updates log, and the seven sections with their colors
- `src/pages/index.astro` - the home page, a song-select screen. Every section is plain HTML here
- `src/scripts/select.ts` and `src/styles/select.css` - the home page's list, opening a section, and its look
- `src/scripts/drift.ts` - the faint dots drifting up behind the home page
- `src/scripts/motion.ts` - the small animator the home page's moves run on (see below)
- `public/jackets/` - the track covers, one for each thing on the island; `public/jackets/turn/` - the same things turning, as animated PNGs
- `public/songs/` - each favorite song's YouTube thumbnail in two tones, made by `scripts/song-thumbs.py`
- `src/pages/island.astro` - the old floating pine island, now a secret at `/island/`
- `src/scripts/grove.ts` - the island itself (three.js under one spotlight, then dithered to two tones with ink outlines)
- `src/pages/blog/` - the blog list and post pages
- `src/pages/projects/` - the projects list and one page per project (their words live in `src/data/site.ts`)
- `public/projects/` - the dithered project screenshots; `public/og.png` - the picture shown when the site is shared
- `src/components/PageShell.astro` and `src/styles/pages.css` - header, footer, and look for the blog, project, and 404 pages
- `src/components/Wordmark.astro` - the site's name: the pixel pine (`src/data/pine.ts`), "sdp.moe", and ソーダパインズ, in the page's track colors
- `src/layouts/Base.astro` - `<head>` and fonts
- `src/styles/global.css` - styling for the island page. `--ink`, `--paper`, and `--accent` also color the island itself
- `public/` - images and other files served as they are

## The home page

The seven sections are tracks in a list, like a rhythm game's song select. The arrow keys, the mouse wheel,
or a click pick one, and Enter or a click opens it; Esc goes back. `/#blog` and friends open a section directly.
Each track has three colors in `src/data/site.ts`: `color` for its cover, `tint` for the page, and `deep` for text.
The last track (08) is a secret: it joins the list after you scroll down through it four whole laps without
stopping (on phones it waits far below the list), and it leads to the island. It hides again whenever
the page loads. `LAPS` and `PAUSE` at the top of `select.ts` set how hard it is to find.

Each cover in `public/jackets/` is a 440×440, two-color capture of one thing on the island:
`/island/?snapshot#<id>` with `--ink` set to the track's `color` and `--paper` to white, with the thing and its
shadow centered. The secret track's cover, `island.png`, is the whole island from `/island/?snapshot` at 440×440.

On the big layout the cover turns: `public/jackets/turn/<id>.png` is an animated PNG of the thing going round,
30 frames at 8 a second. To capture one, open `/island/?snapshot#<id>`, set `window.pose.still = true` (it holds
the thing still), then step `window.pose.turn` from 0 to 2π, screenshotting each frame. Each animation is cropped
to everything the thing covers over the whole turn, so it spins in place. With reduced motion turned on, the
cover stays still and the dots don't drift.

Picking a track flies its little cover out of the list into the big one, and opening it unfolds the card
out of its row. The rows sit on a curve (the `radius` in `layout()` in `select.ts`), and a dotted glow in the
track's color sits behind the cover (`.ss-glow` in `select.css`).

These moves run on `motion.ts`, which sets inline styles once a frame, rather than on `element.animate()` or
CSS transitions. Browsers can run those on their graphics side, and on some machines that side starts a new
animation a frame before it paints the layout change that came with it: opening a track flashed the cover at
the glide's starting scale for one frame. Keep new moves on `motion.ts` too.

On big windows the whole song select is laid out at laptop size and scaled up by `--k` (1 to 1.6) to fill the
window, so sizes in `select.css` use `cqw`/`cqh` (the scaled box) rather than `vw`/`vh`.

To add an update, put a line at the top of `updates` in `src/data/site.ts`.

To change a favorite song, edit `favorites` in `src/data/site.ts`, then make its thumbnail from the video's id
(the `v=` part of its YouTube link): `python3 scripts/song-thumbs.py <id>`. It saves
`public/songs/<id>.png`, dithered to orange and white like the covers.

Without JavaScript, the home page shows the list and then every section as a plain column of text.

## The island

Each of the seven things on the island opens one section: the big pine (about), the signpost (projects),
the notebook (blog), the noticeboard (updates), the radio (favorite songs), the soda bottle (things i like), and the mailbox (contact).
`/island/#blog` and friends open a section directly.

To change what a section says, edit `src/data/site.ts` or the matching `<section>` in `island.astro`
(and in `index.astro`, which has its own copy of each section's layout).
To move or reshape a thing, edit its builder and its entry in `spots` in `grove.ts`.

Without WebGL (or JavaScript), the island page shows the same sections as a plain column of text.

Pushing to `main` deploys the site through GitHub Actions.

## Checking performance

Add `?fps` to the island's address (e.g. `sdp.moe/island/?fps`) to see frame time, draw calls, and the quality level in the corner.
If frames keep taking longer than about 26 ms, the island steps down on its own (bigger dots, then no shadows).
`?quality=0`, `1`, or `2` forces a level.

## Updating the share picture

`public/og.png` is a 1200×630 snapshot of the home page as it first loads: a 1280×672 window at 0.9375× scale, with reduced motion on (so the cover is still) and the sound button and key hint hidden.

