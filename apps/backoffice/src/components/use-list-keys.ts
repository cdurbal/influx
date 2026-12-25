"use client";

// The keyboard of a list of the backoffice (17b §2.2; E16.1-S22, E16.2): ‹j› and ‹k› move the focus from link to link
// of the table, never taken from a field nor from behind a dialog; ‹Entrée› is the link's own and ‹?› the shell's,
// which holds the lines this hook declares to it.
import { useEffect, useRef, type RefObject } from "react";
import { messages } from "@/messages/fr";
import { useScreenKeys } from "./BoShortcuts";
import { shortcutOf, steppedIndex } from "./queue-view-model";

const t = messages.queueList;

/** The keys of every list, as the shell's dialog writes them (E16.1-S22). */
const LIST_KEYS = {
  rows: [
    [["j", "k"], t.keyRows.move],
    [["Entrée"], t.keyRows.open],
    [["?"], t.keyRows.help],
  ],
} as const;

/**
 * What a list that is not a table says of its keys and where its entries are: the cards of the identified search
 * (E13-Q10) move « de carte en carte » between the links of their names.
 */
export type ListKeysOptions = {
  /** The links the keys move between; `a[data-entry-link]` by default. */
  selector?: string;
  /** What ‹j› and ‹k›, then ‹Entrée›, do there, as the shell's dialog writes it. */
  move?: string;
  open?: string;
  /**
   * The closest ancestor that holds an entry and its other controls (`li[data-creator-row]`): when the focus is on one
   * of those controls, ‹j› and ‹k› start from that entry's link; without it, only a focused link is a starting point.
   */
  holder?: string;
  /**
   * ‹Espace› on the link of an entry does this to it (ticks its box); the list's own keys are unchanged without it.
   * `toggleHelp` is the line the shell's dialog writes for it.
   */
  toggle?: (link: HTMLAnchorElement) => void;
  toggleHelp?: string;
};

/** `container` holds the table: its links `a[data-entry-link]` are the rows the keys move between. */
export function useListKeys(
  container: RefObject<HTMLElement | null>,
  options: ListKeysOptions = {},
): void {
  const {
    selector = "a[data-entry-link]",
    move,
    open,
    holder,
    toggle,
    toggleHelp,
  } = options;
  const toggleRef = useRef(toggle);
  useEffect(() => {
    toggleRef.current = toggle;
  });
  const hasToggle = toggle !== undefined;
  useScreenKeys(
    move === undefined && open === undefined
      ? LIST_KEYS
      : {
          rows: [
            [["j", "k"], move ?? t.keyRows.move],
            [["Entrée"], open ?? t.keyRows.open],
            ...(toggleHelp === undefined
              ? []
              : [[["Espace"], toggleHelp] as const]),
            [["?"], t.keyRows.help],
          ],
        },
  );
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const shortcut = shortcutOf({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        target:
          target === null
            ? null
            : {
                tagName: target.tagName,
                isContentEditable: target.isContentEditable,
              },
      });
      if (
        event.key === " " &&
        toggleRef.current !== undefined &&
        target instanceof HTMLAnchorElement &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        document.querySelector("dialog[open]") === null &&
        container.current?.contains(target) === true &&
        target.matches(selector)
      ) {
        event.preventDefault();
        toggleRef.current(target);
        return;
      }
      if (
        shortcut === null ||
        document.querySelector("dialog[open]") !== null
      ) {
        return;
      }
      event.preventDefault();
      const anchors = [
        ...(container.current?.querySelectorAll<HTMLAnchorElement>(selector) ??
          []),
      ];
      let at = anchors.findIndex((anchor) => anchor === document.activeElement);
      if (at < 0 && holder !== undefined) {
        const held = document.activeElement?.closest(holder) ?? null;
        at =
          held === null
            ? -1
            : anchors.findIndex((anchor) => held.contains(anchor));
      }
      anchors[steppedIndex(shortcut, at, anchors.length)]?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [container, selector, holder, hasToggle]);
}
