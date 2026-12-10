"use client";

// The first gesture on the track of a photo card of the search, and the visual it shows (jalons/ruh line 03; A §3,
// B §2 `onFirstGesture`, U-8, S §3). The card (C31) is shared with the backoffice and stays as it is (fiche,
// invariant 2), so the screen listens around it: one listener per kind on the element that holds the card, set by
// an effect (a delegation, never a handler on a static element). A gesture is a drag of more than 8 px from the
// track, a sideways wheel on it, ←, →, Début or Fin inside it, a click on one of its arrows, or any scroll of the
// track (a swipe a browser takes over cancels its pointer before 8 px); a plain click and the focus are not. A click
// on the track that is no gesture opens the profile, as the rest of the card does (U-8: the track lies above the
// stretched link). Nothing is read from the network here: the caller reads the visuals.
import { useEffect, useRef, type RefObject } from "react";

/** The track and the arrows of C31, by the attributes the card writes (PhotoCard.tsx). */
const TRACK = "[data-photo-track]";
const ARROW = "[data-photo-arrow]";

/** The drag that is a gesture, not a trembling click (B §2). */
const DRAG_THRESHOLD_PX = 8;

/** The keys that move the track (B §2). */
const TRACK_KEYS: readonly string[] = [
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
];

function trackOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(TRACK) : null;
}

export function useTrackGesture(
  holder: RefObject<HTMLElement | null>,
  options: {
    /** Called once per mount, at the first gesture. */
    onFirstGesture: () => void;
    /** The visual in view changed: its rank from 0. */
    onIndex: (index: number) => void;
  },
): void {
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);

  useEffect(() => {
    const element = holder.current;
    if (element === null) {
      return;
    }
    let fired = false;
    let start: { x: number; y: number } | null = null;
    let dragged = false;
    const fire = () => {
      if (!fired) {
        fired = true;
        callbacks.current.onFirstGesture();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      start =
        trackOf(event.target) === null
          ? null
          : { x: event.clientX, y: event.clientY };
      dragged = false;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (
        start !== null &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) >
          DRAG_THRESHOLD_PX
      ) {
        dragged = true;
        fire();
      }
    };
    const onPointerUp = () => {
      start = null;
    };
    const onWheel = (event: WheelEvent) => {
      if (
        trackOf(event.target) !== null &&
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ) {
        fire();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (trackOf(event.target) !== null && TRACK_KEYS.includes(event.key)) {
        fire();
      }
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(ARROW) != null) {
        fire();
        return;
      }
      if (trackOf(target) !== null && !dragged) {
        // U-8: the track is above the stretched link; a click on it that is no gesture is the card's
        element.querySelector<HTMLAnchorElement>("article a[href]")?.click();
      }
      dragged = false;
    };
    const onScroll = (event: Event) => {
      const track = event.target instanceof HTMLElement ? event.target : null;
      if (track === null || !track.matches(TRACK)) {
        return;
      }
      fire();
      if (track.clientWidth > 0) {
        callbacks.current.onIndex(
          Math.round(track.scrollLeft / track.clientWidth),
        );
      }
    };
    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("pointermove", onPointerMove);
    element.addEventListener("pointerup", onPointerUp);
    element.addEventListener("pointercancel", onPointerUp);
    element.addEventListener("wheel", onWheel, { passive: true });
    element.addEventListener("keydown", onKeyDown);
    element.addEventListener("click", onClick);
    // a scroll does not bubble: it is caught on its way down
    element.addEventListener("scroll", onScroll, { capture: true });
    return () => {
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("pointerup", onPointerUp);
      element.removeEventListener("pointercancel", onPointerUp);
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("keydown", onKeyDown);
      element.removeEventListener("click", onClick);
      element.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [holder]);
}
