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

export const projects = [
  {
    title: "Rho Syzygy",
    url: "https://sodapines.github.io/rhythm-game/",
    date: "Nov 2026 – now",
    about:
      "A rhythm game played with keyboard and mouse: 78 songs, a story mode, Discord accounts with cloud saves, per-chart leaderboards, replays, and a global pp ranking.",
    stack: "TypeScript, Vite, Cloudflare Workers, D1, Tauri",
  },
  {
    title: "Vocal Synthesis Collaboration Network",
    url: "https://sodapines.github.io/vocasynth-network/",
    date: "Oct 2026 – now",
    about:
      "Network analysis of 42,600+ creators and 132,000+ collaboration ties across 116,137 songs from VocaDB. 69% of creators sit in one connected network, on average 5.1 collaborations apart.",
    stack: "Python, SQLite, NetworkX, igraph",
  },
  {
    title: "Music Analytics & Archival Platform",
    url: "https://vocaloidle.sodapines.dev/39charts/?src=nnd",
    date: "Jun 2026 – now",
    about:
      "Archive of daily view counts for 4,000+ songs across YouTube, Niconico, and bilibili, with per-song profiles and cross-platform comparison.",
    stack: "HTML, CSS, JavaScript, Cloudflare Workers",
  },
  {
    title: "Music Trivia & Puzzle Platform",
    url: "https://vocaloidle.sodapines.dev/",
    date: "May 2026 – now",
    about:
      "Eight daily games (Heardle, Grid, Higher/Lower, Timeline, Connections, Cover Reveal, Chain, Mikudle) with 18,000+ visitors since June 2026.",
    stack: "HTML, CSS, JavaScript, Cloudflare Workers, R2, KV",
  },
];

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
