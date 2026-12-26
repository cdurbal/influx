// The supervision notice as the screen shows it (docs/mvp/12 RG103, RG104, RG141, RG142; archives/jalons/l4f/modele.md §6): the
// API serves the text of the version in force as the published file holds it (a heading, then numbered lines), and the
// screen shows exactly those lines, in order, never a text of its own. Pure, outside the components (CLAUDE.md §5).

export type NoticeView = {
  /** The heading of the published file, when it has one. */
  title: string | null;
  /** The numbered points, in the order of the file, without their numbers. */
  points: readonly string[];
};

/**
 * Reads the served content: `# title` is the title, `1. text` lines are the points. Any other line (the mark of a
 * draft, blank lines) is not a point and is not shown.
 */
export function noticeViewOf(content: string): NoticeView {
  let title: string | null = null;
  const points: string[] = [];
  for (const line of content.split(/\r?\n/)) {
    const heading = /^#\s+(.+?)\s*$/.exec(line);
    if (heading !== null && title === null) {
      title = heading[1] ?? null;
      continue;
    }
    const point = /^\d+\.\s+(.+?)\s*$/.exec(line);
    if (point !== null && point[1] !== undefined) {
      points.push(point[1]);
    }
  }
  return { title, points };
}
