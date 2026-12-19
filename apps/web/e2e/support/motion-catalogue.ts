// The catalogue of the motions of the Lot 3bis (docs/mvp/22-refonte-ux-ui/04-animations.md §3), line by line, and the case
// that reads each one in a browser (RUL-T7, jalon RUL line 04; AN-2: a case that reads the duration, the curve and the
// property computed). A line is proved by a case that already exists (RUB-AN2 of the member state board, RUC-AN2 of the
// backoffice's, TK1.2 of the charter), by a case of `motion-acceptance.spec.ts` for the lines that no case read, or it
// has no element in the application and says why. The unit test `tests/motion-acceptance.test.ts` reads this table
// against the titles of the specs, so that a case renamed or removed fails there and not in silence.

/** The spec files the table points at, relative to `apps/web/e2e/`. */
export type MotionSpec =
  | "state-board.spec.ts"
  | "backoffice-queue.spec.ts"
  | "charter-rendering.spec.ts"
  | "motion-acceptance.spec.ts";

export type MotionProof =
  /** A case whose title holds `title`, in `spec`. */
  | { kind: "case"; spec: MotionSpec; title: string }
  /** No element of the application carries the motion: the reason, and the decision that says so. */
  | { kind: "none"; why: string };

export type MotionLine = {
  /** The number of the line in the table of `04` §3. */
  line: number;
  /** The element (its component), short. */
  element: string;
  proofs: readonly MotionProof[];
};

const board = (title: string): MotionProof => ({
  kind: "case",
  spec: "state-board.spec.ts",
  title,
});
const own = (title: string): MotionProof => ({
  kind: "case",
  spec: "motion-acceptance.spec.ts",
  title,
});

/** The title of the case of this jalon that reads the lines 25, 26 and 27 (the member board, `wizard`). */
export const AN2_NETWORK_AND_GAUGE = "RUL-T7, AN-2 lines 25, 26 and 27";
/** The title of the case of this jalon that reads the line 18 (the backoffice board, `table`). */
export const AN2_FRESH_ROW = "RUL-T7, AN-2 line 18";

export const MOTION_CATALOGUE: readonly MotionLine[] = [
  {
    line: 1,
    element: "Primary and secondary button (C10)",
    proofs: [
      {
        kind: "case",
        spec: "charter-rendering.spec.ts",
        title: "TK1.2: the primary button grows to 1.03 on hover",
      },
      board("RUB-AN2 02:"),
    ],
  },
  {
    line: 2,
    element: "Clickable card (C04), feed card (C48)",
    proofs: [board("RUB-AN2 02:"), board("RUB-AN2 09a:")],
  },
  {
    line: 3,
    element: "Link « › » (C11), its chevron",
    proofs: [board("RUB-AN2 02:")],
  },
  { line: 4, element: "Row (C06)", proofs: [board("RUB-AN2 04 and 32:")] },
  {
    line: 5,
    element: "Table row (C58)",
    proofs: [
      {
        kind: "case",
        spec: "backoffice-queue.spec.ts",
        title: "RUC-T3, RUC-AN2:",
      },
    ],
  },
  {
    line: 6,
    element: "Filter pill (C30), segment (C22)",
    proofs: [
      board("RUB-AN2 06:"),
      board("RUB-AN2 07:"),
      {
        kind: "case",
        spec: "backoffice-queue.spec.ts",
        title: "RUC-T3, RUC-AN2:",
      },
    ],
  },
  {
    line: 7,
    element: "Dialog (C27) and filters dialog (C28), opening",
    proofs: [board("RUB-AN2 07:")],
  },
  { line: 8, element: "Dialog, closing", proofs: [board("RUB-AN2 07:")] },
  {
    line: 9,
    element: "Gallery (C34), opening",
    proofs: [board("RUB-AN2 09b:")],
  },
  {
    line: 10,
    element: "Visual of the mosaic (C34), hover",
    proofs: [board("RUB-AN2 09b:")],
  },
  {
    line: 11,
    element: "Photo track (C31), scroll",
    proofs: [board("RUB-AN2 09a:")],
  },
  { line: 12, element: "Photo arrows (C31)", proofs: [board("RUB-AN2 09a:")] },
  {
    line: 13,
    element: "Active photo dot (C31)",
    proofs: [board("RUB-AN2 09a:")],
  },
  {
    line: 14,
    element: "Heart (C31), hover and press",
    proofs: [board("RUB-AN2 09a:")],
  },
  { line: 15, element: "Heart, added", proofs: [board("RUB-AN2 09a:")] },
  {
    line: 16,
    element: "« Added » button (C10)",
    proofs: [board("RUB-AN2 02:")],
  },
  { line: 17, element: "Counter (C16)", proofs: [board("RUB-AN2 17:")] },
  {
    line: 18,
    element: "New row, next entry (C58)",
    proofs: [own(AN2_FRESH_ROW)],
  },
  {
    line: 19,
    element: "Accordion (C26), content",
    proofs: [board("RUB-AN2 06:")],
  },
  { line: 20, element: "Chevron (C26)", proofs: [board("RUB-AN2 06:")] },
  {
    line: 21,
    element: "Conditional field, preview, help (C18, C05)",
    proofs: [board("RUB-AN2 05:"), board("RUB-AN2 02:")],
  },
  {
    line: 22,
    element: "Card removed from a selection (C31)",
    proofs: [board("RUB-AN2 09a:")],
  },
  {
    line: 23,
    element: "Step of the wizard (C41)",
    proofs: [board("RUB-AN2 08:")],
  },
  {
    line: 24,
    element: "Progress segments (C41)",
    proofs: [board("RUB-AN2 08:")],
  },
  { line: 25, element: "Gauge (C43)", proofs: [own(AN2_NETWORK_AND_GAUGE)] },
  {
    line: 26,
    element: "Complete network (C44)",
    proofs: [
      own(AN2_NETWORK_AND_GAUGE),
      {
        kind: "none",
        why: "the header of an open network that flashes (`done-flash`) has no element since D100 (RUH-00): the networks are a list and a page each, only the badge pops in",
      },
    ],
  },
  { line: 27, element: "Star (C44)", proofs: [own(AN2_NETWORK_AND_GAUGE)] },
  {
    line: 28,
    element: "Open network (C44)",
    proofs: [
      {
        kind: "none",
        why: "without object at E03.3 since D100 (RUH-00), as the line itself says: no network opens in place any more",
      },
    ],
  },
  { line: 29, element: "Save status (C25)", proofs: [board("RUB-AN2 06:")] },
  { line: 30, element: "Field in error (C18)", proofs: [board("RUB-AN2 05:")] },
  {
    line: 31,
    element: "Box of the code (C49)",
    proofs: [board("RUB-AN2 08:")],
  },
  {
    line: 32,
    element: "Skeleton (C09)",
    proofs: [board("RUB-AN2 04 and 32:")],
  },
  {
    line: 33,
    element: "Context columns (C39, C59), sticky",
    proofs: [board("RUB-AN2 09b:")],
  },
];
