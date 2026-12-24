// Markdown and figures live in the repository. Vite resolves them locally,
// including on an offline host. No user-authored files enter this reader.
const chapters = import.meta.glob<string>("../../../../docs/handbook/[0-9][0-9]-*.md", {
  eager: true,
  query: "?raw",
  import: "default",
});
export const figures = import.meta.glob<string>("../../../../docs/handbook/images/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});

export const book = Object.entries(chapters)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, text]) => {
    const id = path.split("/").pop()!.slice(0, -3);
    const blocks = text.trim().split(/\r?\n\s*\r?\n/);
    const title = blocks.shift()!.slice(2);
    const intro = blocks.shift()!;
    const sections: { heading: string; blocks: string[] }[] = [];
    for (const block of blocks) {
      if (block.startsWith("## ")) sections.push({ heading: block.slice(3), blocks: [] });
      else sections.at(-1)!.blocks.push(block);
    }
    return { id, title, intro, sections };
  });

export const groups: Record<string, string> = {
  "01": "Get started",
  "04": "Design & test",
  "09": "On your Glyph",
  "11": "Other tools",
};

function words(value: string) {
  return value
    .toLowerCase()
    .replace(/\b(rgb|leds?|lights?)\b/g, "lighting")
    .replace(/\bd[ -]?pad\b/g, "dpad")
    .replace(/\b(delete|deleting)\b/g, "remove")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ");
}

const index = book.flatMap((chapter) =>
  chapter.sections.map(({ heading, blocks }, section) => ({
    chapter,
    section,
    heading,
    title: words(heading),
    body: words([chapter.title, ...blocks].join(" ").replace(/\]\([^)]+\)/g, "]")),
  })),
);

export function searchBook(query: string) {
  const terms = words(query).filter(
    (term) => term && !["a", "the", "i", "to", "do", "how", "my", "on"].includes(term),
  );
  if (!terms.length) return [];
  return index
    .filter(({ title, body }) =>
      terms.every(
        (term) => title.some((word) => word.startsWith(term)) || body.some((word) => word.startsWith(term)),
      ),
    )
    .sort((a, b) => {
      const score = (title: string[]) =>
        terms.filter((term) => title.some((word) => word.startsWith(term))).length;
      return score(b.title) - score(a.title);
    });
}
