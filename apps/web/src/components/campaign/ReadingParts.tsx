"use client";

// The parts of a reading of a campaign shared by the brand's record (E18.1) and the creator's (E08.2, the brand's preview
// with it): the brief cut at five lines with « Lire la suite » (C40, RUB U-11), and the bullets of what is expected. They
// write what they are given; nothing is decided here.
import { useTranslations } from "next-intl";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/member/ui/Button";
import { cn } from "@/components/ui/class-names";
import {
  RECORD_BULLETS_CLASSES,
  RECORD_LABEL_CLASSES,
} from "./campaign-classes";

/** A label over a list of lines as bullets; nothing when there is none (E18.1-CA09). */
export function Bullets({
  label,
  items,
}: {
  label: string;
  items: readonly string[];
}) {
  if (items.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2">
      <p className={RECORD_LABEL_CLASSES}>{label}</p>
      <ul className={RECORD_BULLETS_CLASSES}>
        {items.map((item, index) => (
          <li key={`${index}:${item}`} className="wrap-anywhere">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The brief, whole in the first paint; measured once laid out, it is cut at five lines and offers « Lire la suite »
 * only when it overflows them, measured again when the window changes (E18.1-S15, CA08, E08.2-S07, RUB U-11). Not
 * `foldable` (the brand's preview, where nothing is a command, S-6): whole, with no button.
 */
export function BriefText({
  text,
  foldable = true,
}: {
  text: string;
  foldable?: boolean;
}) {
  const t = useTranslations("campaign");
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const id = useId();
  useLayoutEffect(() => {
    const element = paragraph.current;
    if (element === null || open || !foldable) {
      return;
    }
    const measure = () =>
      setOverflows(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, text, foldable]);
  return (
    <>
      <p
        ref={paragraph}
        id={id}
        className={cn(
          "wrap-anywhere whitespace-pre-line text-md",
          foldable && !open && "line-clamp-5",
        )}
        data-record-brief=""
      >
        {text}
      </p>
      {foldable && (overflows || open) ? (
        <Button
          variant="text"
          aria-expanded={open}
          aria-controls={id}
          className="self-start"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? t("record.brief.less") : t("record.brief.more")}
        </Button>
      ) : null}
    </>
  );
}
