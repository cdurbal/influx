"use client";

import { useEffect, useRef } from "react";
import {
  InlineEdit,
  type InlineEditResult,
} from "@/components/member/ui/InlineEdit";

/** How far the cell takes the editor: it stops where the state is drawn. */
export type InlineEditStep = "reading" | "editing" | "sending" | "refused";

const NEVER: Promise<InlineEditResult> = new Promise(() => undefined);

type InlineEditCellProps = {
  step: InlineEditStep;
  /** The value as saved; the editor opens on it. */
  value: string;
  /** What the editor sends in place of it (an empty string draws the empty value). */
  draft?: string;
  /** The words of the refusal read from the save (« refused »). */
  refusal?: string;
  /** What is wrong with an empty value, in words (the component sends nothing while it answers). */
  emptyMessage?: string;
};

/**
 * One state of the edit in place (C55) on the board, drawn by the component itself: the cell opens the editor and sends
 * it the way a member's hand would, on its own, once, then stands still. The component takes no state from outside, so
 * nothing of it is imitated. The page keeps its place and its focus: the board is read, not played.
 */
export function InlineEditCell({
  step,
  value,
  draft,
  refusal,
  emptyMessage,
}: InlineEditCellProps) {
  const root = useRef<HTMLDivElement | null>(null);
  const driven = useRef(false);

  useEffect(() => {
    const cell = root.current;
    if (cell === null || driven.current || step === "reading") {
      return;
    }
    driven.current = true;
    const { scrollX, scrollY } = window;
    // the editor takes the focus and the page follows it: both are given back once the state is drawn
    const settle = () => {
      if (cell.contains(document.activeElement)) {
        (document.activeElement as HTMLElement).blur();
      }
      window.scrollTo(scrollX, scrollY);
    };
    // the gestures wait for the component to answer each one (the page may still be hydrating): one frame at a time
    let frames = 0;
    const next = () => {
      const open = cell.querySelector<HTMLButtonElement>(
        "[data-inline-edit-open]",
      );
      const form = cell.querySelector<HTMLFormElement>(
        "[data-inline-edit-form]",
      );
      if (open !== null) {
        open.click();
      } else if (form !== null && step === "editing") {
        settle();
        return;
      } else if (form !== null) {
        const field = form.querySelector<HTMLInputElement>("input");
        if (field !== null && draft !== undefined) {
          // the draft is typed the way React hears it, through the native setter
          Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            "value",
          )?.set?.call(field, draft);
          field.dispatchEvent(new Event("input", { bubbles: true }));
        }
        // the input is read by React before the submit that follows
        requestAnimationFrame(() => {
          form.requestSubmit();
          requestAnimationFrame(settle);
        });
        return;
      }
      frames += 1;
      if (frames < 120) {
        requestAnimationFrame(next);
      }
    };
    requestAnimationFrame(next);
  }, [step, draft]);

  return (
    <div ref={root} className="w-full">
      <InlineEdit
        field={{ kind: "text", maxLength: 80 }}
        value={value}
        label="Nom de la sélection"
        editLabel="Renommer la sélection"
        saveLabel="Enregistrer"
        cancelLabel="Annuler"
        reading={(pencil) => (
          <>
            <span>{value === "" ? "Ma sélection" : value}</span>
            {pencil}
          </>
        )}
        validate={(next) =>
          next.trim() === "" ? (emptyMessage ?? null) : null
        }
        onSave={() =>
          step === "sending"
            ? NEVER
            : Promise.resolve({ ok: false, error: refusal ?? null })
        }
      />
    </div>
  );
}
