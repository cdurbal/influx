import type { ReactNode } from "react";
import { FlagIcon } from "@/components/ui/icons";
import {
  DECISION_ACTIONS_CLASSES,
  DECISION_DOSSIER_CLASSES,
  DECISION_FACTS_CLASSES,
  DECISION_FLAG_CLASSES,
  DECISION_GRID_CLASSES,
  DECISION_HEAD_CLASSES,
  DECISION_LAYOUT_CLASSES,
  DECISION_LOGGED_CLASSES,
  DECISION_OVERDUE_CLASSES,
  DECISION_PANEL_CLASSES,
  DECISION_SKIP_CLASSES,
  DECISION_TITLE_CLASSES,
} from "./decision-layout-classes";

/** The id of the column: the target of « Aller à la décision », which receives the focus (17b §2.5). */
export const DECISION_PANEL_ID = "decision-panel";

/** The deadline of an open entry, already worded by the screen: the time left or past, and the instant. */
export type DecisionDue = { text: string; at: string; overdue: boolean };

export type DecisionLayoutProps = {
  /** The confirmation of the chain (17b §2.6): first, above the new entry. */
  chain?: ReactNode;
  /** The title of the entry, already translated. */
  title: string;
  /** The mark of the logged opening (▮), drawn and hidden from assistive technology… */
  mark: string;
  /** …and said instead, already translated and parenthesized: « (consultation enregistrée) ». */
  markLabel: string;
  /** The line of facts: what the entry is and since when. */
  subtitle: string;
  /** The deadline, when the entry is still open. */
  due?: DecisionDue | null;
  /** What separates the facts of the line: « · ». */
  separator: string;
  /** « Consultation enregistrée : ⟨nom⟩, ⟨instant⟩. » (17b §2.5, point 5). */
  logged: string;
  /** The row of actions of the head: back to the list, give the hand back, lift the claim (17b §2.5). */
  actions: ReactNode;
  /** The column: a `DecisionPanel`. */
  panel: ReactNode;
  /** The blocks of the screen, in their order, with no frame. */
  dossier: ReactNode;
  /**
   * « Aller à la décision », given if and only if the column carries the two issues (archives/jalons/ruc/modele-ux.md
   * §5.3): the link then exists below 1 024 px and the column follows the dossier. Without it the column
   * precedes the dossier, so that a claim held by a colleague is read first.
   */
  skipLabel?: string;
  /** The id of the column, unique on the page: `decision-panel` unless a page draws several frames. */
  panelId?: string;
};

/**
 * The single decision frame (C59) of every queue: three zones. The head at full width; the column of 352 px,
 * beside the dossier and in view from 1 024 px; the dossier. It draws and decides nothing: the claim, the
 * deadline, the journal and the two decisions are the screen's (17b §2.4 to §2.6).
 */
export function DecisionLayout({
  chain,
  title,
  mark,
  markLabel,
  subtitle,
  due = null,
  separator,
  logged,
  actions,
  panel,
  dossier,
  skipLabel,
  panelId = DECISION_PANEL_ID,
}: DecisionLayoutProps) {
  const issuesInPanel = skipLabel !== undefined;
  const column = (
    <div
      id={panelId}
      data-decision-panel=""
      tabIndex={issuesInPanel ? -1 : undefined}
      className={DECISION_PANEL_CLASSES}
    >
      {panel}
    </div>
  );
  return (
    <div data-decision-layout="" className={DECISION_LAYOUT_CLASSES}>
      <div data-decision-head="" className={DECISION_HEAD_CLASSES}>
        {chain}
        <h1 className={DECISION_TITLE_CLASSES}>
          {title}
          <span aria-hidden="true"> {mark}</span>
          <span className="sr-only"> {markLabel}</span>
        </h1>
        <p className={DECISION_FACTS_CLASSES}>
          {subtitle}
          {due === null ? null : (
            <span className="tabular-nums">
              {separator}
              {due.overdue ? (
                <span className={DECISION_OVERDUE_CLASSES}>
                  <FlagIcon
                    aria-hidden="true"
                    className={DECISION_FLAG_CLASSES}
                  />
                  {due.text}
                </span>
              ) : (
                <span>{due.text}</span>
              )}
              {separator}
              {due.at}
            </span>
          )}
        </p>
        {issuesInPanel ? (
          <a href={`#${panelId}`} className={DECISION_SKIP_CLASSES}>
            {skipLabel}
          </a>
        ) : null}
        <p className={DECISION_LOGGED_CLASSES}>{logged}</p>
        <div className={DECISION_ACTIONS_CLASSES}>{actions}</div>
      </div>
      <div className={DECISION_GRID_CLASSES}>
        {issuesInPanel ? null : column}
        <div data-decision-dossier="" className={DECISION_DOSSIER_CLASSES}>
          {dossier}
        </div>
        {issuesInPanel ? column : null}
      </div>
    </div>
  );
}

export type DecisionPanelProps = {
  /** The banners of the claim, of lateness, of a lifting, of the expiry and its « Prolonger », a notice. */
  state?: ReactNode;
  /** The confirmations of giving the hand back and of lifting a claim: in the column, never a modal. */
  exit?: ReactNode;
  /** The issues (Valider, Refuser avec motif), once the screen is migrated (RUJ): empty in RUC. */
  actions?: ReactNode;
  /** The typed reason of a refusal, once the screen is migrated: empty in RUC. */
  reasons?: ReactNode;
  /** The internal comment, once the screen is migrated: empty in RUC. */
  comment?: ReactNode;
  /** The recap before a decision, once the screen is migrated: empty in RUC. */
  confirm?: ReactNode;
  /** « Vous pouvez lire, vous ne pouvez pas décider. »: a colleague holds the entry. */
  readOnly?: ReactNode;
  /** The error of an action that names no field. */
  problem?: ReactNode;
  /** The reminder of the keys: always there, so the column is never empty. */
  shortcuts: ReactNode;
};

/** The parts of the column (C59), in a fixed order; a part not given draws nothing. */
export function DecisionPanel({
  state,
  exit,
  actions,
  reasons,
  comment,
  confirm,
  readOnly,
  problem,
  shortcuts,
}: DecisionPanelProps) {
  return (
    <>
      {state}
      {exit}
      {actions}
      {reasons}
      {comment}
      {confirm}
      {readOnly}
      {problem}
      {shortcuts}
    </>
  );
}
