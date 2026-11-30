import type { ReactNode } from "react";
import { SECTION_CLASSES } from "@/components/bo-classes";
import { OVERLINE, SECTION_TITLE } from "@/components/ui/heading-classes";
import { PAGE_TITLE_CLASSES } from "@/components/ui/page-header-classes";

/**
 * The families of the backoffice board, one page each at `state-board/<family>`: a family is the
 * components of one line of RUC (archives/jalons/ruc/modele-archi.md §8). French only, written here: it is a
 * workshop tool, with synthetic data.
 */
export const BOARD_FAMILIES = {
  primitives: "Primitives partagées",
  forms: "Formulaires, choix et dialogue",
  table: "Tableau, filtres et pied",
  decision: "Cadre de décision",
  record: "Fiche, historique et vue identifiée",
  identified: "Cartes et filtres de la vue identifiée",
} as const;

export type BoardFamily = keyof typeof BOARD_FAMILIES;

const BOARD_TITLE = "Planche des états du backoffice";

/** The page title of the board, or of one family of it. */
export function boardTitle(family?: BoardFamily): string {
  return family === undefined
    ? BOARD_TITLE
    : `${BOARD_TITLE} : ${BOARD_FAMILIES[family]}`;
}

/** The head of a page of the board: its only `h1` outside the page-header cells. */
export function BoardHeader({
  title,
  intro,
}: {
  title: string;
  intro: string;
}) {
  return (
    <header className="flex flex-col gap-3">
      <h1 className={PAGE_TITLE_CLASSES}>{title}</h1>
      <p className="text-sm text-text-secondary">{intro}</p>
    </header>
  );
}

/** One component of the board (`data-board-component`): its title, then one cell per state. */
export function BoardSection({
  component,
  title,
  children,
}: {
  component: string;
  title: string;
  children: ReactNode;
}) {
  const headingId = `board-${component}`;
  return (
    <section
      data-board-component={component}
      aria-labelledby={headingId}
      className="flex flex-col gap-4"
    >
      <h2 id={headingId} className={SECTION_TITLE}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** One state of a component (`data-board-state`), on the surface of a block, its name above it. */
export function BoardState({
  state,
  label,
  children,
}: {
  state: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div data-board-state={state} className={SECTION_CLASSES}>
      <p className={OVERLINE}>{label}</p>
      <div className="flex flex-wrap items-start gap-3">{children}</div>
    </div>
  );
}
