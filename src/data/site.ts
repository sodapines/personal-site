import type { IconName } from "./icons";

// everything the home page says, in one place

// the about-me text, shown on the home page and on the island
export const aboutMe = {
  hello: "hi, welcome to my website!",
  paragraphs: [
    "I got into VOCALOID through rhythm games, and honestly a lot of it is nostalgia. I love it because it's this weird corner of internet culture where people get a ton of control over what they make. It's kind of its own art form.",
    "The nerdiest thing I've done is definitely memorizing the Top 200 most viewed songs. But I'm a normal human person too, I promise, and I like plenty of stuff outside of Vocaloid.",
    "Mostly I just like building things, whether that's apps for other people or ways to make sense of giant piles of data. Most of my projects end up being a bit of both.",
  ],
};

export const status = [
  { label: "Currently", value: "trying to make creative data less of a mess" },
  { label: "Learning", value: "AI, data science, and web dev" },
];

export const interests = ["archives", "interfaces", "music tech", "keeping old internet stuff alive"];

// icon is one of the pixel pictures in src/data/icons.ts
export const likes: { name: string; icon: IconName }[] = [
  { name: "osu!catch and osu!mania", icon: "lanes" },
  { name: "cookie dough ice cream", icon: "icecream" },
  { name: "silk pillowsheets", icon: "pillow" },
];

export const contact = {
  email: "kzen@sodapines.dev",
  github: "https://github.com/sodapines",
};

// each project also gets its own page at /projects/<slug>/. tagline is the short line under its name there
export const projects = [
  {
    slug: "rho-syzygy",
    title: "Rho Syzygy",
    tagline: "my keyboard-and-mouse rhythm game",
    url: "https://rho.sdp.moe/",
    linkLabel: "play it",
    image: "/projects/rho-syzygy.png",
    date: "Nov 2026 – now",
    about:
      "My rhythm game, played with keyboard and mouse. 78 songs, a story mode, Discord logins with cloud saves, a leaderboard for every chart, replays, and a global lm ranking.",
    stack: "TypeScript, Vite, Cloudflare Workers, D1, Tauri",
    overview:
      "It runs right in your browser, and a desktop version is on the way. It's got its own songs, a story mode, and online rankings so you can see how you stack up.",
    highlights: [
      "78 songs, from Beginner charts on up, tagged with stuff like Stairs and Stamina so you know what you're getting into",
      "A three-chapter story mode, tutorials if you're new, and a practice mode for drilling the parts you keep messing up",
      "Sign in with Discord and your saves follow you. Every chart has a leaderboard and replays, and there's a global lm ranking the server works out from each play's inputs",
      "Daily challenges, achievements, and a profile to show off your top plays",
      "Colorblind-friendly note colors, any key or mouse button for any lane, a resizable interface, and menus that work with a gamepad",
      "Timing uses Etterna's Judge 5 windows, plus a Stellar tier for when perfect isn't enough",
    ],
  },
  {
    slug: "vocal-synth-network",
    title: "Vocal Synthesis Collaboration Network",
    tagline: "a data story about VOCALOID collabs",
    url: "https://sodapines.github.io/vocasynth-network/",
    linkLabel: "read the study",
    image: "/projects/vocal-synth-network.png",
    date: "Oct 2026 – now",
    about:
      "Who makes songs with who: 42,600+ creators and 132,000+ collabs across 116,137 songs from VocaDB. Turns out 69% of them are all connected, 5.1 collabs apart on average.",
    stack: "Python, SQLite, NetworkX, igraph",
    overview:
      "Who works with who in the VOCALOID, UTAU, and Synthesizer V scene, pieced together from all the song credits fans have logged on VocaDB.",
    highlights: [
      "116,137 of VocaDB's best-rated original songs (about 20% of all originals), covering 42,600+ people and 132,000+ collabs from 2007 to now",
      "69% of creators are part of one big connected network, 5.1 collabs apart on average. Small world",
      "Tuners and mixers do a lot of the work connecting different circles: they're 18% of the top 50 bridges, but only 8% of creators",
      "Chapters on newcomers, how things changed over the years, bridges, and partnerships, plus a map of the whole network you can poke around in",
      "Everything's checked against random shuffles of the same credits, so the patterns aren't just luck",
      "A Python pipeline you can rerun yourself: cached VocaDB requests, sorting credits into roles, building the graph, the analysis, and exporting it all for the site",
    ],
    credit: "Data from VocaDB, licensed under CC BY 4.0.",
  },
  {
    slug: "39charts",
    title: "39charts",
    tagline: "view-count charts for VOCALOID songs",
    url: "https://voca.sdp.moe/39charts/?src=nnd",
    linkLabel: "see the charts",
    image: "/projects/39charts.png",
    date: "Jun 2026 – now",
    about:
      "Daily view counts for 6,000+ songs on YouTube, Niconico, and bilibili, saved every day, with a page for each song and a way to compare them across sites.",
    stack: "HTML, CSS, JavaScript, Cloudflare Workers",
    overview:
      "VOCALOID, Synthesizer V, and UTAU songs ranked by their real view counts on Niconico, YouTube, and bilibili. It saves the numbers every day, so you can watch songs grow over time.",
    highlights: [
      "6,000+ songs, ranked by Niconico, YouTube, bilibili, or all three added up",
      "Filter by vocalist, producer, year, language, song type, or synth, then save your view or send someone the link",
      "A page for every song, plus a tool for comparing songs across platforms",
      "Views for what's trending, what's new, milestones, years, producers, and vocalists",
    ],
  },
  {
    slug: "vocaloidle",
    title: "VOCALOIDLE",
    tagline: "daily VOCALOID games",
    url: "https://voca.sdp.moe/",
    linkLabel: "play today's puzzles",
    image: "/projects/vocaloidle.png",
    date: "May 2026 – now",
    about:
      "Eight daily VOCALOID games (Heardle, Grid, Higher/Lower, Timeline, Connections, Cover Reveal, Chain, Mikudle). 20,000+ people have stopped by since June 2026.",
    stack: "HTML, CSS, JavaScript, Cloudflare Workers, R2, KV",
    overview:
      "New puzzles every midnight, made from thousands of songs. Basically Wordle, but for VOCALOID fans.",
    highlights: [
      "Eight games every day: Heardle, Grid, Higher/Lower, Timeline, Connections, Cover Reveal, Chain, and Mikudle",
      "20,000+ visitors since June 2026",
      "Easier settings, plus Unlimited and Practice modes for most games, if one a day isn't enough",
      "Song info comes from VocaDB, and the audio's served from Cloudflare R2",
    ],
  },
];

export type Project = (typeof projects)[number];

// the updates log: what changed on the site and in the projects, newest first.
// date is "YYYY-MM-DD", or "YYYY-MM" when the day doesn't matter
export const updates = [
  { date: "2026-12-10", text: "New home page! It's a song select now, with a cover for each section. The old island's still around somewhere, if you can find it." },
  { date: "2026-12-09", text: "Moved to sdp.moe! VOCALOIDLE lives at voca.sdp.moe now, and Rho Syzygy at rho.sdp.moe." },
  { date: "2026-11-28", text: "The home page turned into a little floating pine island, and every project got its own page." },
  { date: "2026-11", text: "Started Rho Syzygy, my keyboard-and-mouse rhythm game." },
  { date: "2026-10-31", text: "Rebuilt the site with Astro during a late-night motivation burst, and started writing here again." },
  { date: "2026-10", text: "Started the Vocal Synthesis Collaboration Network, a deep dive into who makes songs with who." },
  { date: "2026-06", text: "Made 39charts, which keeps track of daily views for 6,000+ songs on YouTube, Niconico, and bilibili." },
  { date: "2026-05", text: "Made VOCALOIDLE, eight daily VOCALOID games." },
  { date: "2026-04-29", text: "sodapines.dev went up." },
];

export const favorites = [
  { url: "https://www.youtube.com/watch?v=shs0rAiwsGQ", song: "Senbonzakura", producer: "Kurousa", vocal: "Hatsune Miku" },
  { url: "https://www.youtube.com/watch?v=sSYoz0JmnZo", song: "Electric Angel (Giga ver.)", producer: "Giga", vocal: "Kagamine Rin, Kagamine Len" },
  { url: "https://www.youtube.com/watch?v=o1iz4L-5zkQ", song: "Kimagure Mercy", producer: "Hachioji-P", vocal: "Hatsune Miku" },
  { url: "https://www.youtube.com/watch?v=B6vKLsh09Qw", song: "Saji no Majinai", producer: "r-906", vocal: "Hatsune Miku" },
  { url: "https://www.youtube.com/watch?v=EfghN2SBAHQ", song: "Villainous Self-Riser", producer: "Jesus-P", vocal: "Kagamine Len" },
];

// the seven sections, in order: the tracks on the home page and the things on the island.
// kana is the little Japanese caption under each title.
// on the home page each track has its own colors: color is its cover, tint the page behind it,
// and deep the darker shade used for text (dark enough to read on the tint).
// its cover is /jackets/<id>.png, the island object drawn in white dots on its color.
export const sections = [
  {
    id: "about",
    title: "about me",
    kana: "じこしょうかい",
    thing: "the big pine",
    blurb: "hi, welcome to my website! it's mostly VOCALOID stuff, with some rhythm games and data projects mixed in.",
    color: "#ff5fa2",
    tint: "#fff0f6",
    deep: "#d6176f",
  },
  {
    id: "projects",
    title: "projects",
    kana: "つくったもの",
    thing: "the signpost",
    blurb: "Stuff I've made: games, charts, and a data story. Mostly VOCALOID, obviously.",
    color: "#20b2a8",
    tint: "#e9f8f6",
    deep: "#0b7a73",
  },
  {
    id: "blog",
    title: "blog",
    kana: "にっき",
    thing: "the open notebook",
    blurb: "Where I ramble about whatever's on my mind.",
    color: "#8f74ff",
    tint: "#f4f0ff",
    deep: "#5b3fd6",
  },
  {
    id: "updates",
    title: "updates",
    kana: "おしらせ",
    thing: "the noticeboard",
    blurb: "What's new around here, newest first.",
    color: "#e8a317",
    tint: "#fff8e6",
    deep: "#8a5a00",
  },
  {
    id: "songs",
    title: "favorite songs",
    kana: "すきなうた",
    thing: "the radio",
    blurb: "My five favorite VOCALOID songs. Yes, they're in order.",
    color: "#ff8a3d",
    tint: "#fff3ea",
    deep: "#a84a0a",
  },
  {
    id: "likes",
    title: "things i like",
    kana: "すきなもの",
    thing: "the soda bottle",
    blurb: "Stuff I'm into right now, in no particular order.",
    color: "#3a8dff",
    tint: "#edf4ff",
    deep: "#1f5fc4",
  },
  {
    id: "contact",
    title: "contact",
    kana: "おてがみ",
    thing: "the mailbox",
    blurb: "Email's the best way to reach me. GitHub's where my code lives.",
    color: "#2fb874",
    tint: "#eaf8f0",
    deep: "#137a47",
  },
] as const;

// the hidden seventh track on the home page. it shows up after scrolling down through
// the whole list, and leads to the old island. its cover is the island itself
// (/jackets/island.png), so color here only tints the big faint ひみつ behind it
export const secret = {
  id: "island",
  title: "・・・",
  kana: "???",
  watermark: "ひみつ",
  blurb: "something's hiding here.",
  color: "#7d8fb8",
  tint: "#e7ecf4",
  deep: "#24325c",
};

export type SectionId = (typeof sections)[number]["id"];
