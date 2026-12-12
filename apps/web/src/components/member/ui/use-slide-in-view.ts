"use client";

// The visual in view of a track that scrolls sideways one visual at a time (C31, C34): told by an observer of the
// track, never by a width read here; `show` brings another one in. How the scroll moves is the track's own class
// (smooth under `motion-safe:` only).
import { useEffect, useRef, useState } from "react";

/**
 * `count` is the number of visuals: the observer starts again when it changes, and when a slide of the track is
 * replaced by another node (RUH R3f: a visual whose picture arrives after its ground is a new node under a new key,
 * and an observer left on the detached one would tell the first visual in view for good).
 */
export function useSlideInView(count: number) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const element = track.current;
    if (element === null || typeof IntersectionObserver === "undefined") {
      return;
    }
    let observer: IntersectionObserver | null = null;
    function observeSlides(root: HTMLDivElement) {
      observer?.disconnect();
      const slides = [...root.children];
      const next = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setCurrent(slides.indexOf(entry.target));
            }
          }
        },
        { root, threshold: 0.6 },
      );
      for (const slide of slides) {
        next.observe(slide);
      }
      observer = next;
    }
    observeSlides(element);
    // the direct children only: a change inside a slide (its picture) leaves the slide in place
    const replaced = new MutationObserver(() => observeSlides(element));
    replaced.observe(element, { childList: true });
    return () => {
      replaced.disconnect();
      observer?.disconnect();
    };
  }, [count]);

  function show(index: number) {
    const slide = track.current?.children[index];
    if (track.current !== null && slide instanceof HTMLElement) {
      track.current.scrollTo({ left: slide.offsetLeft });
    }
  }

  return { track, current, show };
}
