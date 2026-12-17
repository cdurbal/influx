import type { ReactNode } from "react";
import {
  RECORD_ACTIONS_CLASSES,
  RECORD_ALIAS_CLASSES,
  RECORD_GRID_CLASSES,
  RECORD_HEAD_CLASSES,
  RECORD_IDENTITY_CLASSES,
  RECORD_LAYOUT_CLASSES,
  RECORD_LOGGED_CLASSES,
  RECORD_LOGGED_IDENTIFIED_CLASSES,
  RECORD_MAIN_CLASSES,
  RECORD_META_CLASSES,
  RECORD_SIDE_CLASSES,
  RECORD_TITLE_CLASSES,
  RECORD_WHO_CLASSES,
  RECORD_WORDS_CLASSES,
} from "./record-layout-classes";

export type RecordHeader = {
  /** The plate of 56 px (`LogoPlate size="56"`), when the record has one. */
  logo?: ReactNode;
  /** The `h1`, already translated: the name, with its role, its state or the mark of a logged read. */
  title: ReactNode;
  /** A line between the name and its facts: the public alias of a creator and its topic (E06.2-S03). */
  alias?: ReactNode;
  /** The line of facts under it: country, language, dates, the person in charge. */
  meta?: ReactNode;
  /** The actions of the record, at the right of the head. */
  actions?: ReactNode;
  /** « Consultation enregistrée à votre nom, à 09 h 52. » (17b §4.8): what the opening logged. */
  logged?: ReactNode;
  /** `identified`: the logged line of a record that shows a legal name and exact figures (C62, E06.2-S05). */
  loggedTone?: "plain" | "identified";
};

export type RecordLayoutProps = {
  header: RecordHeader;
  /** The sections of the record, in their order. */
  main: ReactNode;
  /** The properties: how to reach the account, its synchronisation, the rare gestures. */
  side: ReactNode;
  /** The name of the landmark of the properties, already translated: « Propriétés du compte ». */
  sideLabel: string;
};

/**
 * The layout of a record (C61; 6, 17): the head, then the content and, from 1 280 px, the properties in a column of
 * 352 px that scrolls with the page; below, the properties follow the content. It reads, logs and decides nothing:
 * the opening and its journal stay the screen's, once per opening.
 */
export function RecordLayout({
  header,
  main,
  side,
  sideLabel,
}: RecordLayoutProps) {
  return (
    <div data-record-layout="" className={RECORD_LAYOUT_CLASSES}>
      <header className={RECORD_HEAD_CLASSES}>
        <div className={RECORD_IDENTITY_CLASSES}>
          <div className={RECORD_WHO_CLASSES}>
            {header.logo}
            <div className={RECORD_WORDS_CLASSES}>
              <h1 className={RECORD_TITLE_CLASSES}>{header.title}</h1>
              {header.alias === undefined ? null : (
                <p className={RECORD_ALIAS_CLASSES}>{header.alias}</p>
              )}
              {header.meta === undefined ? null : (
                <p className={RECORD_META_CLASSES}>{header.meta}</p>
              )}
            </div>
          </div>
          {header.actions === undefined ? null : (
            <div className={RECORD_ACTIONS_CLASSES}>{header.actions}</div>
          )}
        </div>
        {header.logged === undefined ? null : (
          <p
            className={
              header.loggedTone === "identified"
                ? RECORD_LOGGED_IDENTIFIED_CLASSES
                : RECORD_LOGGED_CLASSES
            }
          >
            {header.logged}
          </p>
        )}
      </header>
      <div className={RECORD_GRID_CLASSES}>
        <div className={RECORD_MAIN_CLASSES}>{main}</div>
        <aside
          aria-label={sideLabel}
          data-record-side=""
          className={RECORD_SIDE_CLASSES}
        >
          {side}
        </aside>
      </div>
    </div>
  );
}
