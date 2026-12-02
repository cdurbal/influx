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
  // RUE-03, the code (E11.4).
  sent: {
    id: "D1",
    line: "03",
    why: "RUE-S E11-Q6 (RG112, RG113): the neutral sentence `code.sent` stays visible for every address, a C17 info notice under the head that the mockup drops; its status, its icon, and every line under it lower by its height",
  },
  modify: {
    id: "D2",
    line: "03",
    why: "RUE-P E11-Q5: « Modifier » ends the journey here and at the API (restart()) and shows the address step of the same door inside the page: a button with the look of the link of a sentence, not a link",
  },
  phrase: {
    id: "D3",
    line: "03",
    why: "RUE-S E11-Q8 (RG48): the block of the phrase is a region named by its label (the spec reads it so), three paragraphs; its instruction is the frozen `step2.phrase.help`, longer than the mockup's sentence; the phrase is the key figure in Manrope 800 (TK3.3)",
  },
  boxes: {
    id: "D4",
    line: "03",
    why: "C49 (17 §3.2): the six boxes are drawn for the eye and hidden from screen readers, the one field is read: the digits of the mockup's boxes are no text of the application",
  },
  codeAlert: {
    id: "D5",
    line: "03",
    why: 'RUE-B E11-Q7, Q12: the refusal of the code is C19 inside a `role="alert"`, announced and tied to the field by aria-describedby',
  },
  countdown: {
    id: "D6",
    line: "03",
    why: "RUE-B E11-Q10 (RG50): the countdown drawn each second is aria-hidden, told every ten seconds by the one region of the journey (C29): N1 has no line for it",
  },
  address: {
    id: "D7",
    line: "03",
    why: "The address typed is a mailbox of the run, the only addresses the API sends a code to (mailboxes.ts), longer than the mockup's: « Nous avons écrit à … » takes two lines",
  },
  action: {
    id: "D8",
    line: "03",
    why: "C11 (RUB): « Je ne reçois pas le code » is ActionLink `dense`, its 44 px target a pseudo-element, a radius for its focus ring (as RUE-02-D4); same words, same look",
  },
  panel: {
    id: "D9",
    line: "03",
    why: "17 §3.3, C51 (RUE-A §5): the panel is a region named by its h2 title (aria-controls of its button), its three gestures the numbered steps of C51, « Corriger mon adresse » a button (restart()); « Précisions » keeps its 500 characters (EC-RUE-01-1); the panel is taller by the markers",
  },
};

type EntryDeviationItem = {
  cause: keyof typeof ENTRY_CAUSES;
  widths: readonly number[];
  lines: readonly string[];
};

/**
 * The deviations of an entry couple, a cause one entry per set of widths that show the same lines: `RUE-02-D3`,
 * `RUE-02-D3b`; a cause of the code (RUE-03) carries the line that brought it: `RUE-03-D1`.
 */
function entryDeviations(
  items: readonly EntryDeviationItem[],
): SubmittedDeviation[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const cause: { id: string; why: string; line?: string } =
      ENTRY_CAUSES[item.cause];
    const id = `RUE-${cause.line ?? "02"}-${cause.id}`;
    const why = cause.why;
    const count = seen.get(id) ?? 0;
    seen.set(id, count + 1);
    return {
      id: `${id}${count === 0 ? "" : String.fromCharCode(97 + count)}`,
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
  // RUE-03: the code, its sign-in twin, its error, its panel of help (E11.4).
  "E11.4:code": entryDeviations([
    {
      cause: "language",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → "  - link \\"English\\":"',
        'N1 header: aria line 5: null → "    - /url: {variable}"',
      ],
    },
    {
      cause: "sent",
      widths: [375],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons:  → info",
        "N2 E11.4-S04[0] <div> y: 253.078125 → 393.828125 (140.75 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 406.953125 → 566.296875 (159.34 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 475.546875 → 634.890625 (159.34 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 542.921875 → 702.265625 (159.34 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 611.71875 → 771.0625 (159.34 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 641.40625 → 800.75 (159.34 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "sent",
      widths: [768],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons:  → info",
        "N2 E11.4-S04[0] <div> y: 253.28125 → 393.140625 (139.86 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 407.15625 → 565.609375 (158.45 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 477.546875 → 636 (158.45 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 544.921875 → 703.375 (158.45 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 613.71875 → 772.171875 (158.45 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 613.71875 → 772.171875 (158.45 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "sent",
      widths: [1280, 1440],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons:  → info",
        "N2 E11.4-S04[0] <div> y: 261.28125 → 401.140625 (139.86 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 415.15625 → 573.609375 (158.45 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 485.546875 → 644 (158.45 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 552.921875 → 711.375 (158.45 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 621.71875 → 780.171875 (158.45 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 621.71875 → 780.171875 (158.45 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "modify",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 6: "    - link \\"Modifier\\":" → "    - button \\"Modifier\\""',
      ],
    },
    {
      cause: "phrase",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 8: "  - text: Phrase de correspondance, à retrouver dans l\'e-mail {variable} Si l\'e-mail porte une autre phrase, ne saisissez pas le code. Code à 6 chiffres" → "  - region \\"Phrase de correspondance, à retrouver dans l\'e-mail\\":"',
        'N1 main: aria line 9: null → "    - paragraph: Phrase de correspondance, à retrouver dans l\'e-mail"',
        "N1 main: aria line 9: null → \"    - paragraph: Vérifiez qu'elle est identique dans l'e-mail reçu. Si elle est différente, ne saisissez pas le code.\"",
        'N1 main: aria line 9: null → "    - paragraph: {variable}"',
        'N1 main: aria line 9: null → "  - text: Code à 6 chiffres"',
        'N1 zones: banner | main → banner | main | region "Phrase de correspondance, à retrouver dans l\'e-mail"',
        "N2 E11.4-S04[0] <div> height: 97.078125 → 115.671875 (18.59 px > 1 px)",
        "N2 E11.4-S04[0] <div> tag: div → section",
      ],
    },
    {
      cause: "countdown",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 12: "  - text: Nouveau code possible dans 41 s" → null',
      ],
    },
    {
      cause: "address",
      widths: [768, 1280, 1440],
      lines: [
        "N2 E11.4-S03[0] <p> height: 24.796875 → 49.59375 (24.80 px > 1 px)",
      ],
    },
    {
      cause: "action",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.4-S12[0] <button> border-bottom-left-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-bottom-right-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-top-left-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-top-right-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> column-gap: normal → 4px",
        "N2 E11.4-S12[0] <button> row-gap: normal → 4px",
        "N2 E11.4-S12[0] <button> stacking: static/auto → relative/auto",
        "N2 E11.4-S12[0] <button> text-align: start → center",
      ],
    },
    {
      cause: "stack",
      widths: [375],
      lines: [
        "N2 E11.4-S01[0] <p> column-gap: 12px → 4px",
        "N2 E11.4-S01[0] <p> height: 21.6875 → 47.375 (25.69 px > 1 px)",
        "N2 E11.4-S02[0] <h1> y: 140.484375 → 166.171875 (25.69 px > 1 px)",
        "N2 E11.4-S03[0] <p> y: 179.484375 → 205.171875 (25.69 px > 1 px)",
      ],
    },
    {
      cause: "shadow",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.4-S09[0] <button> box-shadow: color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px",
      ],
    },
  ]),
  "E11.4:code-connexion": entryDeviations([
    {
      cause: "language",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → "  - link \\"English\\":"',
        'N1 header: aria line 5: null → "    - /url: {variable}"',
      ],
    },
    {
      cause: "sent",
      widths: [375],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons:  → info",
        "N2 E11.4-S04[0] <div> y: 253.078125 → 368.140625 (115.06 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 406.953125 → 540.609375 (133.66 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 475.546875 → 609.203125 (133.66 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 542.921875 → 676.578125 (133.66 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 611.71875 → 745.375 (133.66 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 641.40625 → 775.0625 (133.66 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "sent",
      widths: [768],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons:  → info",
        "N2 E11.4-S04[0] <div> y: 253.28125 → 393.140625 (139.86 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 407.15625 → 565.609375 (158.45 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 477.546875 → 636 (158.45 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 544.921875 → 703.375 (158.45 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 613.71875 → 772.171875 (158.45 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 613.71875 → 772.171875 (158.45 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "sent",
      widths: [1280, 1440],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons:  → info",
        "N2 E11.4-S04[0] <div> y: 261.28125 → 401.140625 (139.86 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 415.15625 → 573.609375 (158.45 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 485.546875 → 644 (158.45 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 552.921875 → 711.375 (158.45 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 621.71875 → 780.171875 (158.45 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 621.71875 → 780.171875 (158.45 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "modify",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 6: "    - link \\"Modifier\\":" → "    - button \\"Modifier\\""',
      ],
    },
    {
      cause: "phrase",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 8: "  - text: Phrase de correspondance, à retrouver dans l\'e-mail {variable} Si l\'e-mail porte une autre phrase, ne saisissez pas le code. Code à 6 chiffres" → "  - region \\"Phrase de correspondance, à retrouver dans l\'e-mail\\":"',
        'N1 main: aria line 9: null → "    - paragraph: Phrase de correspondance, à retrouver dans l\'e-mail"',
        "N1 main: aria line 9: null → \"    - paragraph: Vérifiez qu'elle est identique dans l'e-mail reçu. Si elle est différente, ne saisissez pas le code.\"",
        'N1 main: aria line 9: null → "    - paragraph: {variable}"',
        'N1 main: aria line 9: null → "  - text: Code à 6 chiffres"',
        'N1 zones: banner | main → banner | main | region "Phrase de correspondance, à retrouver dans l\'e-mail"',
        "N2 E11.4-S04[0] <div> height: 97.078125 → 115.671875 (18.59 px > 1 px)",
        "N2 E11.4-S04[0] <div> tag: div → section",
      ],
    },
    {
      cause: "countdown",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 12: "  - text: Nouveau code possible dans 41 s" → null',
      ],
    },
    {
      cause: "address",
      widths: [768, 1280, 1440],
      lines: [
        "N2 E11.4-S03[0] <p> height: 24.796875 → 49.59375 (24.80 px > 1 px)",
      ],
    },
    {
      cause: "action",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.4-S12[0] <button> border-bottom-left-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-bottom-right-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-top-left-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-top-right-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> column-gap: normal → 4px",
        "N2 E11.4-S12[0] <button> row-gap: normal → 4px",
        "N2 E11.4-S12[0] <button> stacking: static/auto → relative/auto",
        "N2 E11.4-S12[0] <button> text-align: start → center",
      ],
    },
    {
      cause: "stack",
      widths: [375],
      lines: ["N2 E11.4-S01[0] <p> column-gap: 12px → 4px"],
    },
    {
      cause: "shadow",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.4-S09[0] <button> box-shadow: color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px",
      ],
    },
  ]),
  "E11.4:code-erreur": entryDeviations([
    {
      cause: "language",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → "  - link \\"English\\":"',
        'N1 header: aria line 5: null → "    - /url: {variable}"',
      ],
    },
    {
      cause: "sent",
      widths: [375],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons: circle-alert → info,circle-alert",
        "N2 E11.4-S04[0] <div> y: 253.078125 → 393.828125 (140.75 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 406.953125 → 566.296875 (159.34 px > 1 px)",
        "N2 E11.4-S07[0] <p> y: 475.546875 → 634.890625 (159.34 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 505.234375 → 664.578125 (159.34 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 572.609375 → 731.953125 (159.34 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 641.40625 → 800.75 (159.34 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 671.09375 → 830.4375 (159.34 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "sent",
      widths: [768],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons: circle-alert → info,circle-alert",
        "N2 E11.4-S04[0] <div> y: 253.28125 → 393.140625 (139.86 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 407.15625 → 565.609375 (158.45 px > 1 px)",
        "N2 E11.4-S07[0] <p> y: 477.546875 → 636 (158.45 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 507.234375 → 665.6875 (158.45 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 574.609375 → 733.0625 (158.45 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 643.40625 → 801.859375 (158.45 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 643.40625 → 801.859375 (158.45 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "sent",
      widths: [1280, 1440],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons: circle-alert → info,circle-alert",
        "N2 E11.4-S04[0] <div> y: 261.28125 → 401.140625 (139.86 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 415.15625 → 573.609375 (158.45 px > 1 px)",
        "N2 E11.4-S07[0] <p> y: 485.546875 → 644 (158.45 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 515.234375 → 673.6875 (158.45 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 582.609375 → 741.0625 (158.45 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 651.40625 → 809.859375 (158.45 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 651.40625 → 809.859375 (158.45 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "modify",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 6: "    - link \\"Modifier\\":" → "    - button \\"Modifier\\""',
      ],
    },
    {
      cause: "phrase",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 9: null → "    - paragraph: Phrase de correspondance, à retrouver dans l\'e-mail"',
        "N1 main: aria line 9: null → \"    - paragraph: Vérifiez qu'elle est identique dans l'e-mail reçu. Si elle est différente, ne saisissez pas le code.\"",
        'N1 main: aria line 9: null → "    - paragraph: {variable}"',
        'N1 main: aria line 9: null → "  - text: Code à 6 chiffres"',
        'N1 zones: banner | main → banner | main | region "Phrase de correspondance, à retrouver dans l\'e-mail"',
        "N2 E11.4-S04[0] <div> height: 97.078125 → 115.671875 (18.59 px > 1 px)",
        "N2 E11.4-S04[0] <div> tag: div → section",
      ],
    },
    {
      cause: "boxes",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 8: "  - text: Phrase de correspondance, à retrouver dans l\'e-mail {variable} Si l\'e-mail porte une autre phrase, ne saisissez pas le code. Code à 6 chiffres 1 2 3 4 6 5" → "  - region \\"Phrase de correspondance, à retrouver dans l\'e-mail\\":"',
      ],
    },
    {
      cause: "codeAlert",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 10: "  - paragraph:" → "  - alert:"',
        'N1 main: aria line 11: "    - text: Ce code est incorrect. Il vous reste 4 essais." → "    - paragraph: Ce code est incorrect. Il vous reste 4 essais."',
      ],
    },
    {
      cause: "countdown",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 14: "  - text: Nouveau code possible dans 41 s" → null',
      ],
    },
    {
      cause: "address",
      widths: [768, 1280, 1440],
      lines: [
        "N2 E11.4-S03[0] <p> height: 24.796875 → 49.59375 (24.80 px > 1 px)",
      ],
    },
    {
      cause: "action",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.4-S12[0] <button> border-bottom-left-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-bottom-right-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-top-left-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-top-right-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> column-gap: normal → 4px",
        "N2 E11.4-S12[0] <button> row-gap: normal → 4px",
        "N2 E11.4-S12[0] <button> stacking: static/auto → relative/auto",
        "N2 E11.4-S12[0] <button> text-align: start → center",
      ],
    },
    {
      cause: "stack",
      widths: [375],
      lines: [
        "N2 E11.4-S01[0] <p> column-gap: 12px → 4px",
        "N2 E11.4-S01[0] <p> height: 21.6875 → 47.375 (25.69 px > 1 px)",
        "N2 E11.4-S02[0] <h1> y: 140.484375 → 166.171875 (25.69 px > 1 px)",
        "N2 E11.4-S03[0] <p> y: 179.484375 → 205.171875 (25.69 px > 1 px)",
      ],
    },
    {
      cause: "shadow",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.4-S09[0] <button> box-shadow: color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px",
      ],
    },
  ]),
  "E11.4:code-aide": entryDeviations([
    {
      cause: "language",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → "  - link \\"English\\":"',
        'N1 header: aria line 5: null → "    - /url: {variable}"',
      ],
    },
    {
      cause: "sent",
      widths: [375],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons:  → info",
        "N2 E11.4-S04[0] <div> y: 253.078125 → 393.828125 (140.75 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 406.953125 → 566.296875 (159.34 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 475.546875 → 634.890625 (159.34 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 542.921875 → 702.265625 (159.34 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 611.71875 → 771.0625 (159.34 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 641.40625 → 800.75 (159.34 px > 1 px)",
        "N2 E11.4-S13[0] <div> y: 687.09375 → 846.4375 (159.34 px > 1 px)",
        "N2 E11.4-S14[0] <input> y: 935.8125 → 1116.84375 (181.03 px > 1 px)",
        "N2 E11.4-S15[0] <textarea> y: 1032.609375 → 1213.640625 (181.03 px > 1 px)",
        "N2 E11.4-S16[0] <button> y: 1168.609375 → 1349.640625 (181.03 px > 1 px)",
        "N2 E11.4-S17[0] <p> y: 1231.40625 → 1412.4375 (181.03 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "sent",
      widths: [768],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons:  → info",
        "N2 E11.4-S04[0] <div> y: 253.28125 → 393.140625 (139.86 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 407.15625 → 565.609375 (158.45 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 477.546875 → 636 (158.45 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 544.921875 → 703.375 (158.45 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 613.71875 → 772.171875 (158.45 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 613.71875 → 772.171875 (158.45 px > 1 px)",
        "N2 E11.4-S13[0] <div> y: 659.40625 → 817.859375 (158.45 px > 1 px)",
        "N2 E11.4-S14[0] <input> y: 908.125 → 1088.265625 (180.14 px > 1 px)",
        "N2 E11.4-S15[0] <textarea> y: 1004.921875 → 1185.0625 (180.14 px > 1 px)",
        "N2 E11.4-S16[0] <button> y: 1140.921875 → 1321.0625 (180.14 px > 1 px)",
        "N2 E11.4-S17[0] <p> y: 1203.71875 → 1383.859375 (180.14 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "sent",
      widths: [1280, 1440],
      lines: [
        'N1 main: aria line 7: "      - /url: {variable}" → "  - status: Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d\'être envoyé. Vérifiez aussi vos indésirables."',
        "N1 main: icons:  → info",
        "N2 E11.4-S04[0] <div> y: 261.28125 → 401.140625 (139.86 px > 1 px)",
        "N2 E11.4-S05[0] <div> y: 415.15625 → 573.609375 (158.45 px > 1 px)",
        "N2 E11.4-S08[0] <p> y: 485.546875 → 644 (158.45 px > 1 px)",
        "N2 E11.4-S09[0] <button> y: 552.921875 → 711.375 (158.45 px > 1 px)",
        "N2 E11.4-S10[0] <span> y: 621.71875 → 780.171875 (158.45 px > 1 px)",
        "N2 E11.4-S12[0] <button> y: 621.71875 → 780.171875 (158.45 px > 1 px)",
        "N2 E11.4-S13[0] <div> y: 667.40625 → 825.859375 (158.45 px > 1 px)",
        "N2 E11.4-S14[0] <input> y: 916.125 → 1096.265625 (180.14 px > 1 px)",
        "N2 E11.4-S15[0] <textarea> y: 1012.921875 → 1193.0625 (180.14 px > 1 px)",
        "N2 E11.4-S16[0] <button> y: 1148.921875 → 1329.0625 (180.14 px > 1 px)",
        "N2 E11.4-S17[0] <p> y: 1211.71875 → 1391.859375 (180.14 px > 1 px)",
        "N3 main: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "modify",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 6: "    - link \\"Modifier\\":" → "    - button \\"Modifier\\""',
      ],
    },
    {
      cause: "phrase",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 8: "  - text: Phrase de correspondance, à retrouver dans l\'e-mail {variable} Si l\'e-mail porte une autre phrase, ne saisissez pas le code. Code à 6 chiffres" → "  - region \\"Phrase de correspondance, à retrouver dans l\'e-mail\\":"',
        'N1 main: aria line 9: null → "    - paragraph: Phrase de correspondance, à retrouver dans l\'e-mail"',
        "N1 main: aria line 9: null → \"    - paragraph: Vérifiez qu'elle est identique dans l'e-mail reçu. Si elle est différente, ne saisissez pas le code.\"",
        'N1 main: aria line 9: null → "    - paragraph: {variable}"',
        'N1 main: aria line 9: null → "  - text: Code à 6 chiffres"',
        "N2 E11.4-S04[0] <div> height: 97.078125 → 115.671875 (18.59 px > 1 px)",
        "N2 E11.4-S04[0] <div> tag: div → section",
      ],
    },
    {
      cause: "countdown",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 12: "  - text: Nouveau code possible dans 41 s" → null',
      ],
    },
    {
      cause: "address",
      widths: [768, 1280, 1440],
      lines: [
        "N2 E11.4-S03[0] <p> height: 24.796875 → 49.59375 (24.80 px > 1 px)",
      ],
    },
    {
      cause: "action",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.4-S12[0] <button> border-bottom-left-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-bottom-right-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-top-left-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> border-top-right-radius: 0px → 12px",
        "N2 E11.4-S12[0] <button> column-gap: normal → 4px",
        "N2 E11.4-S12[0] <button> row-gap: normal → 4px",
        "N2 E11.4-S12[0] <button> stacking: static/auto → relative/auto",
        "N2 E11.4-S12[0] <button> text-align: start → center",
      ],
    },
    {
      cause: "panel",
      widths: [375],
      lines: [
        'N1 main: aria line 14: "  - paragraph: Vous ne recevez pas le code ?" → "  - region \\"Vous ne recevez pas le code ?\\":"',
        'N1 main: aria line 15: "  - list:" → "    - heading \\"Vous ne recevez pas le code ?\\" [level=2]"',
        'N1 main: aria line 16: "    - listitem: Regardez vos courriers indésirables et les onglets « Promotions » ou « Notifications »." → "    - list:"',
        'N1 main: aria line 17: "    - listitem:" → "      - listitem: Regardez vos courriers indésirables et les onglets « Promotions » ou « Notifications »."',
        'N1 main: aria line 18: "      - text: L\'adresse est-elle exacte ? {variable} ·" → "      - listitem:"',
        'N1 main: aria line 19: "      - link \\"Corriger mon adresse\\":" → "        - text: L\'adresse est-elle exacte ? {variable}"',
        'N1 main: aria line 20: "        - /url: {variable}" → "        - button \\"Corriger mon adresse\\""',
        'N1 main: aria line 21: "    - listitem: \\"Toujours rien au bout de 2 minutes : signalez-le à l\'équipe INFLUX.\\"" → "      - listitem: \\"Toujours rien au bout de 2 minutes : signalez-le à l\'équipe INFLUX.\\""',
        'N1 main: aria line 22: "  - text: Une autre adresse e-mail, où vous répondre" → "    - text: Une autre adresse e-mail, où vous répondre"',
        'N1 main: aria line 23: "  - textbox \\"Une autre adresse e-mail, où vous répondre\\"" → "    - textbox \\"Une autre adresse e-mail, où vous répondre\\""',
        'N1 main: aria line 24: "  - text: Précisions (facultatif)" → "    - text: Précisions (facultatif, 500 caractères au plus)"',
        'N1 main: aria line 25: "  - textbox \\"Précisions (facultatif)\\"" → "    - textbox \\"Précisions (facultatif, 500 caractères au plus)\\""',
        'N1 main: aria line 26: "  - button \\"Signaler que je ne reçois pas le code\\"" → "    - button \\"Signaler que je ne reçois pas le code\\""',
        'N1 main: aria line 27: "  - paragraph: Un commercial INFLUX vous répondra à cette autre adresse. Ce formulaire ne donne jamais accès à un compte et ne délivre aucun code." → "    - paragraph: Un commercial INFLUX vous répondra à cette autre adresse. Ce formulaire ne donne jamais accès à un compte et ne délivre aucun code."',
        'N1 zones: banner | main → banner | main | region "Phrase de correspondance, à retrouver dans l\'e-mail" | region "Vous ne recevez pas le code ?"',
        "N2 E11.4-S13[0] <div> height: 600.09375 → 621.78125 (21.69 px > 1 px)",
        "N2 E11.4-S13[0] <div> tag: div → section",
      ],
    },
    {
      cause: "panel",
      widths: [768, 1280, 1440],
      lines: [
        'N1 main: aria line 14: "  - paragraph: Vous ne recevez pas le code ?" → "  - region \\"Vous ne recevez pas le code ?\\":"',
        'N1 main: aria line 15: "  - list:" → "    - heading \\"Vous ne recevez pas le code ?\\" [level=2]"',
        'N1 main: aria line 16: "    - listitem: Regardez vos courriers indésirables et les onglets « Promotions » ou « Notifications »." → "    - list:"',
        'N1 main: aria line 17: "    - listitem:" → "      - listitem: Regardez vos courriers indésirables et les onglets « Promotions » ou « Notifications »."',
        'N1 main: aria line 18: "      - text: L\'adresse est-elle exacte ? {variable} ·" → "      - listitem:"',
        'N1 main: aria line 19: "      - link \\"Corriger mon adresse\\":" → "        - text: L\'adresse est-elle exacte ? {variable}"',
        'N1 main: aria line 20: "        - /url: {variable}" → "        - button \\"Corriger mon adresse\\""',
        'N1 main: aria line 21: "    - listitem: \\"Toujours rien au bout de 2 minutes : signalez-le à l\'équipe INFLUX.\\"" → "      - listitem: \\"Toujours rien au bout de 2 minutes : signalez-le à l\'équipe INFLUX.\\""',
        'N1 main: aria line 22: "  - text: Une autre adresse e-mail, où vous répondre" → "    - text: Une autre adresse e-mail, où vous répondre"',
        'N1 main: aria line 23: "  - textbox \\"Une autre adresse e-mail, où vous répondre\\"" → "    - textbox \\"Une autre adresse e-mail, où vous répondre\\""',
        'N1 main: aria line 24: "  - text: Précisions (facultatif)" → "    - text: Précisions (facultatif, 500 caractères au plus)"',
        'N1 main: aria line 25: "  - textbox \\"Précisions (facultatif)\\"" → "    - textbox \\"Précisions (facultatif, 500 caractères au plus)\\""',
        'N1 main: aria line 26: "  - button \\"Signaler que je ne reçois pas le code\\"" → "    - button \\"Signaler que je ne reçois pas le code\\""',
        'N1 main: aria line 27: "  - paragraph: Un commercial INFLUX vous répondra à cette autre adresse. Ce formulaire ne donne jamais accès à un compte et ne délivre aucun code." → "    - paragraph: Un commercial INFLUX vous répondra à cette autre adresse. Ce formulaire ne donne jamais accès à un compte et ne délivre aucun code."',
        'N1 zones: banner | main → banner | main | region "Phrase de correspondance, à retrouver dans l\'e-mail" | region "Vous ne recevez pas le code ?"',
        "N2 E11.4-S13[0] <div> height: 581.5 → 603.1875 (21.69 px > 1 px)",
        "N2 E11.4-S13[0] <div> tag: div → section",
      ],
    },
    {
      cause: "stack",
      widths: [375],
      lines: [
        "N2 E11.4-S01[0] <p> column-gap: 12px → 4px",
        "N2 E11.4-S01[0] <p> height: 21.6875 → 47.375 (25.69 px > 1 px)",
        "N2 E11.4-S02[0] <h1> y: 140.484375 → 166.171875 (25.69 px > 1 px)",
        "N2 E11.4-S03[0] <p> y: 179.484375 → 205.171875 (25.69 px > 1 px)",
      ],
    },
    {
      cause: "shadow",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.4-S09[0] <button> box-shadow: color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px",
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
