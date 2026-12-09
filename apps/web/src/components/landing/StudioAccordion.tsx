"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/components/ui/class-names";
import { ChevronDownIcon } from "@/components/ui/icons";

export type StudioAccordionItem = {
  id: string;
  title: string;
  content: ReactNode;
};

type StudioAccordionProps = {
  /** Prefix of the button and panel ids, unique in the page. */
  idPrefix: string;
  items: readonly StudioAccordionItem[];
  /** Items open on first render (method: first step; FAQ: none). */
  defaultOpenIds?: readonly string[];
  /** Numbered markers and an ordered list (method section). */
  numbered?: boolean;
};

/**
 * Local Studio-styled accessible accordion for the public homepage (leaving shared
 * components/ui/Accordion.tsx untouched). Preserves h3 > button semantics, aria-expanded,
 * aria-controls, hidden panels and independent toggles inside elevated Studio cards.
 */
export function StudioAccordion({
  idPrefix,
  items,
  defaultOpenIds = [],
  numbered = false,
}: StudioAccordionProps) {
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(
    () => new Set(defaultOpenIds),
  );

  function toggle(id: string) {
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const entries = items.map((item, index) => {
    const isOpen = openIds.has(item.id);
    const buttonId = `${idPrefix}-${item.id}-button`;
    const panelId = `${idPrefix}-${item.id}-panel`;
    const itemClassName = cn(
      "rounded-lg border-(length:--border-width-thin) bg-surface-card px-inset-card transition-colors duration-(--duration-base)",
      isOpen
        ? "border-border-selected shadow-md"
        : "border-border-default hover:border-border-strong",
    );

    const inner = (
      <>
        <h3 className="text-heading-3 font-semibold text-text-primary">
          <button
            type="button"
            id={buttonId}
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => toggle(item.id)}
            className="flex min-h-(--size-touch-target) w-full items-center gap-4 py-4 text-left"
          >
            {numbered ? (
              <span
                aria-hidden="true"
                className={cn(
                  "inline-flex shrink-0 text-sm font-extrabold tabular-nums tracking-overline",
                  isOpen ? "text-text-brand-strong" : "text-text-brand",
                )}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
            ) : null}
            <span className="flex-1">{item.title}</span>
            <ChevronDownIcon
              aria-hidden="true"
              className={cn(
                "size-(--size-icon-md) shrink-0 text-text-secondary motion-safe:transition-transform motion-safe:duration-(--duration-base) motion-safe:ease-standard",
                isOpen && "rotate-180 text-text-brand",
              )}
            />
          </button>
        </h3>
        <div
          id={panelId}
          hidden={!isOpen}
          className={cn(
            "max-w-(--measure-text) pb-5 leading-relaxed text-text-secondary",
            numbered && "pl-8",
          )}
        >
          {item.content}
        </div>
      </>
    );

    return numbered ? (
      <li
        key={item.id}
        data-studio-item="accordion-item"
        className={itemClassName}
      >
        {inner}
      </li>
    ) : (
      <div
        key={item.id}
        data-studio-item="accordion-item"
        className={itemClassName}
      >
        {inner}
      </div>
    );
  });

  return numbered ? (
    <ol className="flex flex-col gap-3">{entries}</ol>
  ) : (
    <div className="flex flex-col gap-3">{entries}</div>
  );
}
