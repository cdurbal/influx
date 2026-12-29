"use client";

// A sheet of a phone (D58, RUCS-4; jalons/l4k/vues-telephone.md §1, §2): a modal `dialog` over the whole window, which a
// decision opens so that nothing is decided at the first touch. It repeats the band at its head (the environment and who
// signs), since the band of the page scrolls away, then its title, its body and its buttons, stacked at 44 px. The focus
// goes to the title; ‹Échap› and « Revenir » close it unless a request runs. The content is drawn only while it is open.
import type { ReactNode, RefObject } from "react";
import { useMe } from "./Shell";
import { SmallEnvironmentBar } from "./PhoneBand";
import {
  PHONE_SHEET_ACTIONS_CLASSES,
  PHONE_SHEET_BODY_CLASSES,
  PHONE_SHEET_CLASSES,
  PHONE_SHEET_TITLE_CLASSES,
} from "./phone-classes";
import { useModalDialog } from "./ui/use-modal-dialog";

export function PhoneSheet({
  open,
  onClose,
  title,
  dismissible = true,
  initialFocus,
  actions,
  children,
  ...rest
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  dismissible?: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
  actions?: ReactNode;
  children?: ReactNode;
  "data-phone-sheet"?: string;
}) {
  const me = useMe();
  const { titleId, titleRef, dialogProps } = useModalDialog({
    open,
    onClose,
    dismissible,
    initialFocus,
  });
  return (
    <dialog
      {...dialogProps}
      data-phone-sheet={rest["data-phone-sheet"] ?? ""}
      className={PHONE_SHEET_CLASSES}
    >
      {open ? (
        <>
          <SmallEnvironmentBar me={me} />
          <div className={PHONE_SHEET_BODY_CLASSES}>
            <h2
              id={titleId}
              ref={titleRef}
              tabIndex={-1}
              className={PHONE_SHEET_TITLE_CLASSES}
            >
              {title}
            </h2>
            {children}
            {actions === undefined ? null : (
              <div className={PHONE_SHEET_ACTIONS_CLASSES}>{actions}</div>
            )}
          </div>
        </>
      ) : null}
    </dialog>
  );
}
