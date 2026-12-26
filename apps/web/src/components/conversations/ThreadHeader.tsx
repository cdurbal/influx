"use client";

// The permanent header of a thread (docs/mvp/12 RG28; 17 §4.7; archives/jalons/l4f fix UX-fix B1). The markup and the one `h1` are
// those of PageHeader; below lg the way back and the button of the sheet share the first line, so that the five things
// RG28 asks for (reference, campaign, date and time of the reveal, both parties, the commercial) stay on a phone screen
// with the selector and the writing zone. Nothing here is decided or counted: the screen hands over what it writes.
import type { ReactNode } from "react";
import {
  THREAD_HEADER_ABOVE_CLASSES,
  THREAD_HEADER_ACTIONS_CLASSES,
  THREAD_HEADER_CLASSES,
  THREAD_HEADER_ROW_CLASSES,
  THREAD_HEADER_TITLE_ROW_CLASSES,
  THREAD_LEAD_CLASSES,
  THREAD_META_CLASSES,
  THREAD_TITLE_CLASSES,
} from "./thread-classes";

export function ThreadHeader({
  title,
  above,
  lead,
  badges,
  actions,
  meta,
}: {
  title: ReactNode;
  above: ReactNode;
  lead: ReactNode;
  badges: ReactNode;
  actions: ReactNode;
  meta: ReactNode;
}) {
  return (
    <header className={THREAD_HEADER_CLASSES} data-thread-header="">
      <div className={THREAD_HEADER_ABOVE_CLASSES}>{above}</div>
      <div className={THREAD_HEADER_ROW_CLASSES}>
        <div className={THREAD_HEADER_TITLE_ROW_CLASSES}>
          <h1 tabIndex={-1} className={THREAD_TITLE_CLASSES}>
            {title}
          </h1>
          {badges}
        </div>
        <div className={THREAD_HEADER_ACTIONS_CLASSES}>{actions}</div>
      </div>
      <p className={THREAD_LEAD_CLASSES}>{lead}</p>
      <div className={THREAD_META_CLASSES}>{meta}</div>
    </header>
  );
}
