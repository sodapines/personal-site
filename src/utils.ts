// post dates have no time, so format in UTC to keep them on the written day
export function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

// "2026.11.03": the short date on the home page's blog list
export function dotDate(date: Date) {
  return date.toISOString().slice(0, 10).replaceAll("-", ".");
}

// the first paragraph of a post as plain text, cut to about one line
export function firstLine(markdown: string | undefined, max = 90) {
  const paragraph = (markdown ?? "").trim().split(/\n\s*\n/)[0] ?? "";
  const text = paragraph
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#*_`>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  return `${text.slice(0, text.lastIndexOf(" ", max)).replace(/[,;:.]$/, "")}…`;
}
