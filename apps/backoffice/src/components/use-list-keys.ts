"use client";

// The keyboard of a list of the backoffice (17b §2.2; E16.1-S22, E16.2): ‹j› and ‹k› move the focus from link to link
// of the table, never taken from a field nor from behind a dialog; ‹Entrée› is the link's own and ‹?› the shell's,
// which holds the lines this hook declares to it.
import { useEffect, type RefObject } from "react";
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

/** `container` holds the table: its links `a[data-entry-link]` are the rows the keys move between. */
export function useListKeys(container: RefObject<HTMLElement | null>): void {
  useScreenKeys(LIST_KEYS);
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
        shortcut === null ||
        document.querySelector("dialog[open]") !== null
      ) {
        return;
      }
      event.preventDefault();
      const anchors = [
        ...(container.current?.querySelectorAll<HTMLAnchorElement>(
          "a[data-entry-link]",
        ) ?? []),
      ];
      const at = anchors.findIndex(
        (anchor) => anchor === document.activeElement,
      );
      anchors[steppedIndex(shortcut, at, anchors.length)]?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [container]);
}
