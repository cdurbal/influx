import type { ReactNode } from "react";
import { DiamondIcon } from "@/components/ui/icons";
import {
  IDENTIFIED_HAT_ICON_CLASSES,
  IDENTIFIED_MARK_CLASSES,
  identifiedViewClasses,
  type IdentifiedViewVariant,
} from "./identified-view-classes";

export type IdentifiedViewProps = {
  /** `zone`: the working area of a screen (the identified search); `block`: one block of a record or a decision. */
  variant: IdentifiedViewVariant;
  /** The name of the area, already translated: « Vue identifiée ». */
  label: string;
  /** The words of the hat after ⬥, already translated, drawn in capitals: « VUE IDENTIFIÉE ». */
  hat: string;
  /** The sentence after the hat: what is seen here that the brand never sees. */
  lead?: string;
  /** The line under it: that the searches and the reads are logged. */
  note?: string;
  children: ReactNode;
};

/**
 * The identified view (C62; 17b §4.9): what shows real names, handles or exact figures, marked by three carriers for
 * one fact, because it is the costliest one to miss when a screen is shared with a brand: a full bar of 4 px, a
 * written hat and a hue that has no other use. It reads nothing and logs nothing: the read stays the screen's, one
 * per opening. A `zone` is a named section with no ground; a `block` is a named group on the soft ground.
 */
export function IdentifiedView({
  variant,
  label,
  hat,
  lead,
  note,
  children,
}: IdentifiedViewProps) {
  const classes = identifiedViewClasses(variant);
  const parts = (
    <>
      <div aria-hidden="true" data-identified-bar="" className={classes.bar} />
      <div className={classes.body}>
        <div className={classes.head}>
          <p className={classes.hat}>
            <DiamondIcon
              aria-hidden="true"
              className={IDENTIFIED_HAT_ICON_CLASSES}
            />
            <span>{hat}</span>
            {lead === undefined ? null : (
              <span className={classes.lead}>{lead}</span>
            )}
          </p>
          {note === undefined ? null : <p className={classes.note}>{note}</p>}
        </div>
        {children}
      </div>
    </>
  );
  return variant === "zone" ? (
    <section
      aria-label={label}
      data-identified-frame={variant}
      className={classes.root}
    >
      {parts}
    </section>
  ) : (
    <div
      role="group"
      aria-label={label}
      data-identified-frame={variant}
      className={classes.root}
    >
      {parts}
    </div>
  );
}

/** The glyph of a logged read (17b §4.8), a sign and no word: the hidden text says it. */
const MARK_GLYPH = " ▮";

export type IdentifiedMarkProps = {
  /** What the mark says to assistive technology, already translated and parenthesized: « (lecture enregistrée) ». */
  label: string;
};

/**
 * The mark of a link that opens a logged read (C62 `mark`; 17b §4.8): ▮ after its words, hidden from assistive
 * technology and said by a hidden text, never by a tooltip alone. It follows the size of the text it ends.
 */
export function IdentifiedMark({ label }: IdentifiedMarkProps) {
  return (
    <>
      <span aria-hidden="true" className={IDENTIFIED_MARK_CLASSES}>
        {MARK_GLYPH}
      </span>
      <span className="sr-only"> {label}</span>
    </>
  );
}
