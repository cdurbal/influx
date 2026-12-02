// The arrival in a space straight from the journey (RUE-A §4, RUE-P E11-Q24; 17 §3.5): the screen « account created »
// is gone, the journey hands over to the home of the role, whose `h1` takes the focus (and is read) once it is drawn.
// A full page change does not focus a title (17 §2.2: the first Tab reaches the skip link), so the journey leaves
// this flag for the member shell. It holds no personal data (RUE-S §4): one boolean, in memory only, of a single use,
// never stored in the browser nor carried by the address.
let arrivalPending = false;

/** The journey is about to leave for the home: the next shell drawn focuses its `h1`. */
export function markArrival(): void {
  arrivalPending = true;
}

/** Whether the shell owes the focus to the `h1` of the page it draws. */
export function isArrivalPending(): boolean {
  return arrivalPending;
}

/** The focus was given (or the space ended): the flag is spent. */
export function endArrival(): void {
  arrivalPending = false;
}
