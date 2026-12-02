// The differences of the couples submitted to the founder (RUB line 11; 22-refonte-ux-ui/05 §3, §8):
// each is either corrected by a `fix` or written in 06b §7 with the founder's consent, there is no
// third way. D1 to D4 were granted at F1 (2026-11-27) and are written there. app.spec.ts requires
// exactly these differences: a new one fails, and so does one that no longer shows (a fix removes its
// entry; a consent writes it in 06b §7 and keeps it here, its status changed). Pure data, read by
// app.spec.ts and tests/visual-compare.test.ts.

/** A difference of a couple: the lines app.spec.ts writes for it, where, and why. */
export type SubmittedDeviation = {
  /** `RUB-11-D<n>`: the line of the table of the commit and of F1. */
  id: string;
  /** The widths it shows at. */
  widths: readonly number[];
  /** The lines of app.spec.ts, without their width. */
  lines: readonly string[];
  /** Why the application differs, and what it rests on. */
  why: string;
  /** `submitted`: awaiting F1; `granted`: written in 06b §7 (date, consent). */
  status: "submitted" | "granted";
};

const NARROW = [375, 768] as const;
const WIDE = [1280, 1440] as const;
const ALL = [...NARROW, ...WIDE] as const;

/** A line of N1 as compareStructure writes it. */
function aria(
  part: string,
  line: number,
  before: string | null,
  after: string | null,
): string {
  return `N1 ${part}: aria line ${line}: ${JSON.stringify(before)} → ${JSON.stringify(after)}`;
}

const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"];

function radius(line: string, tag: string): string[] {
  return CORNERS.map(
    (corner) => `N2 ${line}[0] <${tag}> border-${corner}-radius: 0px → 12px`,
  );
}

/** The differences every state of the member shell shows. */
function shellDeviations(state: {
  /** The first line of the state block: its words, and the count of what is missing. */
  title: string;
  missing: boolean;
}): SubmittedDeviation[] {
  return [
    {
      id: "RUB-11-D1",
      widths: NARROW,
      lines: [
        aria("header", 5, '  - button "English"', '  - link "English":'),
        aria("header", 6, null, "    - /url: {variable}"),
        "N2 E01.0-S05[0] <button> tag: button → a",
      ],
      why: "S05 (and S14, in D3): the language is a link, not a button (it changes the address, 17 §3.1; MemberShell LanguageLinks, CA06); same pill, same look",
      status: "granted",
    },
    {
      id: "RUB-11-D2",
      widths: ALL,
      lines: radius("E01.0-S03", "a"),
      why: "S03: INFLUX keeps radius-md (12 px), the shape of its focus ring; the mockup's link has none; seen under focus only",
      status: "granted",
    },
    {
      id: "RUB-11-D3",
      widths: WIDE,
      lines: [
        'N1 zones: banner | navigation "Navigation principale" | contentinfo → banner | navigation "Navigation principale" | complementary "Votre compte"',
        ...(state.missing
          ? [
              aria(
                "state",
                1,
                `- text: "${state.title} {variable}"`,
                `- paragraph: "${state.title}"`,
              ),
              aria("state", 2, null, "- paragraph: {variable}"),
            ]
          : [
              aria(
                "state",
                1,
                `- text: "${state.title}"`,
                `- paragraph: "${state.title}"`,
              ),
            ]),
        aria("foot", 1, "- contentinfo:", '- link "English":'),
        aria("foot", 2, '  - button "English"', "  - /url: {variable}"),
        aria(
          "foot",
          3,
          "  - paragraph: Connecté avec {variable}",
          "- paragraph: Connecté avec {variable}",
        ),
        aria(
          "foot",
          4,
          '  - button "Se déconnecter"',
          '- button "Se déconnecter"',
        ),
        "N2 E01.0-S11[0] <b> tag: b → p",
        ...(state.missing ? ["N2 E01.0-S12[0] <span> tag: span → p"] : []),
        "N2 E01.0-S14[0] <button> tag: button → a",
      ],
      why: "S11, S12, S14 to S16: the state and the foot in the aside « Votre compte » (RUB-B §1, 17 §2.3, D89; axe `region` of the mockup, 06b §3 and RU-12), its lines as paragraphs, the foot no contentinfo; the language a link (D1); same look",
      status: "granted",
    },
    ...(state.missing
      ? [
          {
            id: "RUB-11-D4",
            widths: WIDE,
            lines: [
              ...radius("E01.0-S13", "a"),
              "N2 E01.0-S13[0] <a> stacking: static/auto → relative/auto",
            ],
            why: "S13: « Compléter mon profil » (C11 `go`) holds its 44 px target in a pseudo-element (RUB-B, 20 §11.8 « zone 44 px »): relative, radius-md for its focus ring; same box, same look",
            status: "granted" as const,
          },
        ]
      : []),
  ];
}

/**
 * The causes of the differences of the entry couples (RUE-02; E11a §3, §5; rue/modele-archi.md, modele-ux.md,
 * modele-secu.md): each is a decision of the jalon that departs from a mockup, shown to the founder at F1
 * (rue-fiche invariant 13, status `submitted`: none is written in 06b §7 before his consent).
 */
const ENTRY_CAUSES = {
  language: {
    id: "D1",
    why: "The language is a link of the head, not a button (E11.1-CA05, E01-Q8; the shell's RUB-11-D1): it changes the address; same pill, same look",
  },
  doors: {
    id: "D2",
    why: "E11-Q14 (RUE-A §1): a door is a card that is a button, not a link: choosing a door changes the step, not the page (a link would remount the journey and lose the invitation); same card, same look",
  },
  privacy: {
    id: "D3",
    why: "E11-Q1 (RUE-S, F0 question 4): the notice of the address (RG6, Brevo and Apollo.io named) is visible, never folded as the mockup's `details`; a title, the text and the link of the policy, the screen is taller by what it unfolds",
  },
  change: {
    id: "D4",
    why: "E11-Q18 (RUE-P) and RUE-A §1: « Change » returns to the door inside the journey, a button (C11 without href) and not a link; same words, same look, a 44 px target by a pseudo-element, a radius for its focus ring",
  },
  stack: {
    id: "D5",
    why: "E11-Q25 (RUE-B): under 640 px the meta line sets one group a line and draws no « · »; the mockup wraps one line; from 640 px one line",
  },
  alert: {
    id: "D6",
    why: 'E11-Q7 (RUE-B), E11-Q8: the refusal of the address is C19 inside a `role="alert"` (announced, tied to the field); its text is the existing `emailErrors.format`, which says « e-mail » (textes.md)',
  },
  field: {
    id: "D7",
    why: "C18 (RUB): the error inset of a field takes the width of its thick outline on both sides, and the field kept in focus after the refusal shows its focus ring (E11.2 §5: the focus goes back to the field)",
  },
  shadow: {
    id: "D8",
    why: "C10 (RUB): the glow of the primary button is written by Tailwind after its four reset layers (transparent): the same drawn shadow, another computed string",
  },
  emptymeta: {
    id: "D9",
    why: "E11-Q11 (RUB-B): no meta line is drawn on the sign-in page, the mockup keeps an empty paragraph that costs one 8 px gap",
  },
  card: {
    id: "D10",
    why: "E11.3: the card of the application is the element around the head and the form (the mockup's card is the form itself): its box follows the notice of the address (D3)",
  },
};

type EntryDeviationItem = {
  cause: keyof typeof ENTRY_CAUSES;
  widths: readonly number[];
  lines: readonly string[];
};

/** The deviations of an entry couple, a cause one entry per set of widths that show the same lines: `RUE-02-D3`, `RUE-02-D3b`. */
function entryDeviations(
  items: readonly EntryDeviationItem[],
): SubmittedDeviation[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const { id, why } = ENTRY_CAUSES[item.cause];
    const count = seen.get(id) ?? 0;
    seen.set(id, count + 1);
    return {
      id: `RUE-02-${id}${count === 0 ? "" : String.fromCharCode(97 + count)}`,
      widths: item.widths,
      lines: item.lines,
      why,
      status: "submitted" as const,
    };
  });
}

/** The deviations of each couple of VISUAL_COUPLES, by its identifier. */
export const SUBMITTED_DEVIATIONS: Readonly<
  Record<string, readonly SubmittedDeviation[]>
> = {
  "E01.0:marque-neuve": shellDeviations({
    title: "Profil : Brouillon",
    missing: true,
  }),
  "E01.0:marque": shellDeviations({ title: "Profil : Publié", missing: false }),
  "E01.0:createur-neuf": shellDeviations({
    title: "Profil : En cours de saisie",
    missing: true,
  }),
  "E01.0:createur": shellDeviations({
    title: "Profil : Publié",
    missing: false,
  }),
  "E11.1:porte": entryDeviations([
    {
      cause: "language",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → "  - link \\"English\\":"',
        'N1 header: aria line 5: null → "    - /url: {variable}"',
        "N2 E11.1-S02[0] <button> tag: button → a",
      ],
    },
    {
      cause: "doors",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 11: "      - link \\"Je suis créateur\\":" → "      - button \\"Je suis créateur\\""',
        'N1 main: aria line 12: "        - /url: {variable}" → null',
        'N1 main: aria line 6: "      - link \\"Je suis une marque\\":" → "      - button \\"Je suis une marque\\""',
        'N1 main: aria line 7: "        - /url: {variable}" → null',
      ],
    },
  ]),
  "E11.2:email": entryDeviations([
    {
      cause: "language",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → "  - link \\"English\\":"',
        'N1 header: aria line 5: null → "    - /url: {variable}"',
      ],
    },
    {
      cause: "privacy",
      widths: [375],
      lines: [
        'N1 main: aria line 11: "  - group:" → "  - heading \\"Ce que nous faisons de votre adresse\\" [level=2]"',
        'N1 main: aria line 12: "    - text: Ce que nous faisons de votre adresse" → "  - paragraph: Votre adresse sert à vous envoyer un code et à gérer votre compte. À l\'inscription, avec votre accord, elle est enregistrée dans Brevo (e-mails) et peut l\'être dans Apollo.io (prospection commerciale). Elle est conservée tant que votre compte est ouvert. Vous pouvez y accéder, la corriger, la supprimer ou retirer votre accord à tout moment."',
        'N1 main: aria line 13: null → "    - /url: {variable}"',
        'N1 main: aria line 13: null → "  - link \\"Politique de confidentialité (nouvel onglet)\\":"',
        "N1 main: icons: chevron-right → ",
        "N2 E11.2-S09[0] <p> y: 494.671875 → 735.546875 (240.88 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "privacy",
      widths: [768],
      lines: [
        'N1 main: aria line 11: "  - group:" → "  - heading \\"Ce que nous faisons de votre adresse\\" [level=2]"',
        'N1 main: aria line 12: "    - text: Ce que nous faisons de votre adresse" → "  - paragraph: Votre adresse sert à vous envoyer un code et à gérer votre compte. À l\'inscription, avec votre accord, elle est enregistrée dans Brevo (e-mails) et peut l\'être dans Apollo.io (prospection commerciale). Elle est conservée tant que votre compte est ouvert. Vous pouvez y accéder, la corriger, la supprimer ou retirer votre accord à tout moment."',
        'N1 main: aria line 13: null → "    - /url: {variable}"',
        'N1 main: aria line 13: null → "  - link \\"Politique de confidentialité (nouvel onglet)\\":"',
        "N1 main: icons: chevron-right → ",
        "N2 E11.2-S09[0] <p> y: 544.671875 → 712.484375 (167.81 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "privacy",
      widths: [1280, 1440],
      lines: [
        'N1 main: aria line 11: "  - group:" → "  - heading \\"Ce que nous faisons de votre adresse\\" [level=2]"',
        'N1 main: aria line 12: "    - text: Ce que nous faisons de votre adresse" → "  - paragraph: Votre adresse sert à vous envoyer un code et à gérer votre compte. À l\'inscription, avec votre accord, elle est enregistrée dans Brevo (e-mails) et peut l\'être dans Apollo.io (prospection commerciale). Elle est conservée tant que votre compte est ouvert. Vous pouvez y accéder, la corriger, la supprimer ou retirer votre accord à tout moment."',
        'N1 main: aria line 13: null → "    - /url: {variable}"',
        'N1 main: aria line 13: null → "  - link \\"Politique de confidentialité (nouvel onglet)\\":"',
        "N1 main: icons: chevron-right → ",
        "N2 E11.2-S09[0] <p> y: 560.671875 → 728.484375 (167.81 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "change",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 4: "    - link \\"Changer\\":" → "    - button \\"Changer\\""',
        'N1 main: aria line 5: "      - /url: {variable}" → null',
        "N2 E11.2-S02[0] <a> border-bottom-left-radius: 0px → 12px",
        "N2 E11.2-S02[0] <a> border-bottom-right-radius: 0px → 12px",
        "N2 E11.2-S02[0] <a> border-top-left-radius: 0px → 12px",
        "N2 E11.2-S02[0] <a> border-top-right-radius: 0px → 12px",
        "N2 E11.2-S02[0] <a> column-gap: normal → 4px",
        "N2 E11.2-S02[0] <a> row-gap: normal → 4px",
        "N2 E11.2-S02[0] <a> stacking: static/auto → relative/auto",
        "N2 E11.2-S02[0] <a> tag: a → button",
        "N2 E11.2-S02[0] <a> text-align: start → center",
      ],
    },
    {
      cause: "stack",
      widths: [375],
      lines: [
        "N2 E11.2-S01[0] <p> column-gap: 12px → 4px",
        "N2 E11.2-S01[0] <p> height: 21.6875 → 73.0625 (51.38 px > 1 px)",
        "N2 E11.2-S02[0] <a> x: 231.609375 → 16 (215.61 px > 1 px)",
        "N2 E11.2-S02[0] <a> y: 110.796875 → 162.171875 (51.38 px > 1 px)",
        "N2 E11.2-S03[0] <h1> y: 140.484375 → 191.859375 (51.38 px > 1 px)",
        "N2 E11.2-S04[0] <p> y: 179.484375 → 230.859375 (51.38 px > 1 px)",
        "N2 E11.2-S05[0] <input> y: 285.875 → 337.25 (51.38 px > 1 px)",
        "N2 E11.2-S07[0] <button> y: 357.875 → 409.25 (51.38 px > 1 px)",
      ],
    },
    {
      cause: "shadow",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.2-S07[0] <button> box-shadow: color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px",
      ],
    },
  ]),
  "E11.2:email-erreur": entryDeviations([
    {
      cause: "language",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → "  - link \\"English\\":"',
        'N1 header: aria line 5: null → "    - /url: {variable}"',
      ],
    },
    {
      cause: "alert",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 10: "  - paragraph:" → "  - alert:"',
        'N1 main: aria line 11: "    - text: \\"Cette adresse n\'a pas un format valide (exemple : nom@exemple.com).\\"" → "    - paragraph: \\"Cette adresse e-mail n\'a pas un format valide (exemple : nom@exemple.com).\\""',
      ],
    },
    {
      cause: "privacy",
      widths: [375],
      lines: [
        'N1 main: aria line 13: "  - group:" → "  - heading \\"Ce que nous faisons de votre adresse\\" [level=2]"',
        'N1 main: aria line 14: "    - text: Ce que nous faisons de votre adresse" → "  - paragraph: Votre adresse sert à vous envoyer un code et à gérer votre compte. À l\'inscription, avec votre accord, elle est enregistrée dans Brevo (e-mails) et peut l\'être dans Apollo.io (prospection commerciale). Elle est conservée tant que votre compte est ouvert. Vous pouvez y accéder, la corriger, la supprimer ou retirer votre accord à tout moment."',
        'N1 main: aria line 15: null → "    - /url: {variable}"',
        'N1 main: aria line 15: null → "  - link \\"Politique de confidentialité (nouvel onglet)\\":"',
        "N1 main: icons: circle-alert,chevron-right → circle-alert",
        "N2 E11.2-S09[0] <p> y: 546.046875 → 786.921875 (240.88 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "privacy",
      widths: [768],
      lines: [
        'N1 main: aria line 13: "  - group:" → "  - heading \\"Ce que nous faisons de votre adresse\\" [level=2]"',
        'N1 main: aria line 14: "    - text: Ce que nous faisons de votre adresse" → "  - paragraph: Votre adresse sert à vous envoyer un code et à gérer votre compte. À l\'inscription, avec votre accord, elle est enregistrée dans Brevo (e-mails) et peut l\'être dans Apollo.io (prospection commerciale). Elle est conservée tant que votre compte est ouvert. Vous pouvez y accéder, la corriger, la supprimer ou retirer votre accord à tout moment."',
        'N1 main: aria line 15: null → "    - /url: {variable}"',
        'N1 main: aria line 15: null → "  - link \\"Politique de confidentialité (nouvel onglet)\\":"',
        "N1 main: icons: circle-alert,chevron-right → circle-alert",
        "N2 E11.2-S09[0] <p> y: 596.046875 → 763.859375 (167.81 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "privacy",
      widths: [1280, 1440],
      lines: [
        'N1 main: aria line 13: "  - group:" → "  - heading \\"Ce que nous faisons de votre adresse\\" [level=2]"',
        'N1 main: aria line 14: "    - text: Ce que nous faisons de votre adresse" → "  - paragraph: Votre adresse sert à vous envoyer un code et à gérer votre compte. À l\'inscription, avec votre accord, elle est enregistrée dans Brevo (e-mails) et peut l\'être dans Apollo.io (prospection commerciale). Elle est conservée tant que votre compte est ouvert. Vous pouvez y accéder, la corriger, la supprimer ou retirer votre accord à tout moment."',
        'N1 main: aria line 15: null → "    - /url: {variable}"',
        'N1 main: aria line 15: null → "  - link \\"Politique de confidentialité (nouvel onglet)\\":"',
        "N1 main: icons: circle-alert,chevron-right → circle-alert",
        "N2 E11.2-S09[0] <p> y: 612.046875 → 779.859375 (167.81 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "change",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 4: "    - link \\"Changer\\":" → "    - button \\"Changer\\""',
        'N1 main: aria line 5: "      - /url: {variable}" → null',
        "N2 E11.2-S02[0] <a> border-bottom-left-radius: 0px → 12px",
        "N2 E11.2-S02[0] <a> border-bottom-right-radius: 0px → 12px",
        "N2 E11.2-S02[0] <a> border-top-left-radius: 0px → 12px",
        "N2 E11.2-S02[0] <a> border-top-right-radius: 0px → 12px",
        "N2 E11.2-S02[0] <a> column-gap: normal → 4px",
        "N2 E11.2-S02[0] <a> row-gap: normal → 4px",
        "N2 E11.2-S02[0] <a> stacking: static/auto → relative/auto",
        "N2 E11.2-S02[0] <a> tag: a → button",
        "N2 E11.2-S02[0] <a> text-align: start → center",
      ],
    },
    {
      cause: "stack",
      widths: [375],
      lines: [
        "N2 E11.2-S01[0] <p> column-gap: 12px → 4px",
        "N2 E11.2-S01[0] <p> height: 21.6875 → 73.0625 (51.38 px > 1 px)",
        "N2 E11.2-S02[0] <a> x: 231.609375 → 16 (215.61 px > 1 px)",
        "N2 E11.2-S02[0] <a> y: 110.796875 → 162.171875 (51.38 px > 1 px)",
        "N2 E11.2-S03[0] <h1> y: 140.484375 → 191.859375 (51.38 px > 1 px)",
        "N2 E11.2-S04[0] <p> y: 179.484375 → 230.859375 (51.38 px > 1 px)",
        "N2 E11.2-S05[0] <input> y: 285.875 → 337.25 (51.38 px > 1 px)",
        "N2 E11.2-S06[0] <p> y: 341.875 → 393.25 (51.38 px > 1 px)",
        "N2 E11.2-S07[0] <button> y: 409.25 → 460.625 (51.38 px > 1 px)",
      ],
    },
    {
      cause: "field",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.2-S05[0] <input> outline-style: none → solid",
        "N2 E11.2-S05[0] <input> padding-right: 16px → 15px",
      ],
    },
    {
      cause: "shadow",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.2-S07[0] <button> box-shadow: color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px",
      ],
    },
  ]),
  "E11.3:connexion": entryDeviations([
    {
      cause: "language",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → "  - link \\"English\\":"',
        'N1 header: aria line 5: null → "    - /url: {variable}"',
      ],
    },
    {
      cause: "privacy",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 10: null → "    - /url: {variable}"',
        'N1 main: aria line 10: null → "  - link \\"Politique de confidentialité (nouvel onglet)\\":"',
        'N1 main: aria line 8: "  - group:" → "  - heading \\"Ce que nous faisons de votre adresse\\" [level=2]"',
        'N1 main: aria line 9: "    - text: Ce que nous faisons de votre adresse" → "  - paragraph: Votre adresse sert à vous envoyer un code et à gérer votre compte. À l\'inscription, avec votre accord, elle est enregistrée dans Brevo (e-mails) et peut l\'être dans Apollo.io (prospection commerciale). Elle est conservée tant que votre compte est ouvert. Vous pouvez y accéder, la corriger, la supprimer ou retirer votre accord à tout moment."',
        "N1 main: icons: chevron-right → ",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "emptymeta",
      widths: [375],
      lines: [
        'N1 main: aria line 2: "  - paragraph" → null',
        "N2 E11.3-S01[0] <h1> y: 118.796875 → 110.796875 (8.00 px > 1 px)",
      ],
    },
    {
      cause: "emptymeta",
      widths: [768],
      lines: [
        'N1 main: aria line 2: "  - paragraph" → null',
        "N2 E11.3-S01[0] <h1> y: 143.796875 → 135.796875 (8.00 px > 1 px)",
      ],
    },
    {
      cause: "emptymeta",
      widths: [1280, 1440],
      lines: [
        'N1 main: aria line 2: "  - paragraph" → null',
        "N2 E11.3-S01[0] <h1> y: 151.796875 → 143.796875 (8.00 px > 1 px)",
      ],
    },
    {
      cause: "card",
      widths: [375],
      lines: [
        "N2 E11.3-S02[0] <form> height: 338.1875 → 519.6875 (181.50 px > 1 px)",
        "N2 E11.3-S02[0] <form> tag: form → div",
        "N2 E11.3-S03[0] <p> y: 472.984375 → 654.484375 (181.50 px > 1 px)",
      ],
    },
    {
      cause: "card",
      widths: [768],
      lines: [
        "N2 E11.3-S02[0] <form> height: 388.1875 → 548 (159.81 px > 1 px)",
        "N2 E11.3-S02[0] <form> tag: form → div",
        "N2 E11.3-S03[0] <p> y: 522.984375 → 682.796875 (159.81 px > 1 px)",
      ],
    },
    {
      cause: "card",
      widths: [1280, 1440],
      lines: [
        "N2 E11.3-S02[0] <form> height: 404.1875 → 564 (159.81 px > 1 px)",
        "N2 E11.3-S02[0] <form> tag: form → div",
        "N2 E11.3-S03[0] <p> y: 538.984375 → 698.796875 (159.81 px > 1 px)",
      ],
    },
  ]),
};

/** The lines app.spec.ts must find for a couple at a width, sorted. */
export function expectedDifferences(
  deviations: readonly SubmittedDeviation[],
  width: number,
): string[] {
  return deviations
    .filter((deviation) => deviation.widths.includes(width))
    .flatMap((deviation) => deviation.lines.map((line) => `${width}: ${line}`))
    .sort();
}
