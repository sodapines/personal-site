# sodapines.dev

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

- `src/data/site.ts` - the home page's words: projects, songs, likes, contact, and the six sections
- `src/pages/index.astro` - the home page. Every section is plain HTML here; the island's panel shows the same HTML
- `src/scripts/grove.ts` - the floating pine island (three.js under one spotlight, then dithered to two tones with ink outlines)
- `src/pages/blog/` - the blog list and post pages
- `src/pages/projects/` - the projects list and one page per project (their words live in `src/data/site.ts`)
- `public/projects/` - the dithered project screenshots; `public/og.png` - the picture shown when the site is shared
- `src/components/PageShell.astro` - header and footer for the blog pages
- `src/layouts/Base.astro` - `<head>` and fonts
- `src/styles/global.css` - site styling. `--ink`, `--paper`, and `--accent` also color the island
- `public/` - images and other files served as they are

## The island

Each of the six things on the island opens one section: the big pine (about), the signpost (projects),
the notebook (blog), the radio (top 5 songs), the soda bottle (things i like), and the mailbox (contact).
`/#blog` and friends open a section directly.

To change what a section says, edit `src/data/site.ts` or the matching `<section>` in `index.astro`.
To move or reshape a thing, edit its builder and its entry in `spots` in `grove.ts`.

Without WebGL (or JavaScript), the home page shows the same sections as a plain column of text.

Pushing to `main` deploys the site through GitHub Actions.

## Checking performance

Add `?fps` to the address (e.g. `sodapines.dev/?fps`) to see frame time, draw calls, and the quality level in the corner.
If frames keep taking longer than about 26 ms, the island steps down on its own (bigger dots, then no shadows).
`?quality=0`, `1`, or `2` forces a level.

## Updating the share picture

`public/og.png` is a 1200×630 snapshot of the island. `/?snapshot` shows the island with no labels or text, ready to capture.

