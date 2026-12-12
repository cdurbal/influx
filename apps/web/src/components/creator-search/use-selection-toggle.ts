"use client";

// The one gesture of the add buttons of a profile (E02b.1-S05, S38, S42, CA05; docs/mvp/10 RG51, RG55; D45;
// jalons/ruh line 05, A §1, §9): the three buttons show one state, which changes only once the API has answered; a
// click while one is in flight calls nothing. The region says what happened, with the name of the list and its count
// (S44); a refusal is said by the region and under the control that was pressed (B §1, `data-selection-failure`).
// Nothing a gesture does reaches the creator (RG51). Nothing is decided here: the base says what a list may hold.
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { answerOf, callOf, isWaiting, mayPress } from "./selection-gesture";
import type { SelectionFailure } from "./shortlists-view";
import type { Selection } from "./use-shortlists";

/** Which of the three buttons was pressed: the refusal is said under it (B §1). */
export type SelectionControl = "title" | "box" | "bar";

export type SelectionToggle = {
  /** The creator is in the active list. */
  held: boolean;
  /** A gesture is in flight. */
  busy: boolean;
  /** The lists or the creators of the active list are not read yet: a gesture would be blind. */
  waiting: boolean;
  /** The last refusal and the button it answered; null once a gesture went through. */
  refusal: { failure: SelectionFailure; from: SelectionControl } | null;
  press: (from: SelectionControl) => Promise<void>;
};

export function useSelectionToggle(
  selection: Selection,
  alias: string,
): SelectionToggle {
  const t = useTranslations("creatorSearch");
  const announce = useAnnouncer();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<SelectionToggle["refusal"]>(null);
  const held = selection.aliases?.includes(alias) ?? false;
  const waiting = isWaiting({
    phase: selection.state.phase,
    activeId: selection.activeId,
    aliases: selection.aliases,
  });

  async function press(from: SelectionControl) {
    if (!mayPress(inFlight.current, waiting)) {
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setRefusal(null);
    const name = selection.active?.name ?? t("shortlist.defaultName");
    const outcome =
      callOf(held) === "drop"
        ? await selection.drop(alias)
        : await selection.add(alias, t("shortlist.defaultName"));
    inFlight.current = false;
    setBusy(false);
    const answer = answerOf(held, outcome, alias, name);
    if (answer.refusal !== null) {
      setRefusal({ failure: answer.refusal, from });
    }
    const said = answer.announce;
    announce("values" in said ? t(said.key, said.values) : t(said.key));
  }

  return { held, busy, waiting, refusal, press };
}
