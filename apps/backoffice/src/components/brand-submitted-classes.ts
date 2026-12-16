// Classes of the submitted version of a brand page (E05b.2; the mockup proto-marque.html, state `soumise`): what
// the page a creator reads adds around its components (apps/web, campaign-classes.ts). Plain strings where a class
// holds `[`, so that each is found in the source (CA22).

/** The head on the ambient halo of the mockup, above the ground of its card. */
export const SUBMITTED_HERO_CLASSES = "bg-halo-ambient";

/** One row of the cells served at equal widths; the date of the verified cell is read, not drawn. */
const GLANCE_VERIFIED_CLASSES = "[&_[data-key-figure=verified]>dd]:sr-only";
const GLANCE_COLUMNS: Readonly<Record<number, string>> = {
  1: "form:[&>dl]:grid-cols-1",
  2: "form:[&>dl]:grid-cols-2",
  3: "form:[&>dl]:grid-cols-3",
};

export function submittedGlanceClasses(cells: number): string {
  return [GLANCE_COLUMNS[cells] ?? "", GLANCE_VERIFIED_CLASSES]
    .join(" ")
    .trim();
}

export const SUBMITTED_PRESENTATION_CLASSES = "whitespace-pre-line text-md";
export const SUBMITTED_CLAMP_CLASSES = "line-clamp-4";
