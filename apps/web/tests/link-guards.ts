// The detectors of the guards G2 of RUE (RUE-A §1; RUE-S): the modules of the catalogue keep their plain `<a>`
// and import no router, and the JavaScript context, which survives from one account to the next in a tab, holds
// no state of module outside the two files that name it. Pure functions on source text, self-tested in
// guards.test.ts with a negative case each; the files they read are listed there.

/** What the modules of the catalogue never import: the routers and the localized link (the listener is the group's). */
const ROUTER_SPECIFIER =
  /^(?:next\/link|next\/navigation|next-intl(?:\/.*)?|@\/i18n\/navigation)$/;

/** The specifiers an import, a re-export or a dynamic import of a source names. */
function specifiersOf(source: string): string[] {
  const specifiers: string[] = [];
  const patterns = [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      specifiers.push(match[1] ?? "");
    }
  }
  return specifiers;
}

/** The routers and localized links a source imports (`next/link`, `next/navigation`, `next-intl`, `@/i18n/navigation`). */
export function findRouterImports(source: string): string[] {
  return specifiersOf(source).filter((specifier) =>
    ROUTER_SPECIFIER.test(specifier),
  );
}

/**
 * The state a module holds at its top level, written at column 0: a `let` or a `var`, and an empty collection
 * (`new Map()`, `new Set()`, `[]`, `{}`) that only a later write fills. A constant with its content is no state.
 */
const MODULE_STATE_PATTERNS: readonly RegExp[] = [
  /^(?:export\s+)?(?:let|var)\s+[A-Za-z_$][\w$]*/gm,
  /^(?:export\s+)?const\s+[A-Za-z_$][\w$]*(?:\s*:[^=\n]+)?\s*=\s*(?:new\s+(?:Map|Set|WeakMap|WeakSet)\s*(?:<[^>\n]*>)?\s*\(\s*\)|\[\s*\]|\{\s*\})\s*(?:as\s[^;\n]+)?;?\s*$/gm,
];

/** The declarations of module state a source holds, each as its line of text. */
export function findModuleState(source: string): string[] {
  const declarations: string[] = [];
  for (const pattern of MODULE_STATE_PATTERNS) {
    for (const match of source.matchAll(pattern)) {
      declarations.push(match[0].trim());
    }
  }
  return declarations;
}
