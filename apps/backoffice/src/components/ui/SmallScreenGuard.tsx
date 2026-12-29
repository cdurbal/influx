"use client";

// C67 SmallScreenGuard (22-refonte-ux-ui/02b, 02c; E19.1; 17b §1.7; RU-20, D88): in a window too small
// (bo-small), a reduced band, why, and one action; no business content. What it wraps is rendered as
// `mountDecision` says: nothing on arrival in a small window, so no read and no claim; a page already
// shown that holds a claim or a typing stays mounted, hidden by `bo-small:`; any other is unmounted.
// The two slots below never move: a page that is kept is never mounted again. "Shown" is of one path:
// another page reached while the window is small is not mounted.
// A path that is one of the views of a phone (D58, `permitted`) is mounted in a small window, as in a large one, and the
// screen gives way to the page, which draws its own band (RUCS-4).
// Over a page that is kept, the screen is a modal of its own: a native dialog left open behind it holds
// the rest of the document inert, the sign-out included, and its `Échap` would drop what was typed. No
// key reaches what is hidden either: a shortcut of the page would give a claim back unseen.
// A screen rule, not a security measure: the session goes on. No label of its own.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import {
  mountDecision,
  MountHoldProvider,
  useWindowSize,
} from "@/lib/small-window";
import {
  SMALL_ACTION_CLASSES,
  SMALL_BAND_CLASSES,
  SMALL_BODY_CLASSES,
  SMALL_KEPT_CLASSES,
  SMALL_NOTE_CLASSES,
  SMALL_SCREEN_CLASSES,
  SMALL_TEXT_CLASSES,
  SMALL_TITLE_CLASSES,
} from "./small-screen-guard-classes";
import { useModalDialog } from "./use-modal-dialog";

type SmallScreenGuardProps = {
  /** The address of the page: it takes the focus to the `h1` when it changes. */
  path: string;
  /** The path is one of the views of a phone (D58): it is mounted in a small window, and the screen gives way. */
  permitted?: boolean;
  /** The reduced band: the environment, then who is signed in. */
  band: ReactNode;
  title: ReactNode;
  body: ReactNode;
  /** The sentence while no page is open behind the message. */
  unopened: ReactNode;
  /** The sentence while the page is kept behind the message. */
  kept: ReactNode;
  /** The one action: signing out. */
  action: ReactNode;
  /** The frame and its page. */
  children: ReactNode;
};

type SmallScreenContentProps = Pick<
  SmallScreenGuardProps,
  "band" | "title" | "body" | "action"
> & {
  /** `unopened` or `kept`. */
  note: ReactNode;
};

function SmallScreenContent({
  band,
  title,
  body,
  note,
  action,
  titleRef,
  titleId,
}: SmallScreenContentProps & {
  titleRef: Ref<HTMLHeadingElement>;
  titleId?: string;
}) {
  return (
    <>
      <header className={SMALL_BAND_CLASSES}>{band}</header>
      <main className={SMALL_BODY_CLASSES}>
        <h1
          ref={titleRef}
          id={titleId}
          tabIndex={-1}
          className={SMALL_TITLE_CLASSES}
        >
          {title}
        </h1>
        <p className={SMALL_TEXT_CLASSES}>{body}</p>
        <p className={SMALL_NOTE_CLASSES}>{note}</p>
        <div className={SMALL_ACTION_CLASSES}>{action}</div>
      </main>
    </>
  );
}

const stays = (): void => undefined;

/** Stops a key before the page hears it; the browser still moves the focus and presses the button. */
function swallowKey(event: KeyboardEvent): void {
  event.stopPropagation();
  if (event.key === "Escape") {
    event.preventDefault();
  }
}

/** The screen over a page that is kept: on top of whatever it left open, and never closed by `Échap`. */
function KeptScreen(props: SmallScreenContentProps) {
  const { titleId, titleRef, dialogProps } = useModalDialog({
    open: true,
    onClose: stays,
    dismissible: false,
  });
  useEffect(() => {
    // in capture: before the listeners of the page, which are on the window too
    window.addEventListener("keydown", swallowKey, true);
    return () => window.removeEventListener("keydown", swallowKey, true);
  }, []);
  return (
    <dialog
      {...dialogProps}
      data-small-screen=""
      className={SMALL_KEPT_CLASSES}
    >
      <SmallScreenContent {...props} titleRef={titleRef} titleId={titleId} />
    </dialog>
  );
}

export function SmallScreenGuard({
  path,
  permitted = false,
  band,
  title,
  body,
  unopened,
  kept,
  action,
  children,
}: SmallScreenGuardProps) {
  const size = useWindowSize();
  const [holds, setHolds] = useState(0);
  const takeHold = useCallback(() => {
    setHolds((count) => count + 1);
    return () => setHolds((count) => count - 1);
  }, []);

  const [shownPath, setShownPath] = useState<string | null>(null);
  const decision = mountDecision(
    size,
    holds > 0,
    shownPath === path,
    permitted,
  );
  const shown = decision === "mount" || decision === "keep-hidden";
  const nextShownPath = shown ? path : null;
  if (nextShownPath !== shownPath) {
    // Adjusted while rendering: React renders again before anything is committed.
    setShownPath(nextShownPath);
  }

  const titleRef = useRef<HTMLHeadingElement>(null);
  const titledPath = useRef(path);
  useEffect(() => {
    if (titledPath.current === path) {
      return;
    }
    titledPath.current = path;
    titleRef.current?.focus();
  }, [path]);

  const words = { band, title, body, action };
  let screen: ReactNode = null;
  if (size === "small" && !(permitted && shown)) {
    screen = shown ? (
      <KeptScreen {...words} note={kept} />
    ) : (
      <div className={SMALL_SCREEN_CLASSES} data-small-screen="">
        <SmallScreenContent {...words} note={unopened} titleRef={titleRef} />
      </div>
    );
  }
  return (
    <>
      {shown ? (
        <MountHoldProvider value={takeHold}>{children}</MountHoldProvider>
      ) : null}
      {screen}
    </>
  );
}
