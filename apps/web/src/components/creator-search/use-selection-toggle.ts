"use client";

// The one gesture of the add buttons of a profile (E02b.1-S05, S38, S42, CA05; docs/mvp/10 RG51, RG55; D45;
// jalons/ruh line 05, A §1, §9): the three buttons show one state, which changes only once the API has answered; a
// click while one is in flight calls nothing. The region says what happened, with the name of the list and its count
// (S44); a refusal is said by the region and under the control that was pressed (B §1, `data-selection-failure`).
// Nothing a gesture does reaches the creator (RG51). Nothing is decided here: the base says what a list may hold.
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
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
  const waiting =
    selection.state.phase !== "ready" ||
    (selection.activeId !== null && selection.aliases === null);

  async function press(from: SelectionControl) {
    if (inFlight.current || waiting) {
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setRefusal(null);
    const name = selection.active?.name ?? t("shortlist.defaultName");
    const outcome = held
      ? await selection.drop(alias)
      : await selection.add(alias, t("shortlist.defaultName"));
    inFlight.current = false;
    setBusy(false);
    if (outcome.kind === "refused") {
      setRefusal({ failure: outcome.failure, from });
      announce(t(`shortlist.refusal.${outcome.failure}`));
      return;
    }
    announce(
      t(held ? "announce.removed" : "announce.added", {
        alias,
        name,
        count: outcome.count ?? 0,
      }),
    );
  }

  return { held, busy, waiting, refusal, press };
}
