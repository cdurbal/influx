"use client";

// The bell of the header (docs/mvp/17 §2.2, §6.5; jalons/l4k/vues-telephone.md §4): a button of 44 px between the role
// pill and the language, whose menu lists the same lines as the homes' « À traiter » and nothing else: never a centre
// of notifications, no history, no preference. The count is the API's total, exact up to 9 then « 9+ », absent at zero
// and when it could not be read, and carries no `aria-live` (it is read at the navigation and at the return of the
// focus, not announced). The accessible name says the count in words; the digits are drawn, never the only carrier.
// The menu opens with `aria-expanded`, closes on Escape (the focus returns to the button), on a tap elsewhere, on the
// focus leaving it and on a line taken.
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { BellIcon, ChevronRightIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { memberPageHref } from "@/lib/member-paths";
import {
  attentionLinesOfState,
  bellCountOf,
  type AttentionState,
} from "./attention-view";
import {
  ATTENTION_GO_CLASSES,
  ATTENTION_GO_ICON_CLASSES,
  BELL_BUTTON_CLASSES,
  BELL_COUNT_CLASSES,
  BELL_WRAPPER_CLASSES,
  BELL_ICON_CLASSES,
  BELL_MENU_CLASSES,
  BELL_MENU_LINK_CLASSES,
  BELL_MENU_LIST_CLASSES,
  BELL_MENU_NOTE_CLASSES,
  BELL_MENU_TITLE_CLASSES,
} from "./attention-classes";
import { CounterBadge } from "./ui/CounterBadge";

export function AttentionBell({
  state,
  onRetry,
}: {
  state: AttentionState;
  onRetry: () => void;
}) {
  const t = useTranslations("member.attention");
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const count = bellCountOf(state);
  const name =
    state.kind === "ready" ? t("bell.label", { count }) : t("bell.unread");

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointer = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        wrapper.current?.contains(event.target) !== true
      ) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span
      ref={wrapper}
      className={BELL_WRAPPER_CLASSES}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && wrapper.current?.contains(next) !== true) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={name}
        className={BELL_BUTTON_CLASSES}
        onClick={() => {
          setOpen((was) => !was);
        }}
      >
        <BellIcon aria-hidden="true" className={BELL_ICON_CLASSES} />
        {count > 0 ? (
          <span aria-hidden="true" className={BELL_COUNT_CLASSES}>
            <CounterBadge count={count} label={name} />
          </span>
        ) : null}
      </button>
      {open ? (
        <div id={menuId} className={BELL_MENU_CLASSES}>
          <BellMenuBody
            state={state}
            onRetry={onRetry}
            onTake={() => setOpen(false)}
          />
        </div>
      ) : null}
    </span>
  );
}

/**
 * What the menu says: its title, then the lines of the source (the same sentences as the homes'), or « nothing awaits
 * your reply », or the failure and « Réessayer ». Exported so that the words are checked without a browser.
 */
export function BellMenuBody({
  state,
  onRetry,
  onTake,
}: {
  state: AttentionState;
  onRetry: () => void;
  onTake: () => void;
}) {
  const t = useTranslations("member.attention");
  const locale = useLocale();
  const lines = attentionLinesOfState(state, "bell");
  return (
    <>
      <p className={BELL_MENU_TITLE_CLASSES}>{t("title")}</p>
      {state.kind === "unavailable" ? (
        <>
          <p className={BELL_MENU_NOTE_CLASSES}>{t("unavailable")}</p>
          <button
            type="button"
            className={BELL_MENU_LINK_CLASSES}
            onClick={onRetry}
          >
            {t("retry")}
          </button>
        </>
      ) : state.kind === "loading" ? (
        <p className={BELL_MENU_NOTE_CLASSES}>{t("loading")}</p>
      ) : lines.length === 0 ? (
        <p className={BELL_MENU_NOTE_CLASSES}>{t("empty")}</p>
      ) : (
        <ul className={BELL_MENU_LIST_CLASSES}>
          {lines.map((line) => (
            <li key={line.kind}>
              <Link
                href={memberPageHref(line.page, locale)}
                className={BELL_MENU_LINK_CLASSES}
                onClick={onTake}
              >
                <span>
                  {t(`kind.${line.kind}.text`, { count: line.count })}
                </span>
                <span className={ATTENTION_GO_CLASSES}>
                  {t(`kind.${line.kind}.action`)}
                  <ChevronRightIcon
                    aria-hidden="true"
                    className={ATTENTION_GO_ICON_CLASSES}
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
