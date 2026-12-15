"use client";

// The shortcuts of the shell (docs/mvp/17b §1.7, §4.11; D109; jalons/ruj/modele-archi.md §2): `g` then the
// letter of an entry, never read from a field nor behind a dialog, and the one list, opened by `?` or by
// the button of the rail's foot. A screen that has keys of its own declares them (useScreenKeys), and the
// list then holds those; the screens that still draw a list of their own keep `?` until their migration.
// No global search yet, hence no ⌘K (17b §1.5, D74).
import { createContext, useContext, useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import { goStep, type GoTarget } from "./bo-nav";
import {
  SHORTCUT_CLOSE_CLASSES,
  SHORTCUT_KEY_CLASSES,
  SHORTCUT_KEYS_CLASSES,
  SHORTCUT_ROWS_CLASSES,
} from "./shell-classes";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { CloseIcon } from "./ui/icons";

const FIELD_TAGS: readonly string[] = ["INPUT", "TEXTAREA", "SELECT"];

/** The toggle of a screen's own list (QueueTemplate and the decision frames): that screen owns `?`. */
const OWN_LIST_TOGGLE = "[aria-controls$='-shortcuts']";

/** Whether a key belongs to what has the focus, or to a dialog that is open. */
function isBusy(target: EventTarget | null): boolean {
  return (
    (target instanceof HTMLElement &&
      (FIELD_TAGS.includes(target.tagName) || target.isContentEditable)) ||
    document.querySelector("dialog[open]") !== null
  );
}

/** Listens for `g` then a letter, handing the address of that entry to `go`, and for `?`. */
export function useShellShortcuts(
  targets: readonly GoTarget[],
  go: (href: string) => void,
  help: () => void,
): void {
  const latest = useRef({ targets, go, help });
  useEffect(() => {
    latest.current = { targets, go, help };
  });
  useEffect(() => {
    let armedAt: number | null = null;
    function onKey(event: KeyboardEvent) {
      const busy = isBusy(event.target);
      const step = goStep(
        armedAt,
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          busy,
        },
        event.timeStamp,
      );
      armedAt = step.armedAt;
      if (step.letter !== null) {
        event.preventDefault();
        // A letter without an entry the role sees does nothing.
        const target = latest.current.targets.find(
          (candidate) => candidate.letter === step.letter,
        );
        if (target !== undefined) {
          latest.current.go(target.href);
        }
        return;
      }
      if (
        event.key === "?" &&
        !busy &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        document.querySelector(OWN_LIST_TOGGLE) === null
      ) {
        event.preventDefault();
        latest.current.help();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** The keys a screen declares, in place of those of the shell in the list. */
export type ScreenKeys = {
  /** « Raccourcis » when the screen gives none. */
  title?: string;
  /** One key, or several that do the same thing (« j » « k »), then what they do. */
  rows: ReadonlyArray<
    readonly [key: string | readonly string[], meaning: string]
  >;
};

export const ScreenKeysContext = createContext<
  (keys: ScreenKeys | null) => void
>(() => undefined);

/** Declares the keys of a screen to the list of the shell, while the screen is mounted. */
export function useScreenKeys(keys: ScreenKeys): void {
  const declare = useContext(ScreenKeysContext);
  // Compared by value: a screen writes a new object at each render.
  const written = JSON.stringify(keys);
  useEffect(() => {
    declare(JSON.parse(written) as ScreenKeys);
    return () => declare(null);
  }, [declare, written]);
}

/** The list of the shortcuts (C27): « Fermer » takes the focus, which then goes back to the opener. */
export function BoShortcutsDialog({
  open,
  onClose,
  targets,
  screenKeys,
}: {
  open: boolean;
  onClose: () => void;
  targets: readonly GoTarget[];
  screenKeys: ScreenKeys | null;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const t = messages.shell.help;
  const rows: ReadonlyArray<readonly [readonly string[], string]> =
    screenKeys === null
      ? [
          ...targets.map(
            (target) =>
              [["g", target.letter], messages.nav[target.key]] as const,
          ),
          [["j", "k"], t.rows],
          [[t.openKey], t.open],
          [[t.helpKey], t.help],
        ]
      : screenKeys.rows.map(
          ([key, meaning]) =>
            [typeof key === "string" ? [key] : key, meaning] as const,
        );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={screenKeys?.title ?? t.title}
      initialFocus={closeRef}
      actions={
        <Button ref={closeRef} variant="secondary" onClick={onClose}>
          {t.close}
        </Button>
      }
    >
      <Button
        variant="text"
        aria-label={t.close}
        className={SHORTCUT_CLOSE_CLASSES}
        onClick={onClose}
        icon={<CloseIcon className="size-(--size-icon-md)" />}
      />
      <dl className={SHORTCUT_ROWS_CLASSES}>
        {rows.map(([keys, meaning]) => (
          <div key={meaning} className="contents">
            <dt className={SHORTCUT_KEYS_CLASSES}>
              {keys.map((key) => (
                <kbd key={key} className={SHORTCUT_KEY_CLASSES}>
                  {key}
                </kbd>
              ))}
            </dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
