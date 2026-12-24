import { describe, expect, it } from "vitest";
import { book, figures, searchBook } from "./book";

describe("Senscope handbook", () => {
  it("bundles the numbered chapters and every illustration used by the reader", () => {
    expect(book[0]?.id).toBe("01-start");
    expect(book.at(-1)?.id).toBe("12-workbench");
    const referenced = new Set<string>();
    for (const chapter of book) {
      expect(chapter.intro).toBeTruthy();
      expect(chapter.sections.length).toBeGreaterThan(0);
      for (const { heading, blocks } of chapter.sections) {
        expect(heading).toBeTruthy();
        expect(blocks.length).toBeGreaterThan(0);
        for (const block of blocks) {
          if (block.startsWith("![")) referenced.add(block.split("](")[1]!.slice(0, -1));
        }
      }
    }
    expect(new Set(Object.keys(figures).map((path) => path.split("handbook/")[1]))).toEqual(referenced);
  });

  it.each([
    ["How do I delete a profile?", "Rename or remove an installed profile"],
    ["2ip", "Choose how opposites work"],
    ["RGB", "Set button lighting"],
    ["LEDs", "Set button lighting"],
    ["Dpad", "Route the left stick to the D-pad"],
    ["center both sticks", "Center both sticks with one hold"],
    ["weak side B", "Find a Crouching Weak Side-B"],
    ["MX1", "Make Mode and X1 produce MX1 together"],
    ["AI assistant", "Choose how you want to work"],
    ["working folder", "Use a working folder to finish your draft with an agent"],
    ["numeric target", "Choose a numeric target"],
  ])("finds the relevant section for %s", (term, heading) => {
    expect(searchBook(term)[0]?.heading).toBe(heading);
  });
  it("returns no unrelated fallback results", () => {
    expect(searchBook(" ")).toEqual([]);
    expect(searchBook("no-such-function")).toEqual([]);
  });
});
