// everything the home page says, in one place

// the about-me text, shown on the home page and on the island
export const aboutMe = {
  hello: "hi, welcome to my website!",
  paragraphs: [
    "I got into VOCALOID through rhythm games, mostly through nostalgia. I care about this kind of stuff because it's a special kind of internet culture where humans can have a lot of control. It's like a special form of art.",
    "The nerdiest thing I've done is definitely memorizing the Top 200 most viewed songs. But I'm just a human person, and I too like other things outside of Vocaloid.",
    "Mostly, I like building things: software people actually use, and ways to make sense of big piles of data. Most of my projects end up being some mix of the two.",
  ],
};

export const status = [
  { label: "Currently", value: "building better ways to organize creative data" },
  { label: "Learning", value: "AI, data science, and web development" },
];

export const interests = ["archives", "interfaces", "music technology", "digital preservation"];

export const likes = ["osu!catch and osu!mania", "cookie dough ice cream", "silk pillowsheets"];

export const contact = {
  email: "kzen@sodapines.dev",
  github: "https://github.com/sodapines",
};

// each project also gets its own page at /projects/<slug>/
export const projects = [
  {
    slug: "rho-syzygy",
    title: "Rho Syzygy",
    url: "https://rho.sdp.moe/",
    linkLabel: "play it",
    image: "/projects/rho-syzygy.png",
    date: "Nov 2026 – now",
    about:
      "A rhythm game played with keyboard and mouse: 78 songs, a story mode, Discord accounts with cloud saves, per-chart leaderboards, replays, and a global lm ranking.",
    stack: "TypeScript, Vite, Cloudflare Workers, D1, Tauri",
    overview:
      "A rhythm game that runs in the browser, played with the keyboard and mouse, with a desktop build on the way. It has its own song library, a story mode, and online rankings.",
    highlights: [
      "78 songs, with difficulties from Beginner up and chart tags like Stairs and Stamina",
      "A three-chapter story mode, tutorial lessons, and a practice mode for drilling sections",
      "Discord sign-in with cloud saves, per-chart leaderboards, replays, and a global lm ranking worked out on the server from each play's inputs",
      "Daily challenges, achievements, and a profile with your top plays",
      "Colorblind note palettes, lanes you can bind to any key or mouse button, adjustable interface size, and gamepad menus",
      "Timing on Etterna Judge 5 windows, with a Stellar tier above perfect",
    ],
  },
  {
    slug: "vocal-synth-network",
    title: "Vocal Synthesis Collaboration Network",
    url: "https://sodapines.github.io/vocasynth-network/",
    linkLabel: "read the study",
    image: "/projects/vocal-synth-network.png",
    date: "Oct 2026 – now",
    about:
      "Network analysis of 42,600+ creators and 132,000+ collaboration ties across 116,137 songs from VocaDB. 69% of creators sit in one connected network, on average 5.1 collaborations apart.",
    stack: "Python, SQLite, NetworkX, igraph",
    overview:
      "A data story about who works with whom in the VOCALOID, UTAU, and Synthesizer V scene, built from the song credits fans record on VocaDB.",
    highlights: [
      "116,137 of the best-rated original songs on VocaDB (about 20% of all originals), with 42,600+ people and 132,000+ collaboration ties, from 2007 to now",
      "69% of creators sit in one connected network, on average 5.1 collaborations apart",
      "Tuners and mixers do a lot of the bridging between circles: 18% of the top 50 bridges, against 8% of creators",
      "Chapters on newcomers, how the network changed over the years, bridges, and partnerships, plus a map of the network you can explore",
      "Real structure checked against random reshuffles of the same credits, to separate it from chance",
      "A reproducible Python pipeline: cached VocaDB API requests, cleaning credits into roles, building the graph, the analysis, and a static export for the site",
    ],
    credit: "Data from VocaDB, licensed under CC BY 4.0.",
  },
  {
    slug: "39charts",
    title: "Music Analytics & Archival Platform",
    name: "39charts",
    url: "https://voca.sdp.moe/39charts/?src=nnd",
    linkLabel: "see the charts",
    image: "/projects/39charts.png",
    date: "Jun 2026 – now",
    about:
      "Archive of daily view counts for 4,000+ songs across YouTube, Niconico, and bilibili, with per-song profiles and cross-platform comparison.",
    stack: "HTML, CSS, JavaScript, Cloudflare Workers",
    overview:
      "Rankings of VOCALOID, Synthesizer V, and UTAU songs by their real view counts on Niconico, YouTube, and bilibili, kept as a daily archive so you can see how songs grow over time.",
    highlights: [
      "4,000+ songs ranked, by Niconico, YouTube, bilibili, or all three combined",
      "Filters for vocalist, producer, year, language, song type, and synth, with saved views and shareable links",
      "Per-song profiles and a tool for comparing songs across platforms",
      "Trending, recent, milestone, year, producer, and vocalist views",
    ],
  },
  {
    slug: "vocaloidle",
    title: "Music Trivia & Puzzle Platform",
    name: "VOCALOIDLE",
    url: "https://voca.sdp.moe/",
    linkLabel: "play today's puzzles",
    image: "/projects/vocaloidle.png",
    date: "May 2026 – now",
    about:
      "Eight daily games (Heardle, Grid, Higher/Lower, Timeline, Connections, Cover Reveal, Chain, Mikudle) with 18,000+ visitors since June 2026.",
    stack: "HTML, CSS, JavaScript, Cloudflare Workers, R2, KV",
    overview:
      "A home for daily VOCALOID games, built from thousands of songs, with new puzzles every midnight.",
    highlights: [
      "Eight daily games: Heardle, Grid, Higher/Lower, Timeline, Connections, Cover Reveal, Chain, and Mikudle",
      "18,000+ visitors since June 2026",
      "Easier settings, plus Unlimited and Practice modes, for most games",
      "Song details from VocaDB, with audio served from Cloudflare R2",
    ],
  },
];

export type Project = (typeof projects)[number];

// the updates log: what changed on the site and in the projects, newest first.
// date is "YYYY-MM-DD", or "YYYY-MM" when the day doesn't matter
export const updates = [
  { date: "2026-12-10", text: "A new home page: a song select, with a cover for each section. The old island is still around, if you can find it." },
  { date: "2026-12-09", text: "Moved to sdp.moe. VOCALOIDLE now lives at voca.sdp.moe, and Rho Syzygy at rho.sdp.moe." },
  { date: "2026-11-28", text: "The home page became a floating pine island, and each project got its own page." },
  { date: "2026-11", text: "Started Rho Syzygy, a rhythm game played with keyboard and mouse." },
  { date: "2026-10-31", text: "Rebuilt the site with Astro, and started writing here again." },
  { date: "2026-10", text: "Started the Vocal Synthesis Collaboration Network, a study of who makes songs with whom." },
  { date: "2026-06", text: "39charts: daily view counts for 4,000+ songs across YouTube, Niconico, and bilibili." },
  { date: "2026-05", text: "VOCALOIDLE: eight daily VOCALOID games." },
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
    blurb: "hi, welcome to my website! VOCALOID by way of rhythm games, data, and things people actually use.",
    color: "#ff5fa2",
    tint: "#fff0f6",
    deep: "#d6176f",
  },
  {
    id: "projects",
    title: "projects",
    kana: "つくったもの",
    thing: "the signpost",
    blurb: "Games, charts, and a data story, mostly about VOCALOID.",
    color: "#20b2a8",
    tint: "#e9f8f6",
    deep: "#0b7a73",
  },
  {
    id: "blog",
    title: "blog",
    kana: "にっき",
    thing: "the open notebook",
    blurb: "Longer notes, updates, and things I'm thinking through.",
    color: "#8f74ff",
    tint: "#f4f0ff",
    deep: "#5b3fd6",
  },
  {
    id: "updates",
    title: "updates",
    kana: "おしらせ",
    thing: "the noticeboard",
    blurb: "What's new on the site and in my projects, newest first.",
    color: "#e8a317",
    tint: "#fff8e6",
    deep: "#8a5a00",
  },
  {
    id: "songs",
    title: "top 5 songs",
    kana: "ベスト5",
    thing: "the radio",
    blurb: "My five favorite VOCALOID songs, in order.",
    color: "#ff8a3d",
    tint: "#fff3ea",
    deep: "#a84a0a",
  },
  {
    id: "likes",
    title: "things i like",
    kana: "すきなもの",
    thing: "the soda bottle",
    blurb: "Things I like right now, in no particular order.",
    color: "#3a8dff",
    tint: "#edf4ff",
    deep: "#1f5fc4",
  },
  {
    id: "contact",
    title: "contact",
    kana: "おてがみ",
    thing: "the mailbox",
    blurb: "Email is the best place to reach me. GitHub is there for code and public stuff.",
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
