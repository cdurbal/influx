"use client";

// The shortcuts of the shell (docs/mvp/17b §1.7, §4.11; archives/jalons/ruc/modele-archi.md §7): `g` then the
// number of an entry in 17b §1.2, never read from a field nor behind a dialog, and the list the
// button of the rail's foot opens. `?` stays with the screens that have a list of their own (queues,
// decisions); no global search yet, hence no ⌘K (17b §1.5, D74).
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import { goStep, type GoTarget } from "./bo-nav";
import { SHORTCUT_KEY_CLASSES, SHORTCUT_ROWS_CLASSES } from "./shell-classes";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";

const FIELD_TAGS: readonly string[] = ["INPUT", "TEXTAREA", "SELECT"];

/** Whether a key belongs to what has the focus, or to a dialog that is open. */
function isBusy(target: EventTarget | null): boolean {
  return (
    (target instanceof HTMLElement &&
      (FIELD_TAGS.includes(target.tagName) || target.isContentEditable)) ||
    document.querySelector("dialog[open]") !== null
  );
}

/** Listens for `g` then a number and hands the address of that entry to `go`. */
export function useGoShortcuts(
  targets: readonly GoTarget[],
  go: (href: string) => void,
): void {
  const latest = useRef({ targets, go });
  useEffect(() => {
    latest.current = { targets, go };
  });
  useEffect(() => {
    let armedAt: number | null = null;
    function onKey(event: KeyboardEvent) {
      const step = goStep(
        armedAt,
        {
          key: event.key,
          code: event.code,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          busy: isBusy(event.target),
        },
        event.timeStamp,
      );
      armedAt = step.armedAt;
      if (step.number === null) {
        return;
      }
      event.preventDefault();
      // A number without an entry the role sees does nothing.
      const target = latest.current.targets.find(
        (candidate) => candidate.number === step.number,
      );
      if (target !== undefined) {
        latest.current.go(target.href);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** The list of the shortcuts (C27): « Fermer » takes the focus, which then goes back to the opener. */
export function BoShortcutsDialog({
  open,
  onClose,
  targets,
}: {
  open: boolean;
  onClose: () => void;
  targets: readonly GoTarget[];
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const t = messages.shell.help;
  const rows: ReadonlyArray<readonly [string, string]> = [
    ...targets.map(
      (target) => [t.goKeys(target.number), messages.nav[target.key]] as const,
    ),
    [t.rowKeys, t.rows],
    [t.openKeys, t.open],
    [t.screenKeys, t.screen],
  ];
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t.title}
      initialFocus={closeRef}
      actions={
        <Button ref={closeRef} variant="secondary" onClick={onClose}>
          {t.close}
        </Button>
      }
    >
      <dl className={SHORTCUT_ROWS_CLASSES}>
        {rows.map(([keys, meaning]) => (
          <div key={keys} className="contents">
            <dt className={SHORTCUT_KEY_CLASSES}>
              <kbd>{keys}</kbd>
            </dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
