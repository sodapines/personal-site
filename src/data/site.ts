// everything the home page says, in one place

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
    url: "https://sodapines.github.io/rhythm-game/",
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
    url: "https://vocaloidle.sodapines.dev/39charts/?src=nnd",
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
    url: "https://vocaloidle.sodapines.dev/",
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

export const favorites = [
  { url: "https://www.youtube.com/watch?v=shs0rAiwsGQ", song: "Senbonzakura", producer: "Kurousa", vocal: "Hatsune Miku" },
  { url: "https://www.youtube.com/watch?v=sSYoz0JmnZo", song: "Electric Angel (Giga ver.)", producer: "Giga", vocal: "Kagamine Rin, Kagamine Len" },
  { url: "https://www.youtube.com/watch?v=o1iz4L-5zkQ", song: "Kimagure Mercy", producer: "Hachioji-P", vocal: "Hatsune Miku" },
  { url: "https://www.youtube.com/watch?v=B6vKLsh09Qw", song: "Saji no Majinai", producer: "r-906", vocal: "Hatsune Miku" },
  { url: "https://www.youtube.com/watch?v=EfghN2SBAHQ", song: "Villainous Self-Riser", producer: "Jesus-P", vocal: "Kagamine Len" },
];

// the six things on the island, in the order the menu lists them
export const sections = [
  { id: "about", title: "about me", thing: "the big pine" },
  { id: "projects", title: "projects", thing: "the signpost" },
  { id: "blog", title: "blog", thing: "the open notebook" },
  { id: "songs", title: "top 5 songs", thing: "the radio" },
  { id: "likes", title: "things i like", thing: "the soda bottle" },
  { id: "contact", title: "contact", thing: "the mailbox" },
] as const;

export type SectionId = (typeof sections)[number]["id"];
