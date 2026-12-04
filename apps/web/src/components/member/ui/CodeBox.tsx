"use client";

import { useEffect, useState } from "react";
import { copyText } from "@/browser/copy-text";
import { cn } from "@/components/ui/class-names";
import { CopyIcon } from "@/components/ui/icons";
import { useAnnouncer } from "./Announcer";
import { Button } from "./Button";
import {
  CODE_BOX_FAILURE_CLASSES,
  CODE_BOX_ROOT_CLASSES,
  CODE_BOX_VALUE_CLASSES,
  codeBoxClasses,
  type CodeBoxVariant,
} from "./code-box-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** How long the button says that the value was copied, before it offers to copy again. */
const COPIED_LABEL_MS = 2000;

export type CodeBoxProps = {
  /** The code or the link, as it is to be copied. */
  value: string;
  /** « Copy », « Code copied » and what to do when the copy fails, already translated. */
  copyLabel: string;
  copiedLabel: string;
  failedLabel: string;
  variant: CodeBoxVariant;
  /** The value is shown this once and cannot be shown again (a link of invitation, 21). */
  once?: boolean;
  className?: string;
};

/** Speaks the result of one copy, once; the region is the page's (C29). */
function AnnounceCopy({ message }: { message: string }) {
  const announce = useAnnouncer();
  useEffect(() => {
    announce(message);
  }, [announce, message]);
  return null;
}

/**
 * A value to take away (C52): a code or a link, its copy button, and what the copy did, written and
 * announced. The value stays selectable by hand. It holds no logic of the domain and keeps the value in
 * the page alone: neither a `title`, an address nor the storage of the browser. A new value is a new box
 * (the caller keys it by the value), so that the result of a copy never outlives what was copied.
 */
export function CodeBox({
  value,
  copyLabel,
  copiedLabel,
  failedLabel,
  variant,
  once = false,
  className,
  ...rest
}: CodeBoxProps & PassThroughProps) {
  // `count` makes each copy its own announcement, the same result twice included
  const [copy, setCopy] = useState<{
    result: "copied" | "failed" | null;
    count: number;
  }>({ result: null, count: 0 });
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (!fresh) {
      return;
    }
    const timer = setTimeout(() => setFresh(false), COPIED_LABEL_MS);
    return () => clearTimeout(timer);
  }, [fresh, copy.count]);

  const take = () => {
    void copyText(value).then((done) => {
      setCopy((last) => ({
        result: done ? "copied" : "failed",
        count: last.count + 1,
      }));
      setFresh(done);
    });
  };

  return (
    <div
      {...passThroughOf(rest)}
      data-once={once ? "" : undefined}
      className={cn(CODE_BOX_ROOT_CLASSES, className)}
    >
      <div className={codeBoxClasses(variant)}>
        <code data-code-box-value="" className={CODE_BOX_VALUE_CLASSES}>
          {value}
        </code>
        <Button
          variant="secondary"
          icon={
            <CopyIcon aria-hidden="true" className="size-(--size-icon-sm)" />
          }
          onClick={take}
        >
          {fresh ? copiedLabel : copyLabel}
        </Button>
      </div>
      {copy.result === "failed" ? (
        <p className={CODE_BOX_FAILURE_CLASSES}>{failedLabel}</p>
      ) : null}
      {copy.result === null ? null : (
        <AnnounceCopy
          key={copy.count}
          message={copy.result === "copied" ? copiedLabel : failedLabel}
        />
      )}
    </div>
  );
}
