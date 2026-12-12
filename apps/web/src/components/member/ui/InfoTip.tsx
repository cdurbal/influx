"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/components/ui/class-names";
import {
  INFO_TIP_CLASSES,
  INFO_TIP_MESSAGE_CLASSES,
  INFO_TIP_TEXT_CLASSES,
  INFO_TIP_TRIGGER_CLASSES,
} from "./info-tip-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** The gutter of a phone (17 §1.7): the tip stops there rather than leaving the screen. */
const VIEWPORT_MARGIN_PX = 16;

export type InfoTipProps = {
  /** What the detail is about, drawn as the trigger: a short badge, or an icon with its name read. */
  children: ReactNode;
  /** The detail, one sentence per line (a date, what INFLUXX found): the description of the trigger. */
  tip: readonly string[];
  className?: string;
};

/**
 * A short mark and its detail on demand (jalons/ruh R1, founder 2026-12-11: no badge of more than two words, no text
 * in brackets, the detail in a tip). The trigger is a button: the tip opens on hover, on keyboard focus and on a tap,
 * stays while the pointer is on it, and Escape or a tap elsewhere closes it (WCAG 1.4.13). Its sentences are always
 * the description of the trigger, so a screen reader reads them without opening anything: no content lives in the
 * hover alone.
 */
export function InfoTip({
  children,
  tip,
  className,
  ...rest
}: InfoTipProps & PassThroughProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const messageRef = useRef<HTMLSpanElement>(null);
  const tipId = useId();
  const [open, setOpen] = useState(false);
  const hovered = useRef(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  // Keeps the tip on the screen: a trigger at the end of a line would push it past the edge.
  useLayoutEffect(() => {
    const message = messageRef.current;
    if (!open || !message) {
      return;
    }
    message.style.left = "";
    const limit = document.documentElement.clientWidth - VIEWPORT_MARGIN_PX;
    const excess = message.getBoundingClientRect().right - limit;
    if (excess > 0) {
      message.style.left = `${-excess}px`;
    }
  }, [open]);

  const onMousePointer = (event: PointerEvent, next: boolean) => {
    // A finger "enters" just before its tap, which would then close what it has just opened.
    if (event.pointerType === "mouse") {
      hovered.current = next;
      setOpen(next);
    }
  };

  return (
    <span
      {...passThroughOf(rest)}
      ref={rootRef}
      className={cn(INFO_TIP_CLASSES, className)}
      onPointerEnter={(event) => onMousePointer(event, true)}
      onPointerLeave={(event) => onMousePointer(event, false)}
    >
      <button
        type="button"
        aria-describedby={tipId}
        className={INFO_TIP_TRIGGER_CLASSES}
        // A click under the mouse confirms what the hover has shown; a tap opens and closes.
        onClick={() => setOpen((current) => hovered.current || !current)}
        onFocus={(event) => {
          // Not on a tap or a click: their own `click` opens the tip, and would close it at once.
          if (event.target.matches(":focus-visible")) {
            setOpen(true);
          }
        }}
        onBlur={() => setOpen(false)}
      >
        {children}
      </button>
      <span
        ref={messageRef}
        id={tipId}
        role="tooltip"
        hidden={!open}
        data-info-tip=""
        className={INFO_TIP_MESSAGE_CLASSES}
      >
        <span className={INFO_TIP_TEXT_CLASSES}>
          {tip.map((sentence) => (
            <span key={sentence}>{sentence}</span>
          ))}
        </span>
      </span>
    </span>
  );
}
