// The focus given to a control that the screen draws a moment later (a field of the page of a network, reached from
// a link of what is missing: the page is resolved by the address, then drawn; D100, RG133). One try per animation
// frame, a few frames at most: a control that never comes is left alone, the focus staying where the step put it.

const FRAMES = 30;

/** Focuses the first element that matches `selector`, once it is in the page; gives up after a few frames. */
export function focusWhenReady(selector: string): void {
  let frames = 0;
  const attempt = () => {
    const element = document.querySelector<HTMLElement>(selector);
    if (element !== null) {
      element.focus();
      return;
    }
    frames += 1;
    if (frames < FRAMES) {
      window.requestAnimationFrame(attempt);
    }
  };
  window.requestAnimationFrame(attempt);
}
