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
  // RUE-04, the details and the other role (E11.5 to E11.7).
  meta: {
    id: "D1",
    line: "04",
    why: "RUE-P E11-Q18: « Changer » (the door) stays in the meta line after the verified address, and the address is a mailbox of the run, longer than the mockup's (RUE-03-D7): the line wraps, the head is taller by it",
  },
  brandFields: {
    id: "D2",
    line: "04",
    why: "RUE-P E11-Q15 (05 RG11, RG22): a brand is asked neither the status nor the 18 years that the mockup draws; its body is `advertiserSignupBodySchema`, strict (RUE-T2)",
  },
  summary: {
    id: "D3",
    line: "04",
    why: "C20 (RUE-P E11-Q21): the summary is a group named by its title, which takes the focus after a refused submission; its title a paragraph inside it",
  },
  countries: {
    id: "D4",
    line: "04",
    why: "05 RG14 (E11.5-CA04): the list holds the 249 countries of ISO 3166-1, sorted in the language; the mockup draws three",
  },
  fieldMessages: {
    id: "D5",
    line: "04",
    why: "RUE-B E11-Q20, E11-Q7 (17 §3.5): each answer missing says it under its field or box (C19, tied by aria-describedby, aria-invalid), never the colour alone; the mockup marks the boxes in red only",
  },
  status: {
    id: "D6",
    line: "04",
    why: "C21 (RUB): the radios of the status are a `radiogroup` (the whole group marked invalid), its legend 8 px above the first choice",
  },
  consent: {
    id: "D7",
    line: "04",
    why: "RUE-P E11-Q16, RUE-S §2 (RG31, RG32, D63): the wording of the consent is the frozen `consent.*.label`, sent as proof; the mockup's rewording and its help are not taken (textes.md), the box is taller by it",
  },
  heardFrom: {
    id: "D8",
    line: "04",
    why: "E11-Q19 (05 RG120): the six answers of the contract, « Un commercial INFLUX » included, in the order of the contract",
  },
  select: {
    id: "D9",
    line: "04",
    why: "C18 (RUB): a list is the native `select` of the spaces (SingleChoiceField draws the same), its arrow the browser's and not an icon, its line height the browser's; the icons of the screen are those of C19 under each answer missing",
  },
  input: {
    id: "D10",
    line: "04",
    why: "C18 (RUB): the outline of a field is drawn by `outline` at rest (transparent), so that its focus ring takes no layout",
  },
  roleActions: {
    id: "D11",
    line: "04",
    why: "RUE-P, RUE-S E11-Q22, RUE-A §4: the two actions of E11.7 are buttons: the space leaves the journey by `router.replace` with the focus owed to its h1 (arrival.ts), « Utiliser une autre adresse » signs out first; same words, same look",
  },
  noticeLanguage: {
    id: "D12",
    line: "04",
    why: "17 §3 « Changement de langue »: a notice that ends the journey offers no other language (languagePageOf), the head draws the brand alone and is lower by the pill",
  },
  flow: {
    id: "D13",
    line: "04",
    why: "The lines under a difference above move by what it adds or takes away (the meta line, the fields of a brand, the messages, the consent); the zone of N3 follows",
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

/**
 * The countries of the list of screen 3 in French (05 RG14), in the order of the application (RUE-04-D4), as Chromium
 * names them; the mockup's three are Belgique, France and Suisse.
 */
const COUNTRY_NAMES_FR: readonly string[] = [
  "Afghanistan",
  "Afrique du Sud",
  "Albanie",
  "Algérie",
  "Allemagne",
  "Andorre",
  "Angola",
  "Anguilla",
  "Antarctique",
  "Antigua-et-Barbuda",
  "Arabie saoudite",
  "Argentine",
  "Arménie",
  "Aruba",
  "Australie",
  "Autriche",
  "Azerbaïdjan",
  "Bahamas",
  "Bahreïn",
  "Bangladesh",
  "Barbade",
  "Belgique",
  "Belize",
  "Bénin",
  "Bermudes",
  "Bhoutan",
  "Biélorussie",
  "Bolivie",
  "Bosnie-Herzégovine",
  "Botswana",
  "Brésil",
  "Brunei",
  "Bulgarie",
  "Burkina Faso",
  "Burundi",
  "Cambodge",
  "Cameroun",
  "Canada",
  "Cap-Vert",
  "Chili",
  "Chine",
  "Chypre",
  "Colombie",
  "Comores",
  "Congo-Brazzaville",
  "Congo-Kinshasa",
  "Corée du Nord",
  "Corée du Sud",
  "Costa Rica",
  "Côte d’Ivoire",
  "Croatie",
  "Cuba",
  "Curaçao",
  "Danemark",
  "Djibouti",
  "Dominique",
  "Égypte",
  "Émirats arabes unis",
  "Équateur",
  "Érythrée",
  "Espagne",
  "Estonie",
  "Eswatini",
  "État de la Cité du Vatican",
  "États-Unis",
  "Éthiopie",
  "Fidji",
  "Finlande",
  "France",
  "Gabon",
  "Gambie",
  "Géorgie",
  "Géorgie du Sud-et-les Îles Sandwich du Sud",
  "Ghana",
  "Gibraltar",
  "Grèce",
  "Grenade",
  "Groenland",
  "Guadeloupe",
  "Guam",
  "Guatemala",
  "Guernesey",
  "Guinée",
  "Guinée équatoriale",
  "Guinée-Bissau",
  "Guyana",
  "Guyane française",
  "Haïti",
  "Honduras",
  "Hong Kong",
  "Hongrie",
  "Île Bouvet",
  "Île Christmas",
  "Île de Man",
  "Île Norfolk",
  "Îles Åland",
  "Îles Caïmans",
  "Îles Cocos",
  "Îles Cook",
  "Îles Féroé",
  "Îles Heard-et-MacDonald",
  "Îles Malouines (Îles Falkland)",
  "Îles Mariannes du Nord",
  "Îles Marshall",
  "Îles mineures éloignées des États-Unis",
  "Îles Pitcairn",
  "Îles Salomon",
  "Îles Turques-et-Caïques",
  "Îles Vierges britanniques",
  "Îles Vierges des États-Unis",
  "Inde",
  "Indonésie",
  "Irak",
  "Iran",
  "Irlande",
  "Islande",
  "Israël",
  "Italie",
  "Jamaïque",
  "Japon",
  "Jersey",
  "Jordanie",
  "Kazakhstan",
  "Kenya",
  "Kirghizstan",
  "Kiribati",
  "Koweït",
  "La Réunion",
  "Laos",
  "Lesotho",
  "Lettonie",
  "Liban",
  "Liberia",
  "Libye",
  "Liechtenstein",
  "Lituanie",
  "Luxembourg",
  "Macao",
  "Macédoine du Nord",
  "Madagascar",
  "Malaisie",
  "Malawi",
  "Maldives",
  "Mali",
  "Malte",
  "Maroc",
  "Martinique",
  "Maurice",
  "Mauritanie",
  "Mayotte",
  "Mexique",
  "Micronésie",
  "Moldavie",
  "Monaco",
  "Mongolie",
  "Monténégro",
  "Montserrat",
  "Mozambique",
  "Myanmar (Birmanie)",
  "Namibie",
  "Nauru",
  "Népal",
  "Nicaragua",
  "Niger",
  "Nigeria",
  "Niue",
  "Norvège",
  "Nouvelle-Calédonie",
  "Nouvelle-Zélande",
  "Oman",
  "Ouganda",
  "Ouzbékistan",
  "Pakistan",
  "Palaos",
  "Palestine",
  "Panama",
  "Papouasie-Nouvelle-Guinée",
  "Paraguay",
  "Pays-Bas",
  "Pays-Bas caribéens",
  "Pérou",
  "Philippines",
  "Pologne",
  "Polynésie française",
  "Porto Rico",
  "Portugal",
  "Qatar",
  "République centrafricaine",
  "République dominicaine",
  "Roumanie",
  "Royaume-Uni",
  "Russie",
  "Rwanda",
  "Sahara occidental",
  "Saint-Barthélemy",
  "Saint-Christophe-et-Niévès",
  "Saint-Marin",
  "Saint-Martin",
  "Saint-Martin (partie néerlandaise)",
  "Saint-Pierre-et-Miquelon",
  "Saint-Vincent-et-les Grenadines",
  "Sainte-Hélène",
  "Sainte-Lucie",
  "Salvador",
  "Samoa",
  "Samoa américaines",
  "Sao Tomé-et-Principe",
  "Sénégal",
  "Serbie",
  "Seychelles",
  "Sierra Leone",
  "Singapour",
  "Slovaquie",
  "Slovénie",
  "Somalie",
  "Soudan",
  "Soudan du Sud",
  "Sri Lanka",
  "Suède",
  "Suisse",
  "Suriname",
  "Svalbard et Jan Mayen",
  "Syrie",
  "Tadjikistan",
  "Taïwan",
  "Tanzanie",
  "Tchad",
  "Tchéquie",
  "Terres australes françaises",
  "Territoire britannique de l’océan Indien",
  "Thaïlande",
  "Timor oriental",
  "Togo",
  "Tokelau",
  "Tonga",
  "Trinité-et-Tobago",
  "Tunisie",
  "Turkménistan",
  "Turquie",
  "Tuvalu",
  "Ukraine",
  "Uruguay",
  "Vanuatu",
  "Venezuela",
  "Viêt Nam",
  "Wallis-et-Futuna",
  "Yémen",
  "Zambie",
  "Zimbabwe",
];

/**
 * The N1 lines of the countries the mockup does not list: each lands after the mockup's line of the nearest of its
 * three before it (`lines`: before Belgique, then after it, after France, after Suisse). On the creator's screen, the
 * first two after Suisse pair with the two lines of the mockup's message, listed with it.
 */
function countryOptionLines(screen: "E11.5" | "E11.6"): string[] {
  const lines = screen === "E11.5" ? [14, 15, 16, 17] : [24, 25, 26, 29];
  const anchors = ["Belgique", "France", "Suisse"];
  let bucket = 0;
  let afterSwitzerland = 0;
  return COUNTRY_NAMES_FR.flatMap((name) => {
    if (anchors.includes(name)) {
      bucket += 1;
      return [];
    }
    if (bucket === 3) {
      afterSwitzerland += 1;
      if (screen === "E11.6" && afterSwitzerland <= 2) return [];
    }
    return [aria("main", lines[bucket] ?? 0, null, `      - option "${name}"`)];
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
  // RUE-05 (E01.1): the first visit of a brand; the differences are the lines the tool wrote, grouped by cause.
  "E01.1:marque-neuve": [
    {
      id: "RUE-05-D1",
      widths: [375],
      lines: [
        "N2 E01.1-S01[0] <h1> y: 88 → 104 (16.00 px > 1 px)",
        "N2 E01.1-S02[0] <h2> width: 343 → 199.890625 (143.11 px > 1 px)",
        "N2 E01.1-S02[0] <h2> y: 147.59375 → 179.59375 (32.00 px > 1 px)",
      ],
      why: "C02 (RUB): the head of a page is a flex column with a 16 px padding above and below its title, and the title sits in a row at the width of its text; the mockup's head has neither",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D2",
      widths: [768],
      lines: [
        "N2 E01.1-S01[0] <h1> width: 712.40625 → 83.890625 (628.52 px > 1 px)",
        "N2 E01.1-S01[0] <h1> y: 96.84375 → 112.84375 (16.00 px > 1 px)",
        "N2 E01.1-S02[0] <h2> width: 712.40625 → 199.890625 (512.52 px > 1 px)",
        "N2 E01.1-S02[0] <h2> y: 156.4375 → 188.4375 (32.00 px > 1 px)",
      ],
      why: "C02 (RUB): the head of a page is a flex column with a 16 px padding above and below its title, and the title sits in a row at the width of its text; the mockup's head has neither",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D3",
      widths: [1280],
      lines: [
        "N2 E01.1-S01[0] <h1> width: 768 → 97.875 (670.13 px > 1 px)",
        "N2 E01.1-S01[0] <h1> y: 44.390625 → 60.390625 (16.00 px > 1 px)",
        "N2 E01.1-S02[0] <h2> width: 768 → 199.890625 (568.11 px > 1 px)",
        "N2 E01.1-S02[0] <h2> y: 124.578125 → 156.578125 (32.00 px > 1 px)",
      ],
      why: "C02 (RUB): the head of a page is a flex column with a 16 px padding above and below its title, and the title sits in a row at the width of its text; the mockup's head has neither",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D4",
      widths: [1440],
      lines: [
        "N2 E01.1-S01[0] <h1> width: 768 → 97.875 (670.13 px > 1 px)",
        "N2 E01.1-S01[0] <h1> y: 47.984375 → 63.984375 (16.00 px > 1 px)",
        "N2 E01.1-S02[0] <h2> width: 768 → 199.890625 (568.11 px > 1 px)",
        "N2 E01.1-S02[0] <h2> y: 128.171875 → 160.171875 (32.00 px > 1 px)",
      ],
      why: "C02 (RUB): the head of a page is a flex column with a 16 px padding above and below its title, and the title sits in a row at the width of its text; the mockup's head has neither",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D5",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 guide: aria line 11: "    - listitem:" → "    - listitem: Verrouillée Faire valider votre profil Après le profil complet. Il est ensuite examiné par l\'équipe INFLUX."',
        'N1 guide: aria line 12: "      - text: Faire valider votre profil Après le profil complet. Examen par l\'équipe INFLUX sous 8 heures ouvrées." → null',
        'N1 guide: aria line 13: "    - listitem:" → null',
        'N1 guide: aria line 14: "      - text: Préparer votre première campagne Possible dès maintenant. Le brouillon s\'enregistre au fur et à mesure ; il part en validation une fois votre profil publié." → null',
        'N1 guide: aria line 15: "      - link \\"Créer un brouillon\\":" → null',
        'N1 guide: aria line 16: "        - /url: {variable}" → null',
        'N1 guide: aria line 18: "      - text: Rechercher des créateurs Après la validation de votre profil." → "      - text: À faire Préparer votre première campagne Possible dès maintenant. Le brouillon s\'enregistre au fur et à mesure ; il part en validation une fois votre profil publié."',
        'N1 guide: aria line 19: null → "      - button \\"Créer un brouillon\\""',
        'N1 guide: aria line 19: null → "    - listitem: Verrouillée Rechercher des créateurs Après la validation de votre profil."',
        'N1 guide: aria line 5: "    - listitem:" → "    - listitem: Créer votre compte Fait"',
        'N1 guide: aria line 6: "      - text: Créer votre compte Fait" → null',
        'N1 guide: aria line 8: "      - text: \\"Compléter votre profil de marque 10 informations : secteur principal, taille d\'entreprise, marchés visés et 7 autres.\\"" → "      - text: \\"À faire Compléter votre profil de marque 10 informations : secteur principal, taille d\'entreprise, marchés visés et 7 autres.\\""',
      ],
      why: "E01-Q1, E01-Q16, RU-29 (RUE-P, RUE-B): each row says its state in words for a screen reader (« À faire », « Verrouillée »; C43 stateLabels), the review is said without the delay « 8 heures ouvrées » (no contract serves it), the first task is the account done; the mockup's rows have none of these words",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D6",
      widths: [375],
      lines: [
        "N2 E01.1-S06[0] <div> tag: div → svg",
        "N2 E01.1-S06[0] <div> y: 373.46875 → 421.46875 (48.00 px > 1 px)",
      ],
      why: "E01-Q16 (RUE-B): the bar of C43 is a decorative SVG whose width is an attribute (no inline style, CA22), the mockup's a div and a span; same height, same fill",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D7",
      widths: [768],
      lines: [
        "N2 E01.1-S06[0] <div> tag: div → svg",
        "N2 E01.1-S06[0] <div> y: 332.71875 → 380.71875 (48.00 px > 1 px)",
      ],
      why: "E01-Q16 (RUE-B): the bar of C43 is a decorative SVG whose width is an attribute (no inline style, CA22), the mockup's a div and a span; same height, same fill",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D8",
      widths: [1280],
      lines: [
        "N2 E01.1-S06[0] <div> tag: div → svg",
        "N2 E01.1-S06[0] <div> y: 324.859375 → 372.859375 (48.00 px > 1 px)",
      ],
      why: "E01-Q16 (RUE-B): the bar of C43 is a decorative SVG whose width is an attribute (no inline style, CA22), the mockup's a div and a span; same height, same fill",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D9",
      widths: [1440],
      lines: [
        "N2 E01.1-S06[0] <div> tag: div → svg",
        "N2 E01.1-S06[0] <div> y: 328.453125 → 376.453125 (48.00 px > 1 px)",
      ],
      why: "E01-Q16 (RUE-B): the bar of C43 is a decorative SVG whose width is an attribute (no inline style, CA22), the mockup's a div and a span; same height, same fill",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D10",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E01.1-S09[0] <a> box-shadow: color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px",
      ],
      why: "C10 (RUB): the glow of the primary button is written by Tailwind after its four reset layers (transparent): the same drawn shadow, another computed string (as RUE-02-D8)",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D11",
      widths: [375],
      lines: [
        "N2 E01.1-S12[0] <a> border-bottom-left-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-bottom-right-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-top-left-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-top-right-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> stacking: static/auto → relative/auto",
        "N2 E01.1-S12[0] <a> tag: a → button",
        "N2 E01.1-S12[0] <a> text-align: start → center",
        "N2 E01.1-S12[0] <a> width: 156.859375 → 160.859375 (4.00 px > 1 px)",
        "N2 E01.1-S12[0] <a> y: 872.75 → 904.75 (32.00 px > 1 px)",
      ],
      why: "E01.1-CA07 (D86): « Créer un brouillon » is a gesture (POST /v1/me/campaigns, busy, double click without effect), a button of C11 without href and not a link; same words, same look, a radius for its focus ring and a 44 px target by a pseudo-element",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D12",
      widths: [768],
      lines: [
        "N2 E01.1-S12[0] <a> border-bottom-left-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-bottom-right-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-top-left-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-top-right-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> stacking: static/auto → relative/auto",
        "N2 E01.1-S12[0] <a> tag: a → button",
        "N2 E01.1-S12[0] <a> text-align: start → center",
        "N2 E01.1-S12[0] <a> width: 156.859375 → 160.859375 (4.00 px > 1 px)",
        "N2 E01.1-S12[0] <a> x: 558.34375 → 554.34375 (4.00 px > 1 px)",
        "N2 E01.1-S12[0] <a> y: 656.9375 → 690.9375 (34.00 px > 1 px)",
      ],
      why: "E01.1-CA07 (D86): « Créer un brouillon » is a gesture (POST /v1/me/campaigns, busy, double click without effect), a button of C11 without href and not a link; same words, same look, a radius for its focus ring and a 44 px target by a pseudo-element",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D13",
      widths: [1280],
      lines: [
        "N2 E01.1-S12[0] <a> border-bottom-left-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-bottom-right-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-top-left-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-top-right-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> stacking: static/auto → relative/auto",
        "N2 E01.1-S12[0] <a> tag: a → button",
        "N2 E01.1-S12[0] <a> text-align: start → center",
        "N2 E01.1-S12[0] <a> width: 156.859375 → 160.859375 (4.00 px > 1 px)",
        "N2 E01.1-S12[0] <a> x: 877.328125 → 873.34375 (3.98 px > 1 px)",
        "N2 E01.1-S12[0] <a> y: 649.078125 → 683.078125 (34.00 px > 1 px)",
      ],
      why: "E01.1-CA07 (D86): « Créer un brouillon » is a gesture (POST /v1/me/campaigns, busy, double click without effect), a button of C11 without href and not a link; same words, same look, a radius for its focus ring and a 44 px target by a pseudo-element",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D14",
      widths: [1440],
      lines: [
        "N2 E01.1-S12[0] <a> border-bottom-left-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-bottom-right-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-top-left-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> border-top-right-radius: 0px → 12px",
        "N2 E01.1-S12[0] <a> stacking: static/auto → relative/auto",
        "N2 E01.1-S12[0] <a> tag: a → button",
        "N2 E01.1-S12[0] <a> text-align: start → center",
        "N2 E01.1-S12[0] <a> width: 156.859375 → 160.859375 (4.00 px > 1 px)",
        "N2 E01.1-S12[0] <a> x: 882.140625 → 878.140625 (4.00 px > 1 px)",
        "N2 E01.1-S12[0] <a> y: 652.671875 → 686.671875 (34.00 px > 1 px)",
      ],
      why: "E01.1-CA07 (D86): « Créer un brouillon » is a gesture (POST /v1/me/campaigns, busy, double click without effect), a button of C11 without href and not a link; same words, same look, a radius for its focus ring and a 44 px target by a pseudo-element",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D15",
      widths: [375],
      lines: [
        "N2 E01.1-S03[0] <p> y: 181.59375 → 229.59375 (48.00 px > 1 px)",
        "N2 E01.1-S04[0] <section> height: 728.453125 → 708.453125 (20.00 px > 1 px)",
        "N2 E01.1-S04[0] <section> y: 312.78125 → 360.78125 (48.00 px > 1 px)",
        "N2 E01.1-S05[0] <div> row-gap: 12px → 4px",
        "N2 E01.1-S05[0] <div> y: 337.78125 → 385.78125 (48.00 px > 1 px)",
        "N2 E01.1-S07[0] <li> height: 82.484375 → 78.484375 (4.00 px > 1 px)",
        "N2 E01.1-S07[0] <li> y: 395.46875 → 443.46875 (48.00 px > 1 px)",
        "N2 E01.1-S08[0] <li> height: 153.96875 → 149.96875 (4.00 px > 1 px)",
        "N2 E01.1-S08[0] <li> y: 477.953125 → 521.953125 (44.00 px > 1 px)",
        "N2 E01.1-S09[0] <a> y: 571.125 → 611.125 (40.00 px > 1 px)",
        "N2 E01.1-S10[0] <li> height: 105.171875 → 101.171875 (4.00 px > 1 px)",
        "N2 E01.1-S10[0] <li> y: 631.921875 → 671.921875 (40.00 px > 1 px)",
        "N2 E01.1-S11[0] <li> height: 195.65625 → 191.65625 (4.00 px > 1 px)",
        "N2 E01.1-S11[0] <li> y: 737.09375 → 773.09375 (36.00 px > 1 px)",
        "N2 E01.1-S13[0] <li> height: 83.484375 → 79.484375 (4.00 px > 1 px)",
        "N2 E01.1-S13[0] <li> y: 932.75 → 964.75 (32.00 px > 1 px)",
        "N3 content: beyond 0.5 % of the zone",
      ],
      why: "Consequence of RUE-05-D1 to D5: the rows of C43 are a wrapping line (no arbitrary grid column, CA22) with 4 px less of height by row, every box under the head 16 to 48 px lower, and the zone of N3 differs by the same boxes",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D16",
      widths: [768],
      lines: [
        "N2 E01.1-S03[0] <p> y: 190.4375 → 238.4375 (48.00 px > 1 px)",
        "N2 E01.1-S04[0] <section> height: 567.484375 → 547.484375 (20.00 px > 1 px)",
        "N2 E01.1-S04[0] <section> y: 272.03125 → 320.03125 (48.00 px > 1 px)",
        "N2 E01.1-S05[0] <div> row-gap: 12px → 4px",
        "N2 E01.1-S05[0] <div> y: 297.03125 → 345.03125 (48.00 px > 1 px)",
        "N2 E01.1-S07[0] <li> height: 82.484375 → 78.484375 (4.00 px > 1 px)",
        "N2 E01.1-S07[0] <li> y: 354.71875 → 402.71875 (48.00 px > 1 px)",
        "N2 E01.1-S08[0] <li> height: 105.171875 → 101.171875 (4.00 px > 1 px)",
        "N2 E01.1-S08[0] <li> y: 437.203125 → 481.203125 (44.00 px > 1 px)",
        "N2 E01.1-S09[0] <a> y: 467.890625 → 509.890625 (42.00 px > 1 px)",
        "N2 E01.1-S10[0] <li> height: 83.484375 → 79.484375 (4.00 px > 1 px)",
        "N2 E01.1-S10[0] <li> y: 542.375 → 582.375 (40.00 px > 1 px)",
        "N2 E01.1-S11[0] <li> height: 105.171875 → 101.171875 (4.00 px > 1 px)",
        "N2 E01.1-S11[0] <li> y: 625.859375 → 661.859375 (36.00 px > 1 px)",
        "N2 E01.1-S13[0] <li> height: 83.484375 → 79.484375 (4.00 px > 1 px)",
        "N2 E01.1-S13[0] <li> y: 731.03125 → 763.03125 (32.00 px > 1 px)",
        "N3 content: beyond 0.5 % of the zone",
      ],
      why: "Consequence of RUE-05-D1 to D5: the rows of C43 are a wrapping line (no arbitrary grid column, CA22) with 4 px less of height by row, every box under the head 16 to 48 px lower, and the zone of N3 differs by the same boxes",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D17",
      widths: [1280],
      lines: [
        "N2 E01.1-S03[0] <p> y: 158.578125 → 206.578125 (48.00 px > 1 px)",
        "N2 E01.1-S04[0] <section> height: 583.484375 → 563.484375 (20.00 px > 1 px)",
        "N2 E01.1-S04[0] <section> y: 256.171875 → 304.171875 (48.00 px > 1 px)",
        "N2 E01.1-S05[0] <div> row-gap: 12px → 4px",
        "N2 E01.1-S05[0] <div> y: 289.171875 → 337.171875 (48.00 px > 1 px)",
        "N2 E01.1-S07[0] <li> height: 82.484375 → 78.484375 (4.00 px > 1 px)",
        "N2 E01.1-S07[0] <li> y: 346.859375 → 394.859375 (48.00 px > 1 px)",
        "N2 E01.1-S08[0] <li> height: 105.171875 → 101.171875 (4.00 px > 1 px)",
        "N2 E01.1-S08[0] <li> y: 429.34375 → 473.34375 (44.00 px > 1 px)",
        "N2 E01.1-S09[0] <a> y: 460.03125 → 502.03125 (42.00 px > 1 px)",
        "N2 E01.1-S10[0] <li> height: 83.484375 → 79.484375 (4.00 px > 1 px)",
        "N2 E01.1-S10[0] <li> y: 534.515625 → 574.515625 (40.00 px > 1 px)",
        "N2 E01.1-S11[0] <li> height: 105.171875 → 101.171875 (4.00 px > 1 px)",
        "N2 E01.1-S11[0] <li> y: 618 → 654 (36.00 px > 1 px)",
        "N2 E01.1-S13[0] <li> height: 83.484375 → 79.484375 (4.00 px > 1 px)",
        "N2 E01.1-S13[0] <li> y: 723.171875 → 755.171875 (32.00 px > 1 px)",
        "N3 content: beyond 0.5 % of the zone",
      ],
      why: "Consequence of RUE-05-D1 to D5: the rows of C43 are a wrapping line (no arbitrary grid column, CA22) with 4 px less of height by row, every box under the head 16 to 48 px lower, and the zone of N3 differs by the same boxes",
      status: "submitted" as const,
    },
    {
      id: "RUE-05-D18",
      widths: [1440],
      lines: [
        "N2 E01.1-S03[0] <p> y: 162.171875 → 210.171875 (48.00 px > 1 px)",
        "N2 E01.1-S04[0] <section> height: 583.484375 → 563.484375 (20.00 px > 1 px)",
        "N2 E01.1-S04[0] <section> y: 259.765625 → 307.765625 (48.00 px > 1 px)",
        "N2 E01.1-S05[0] <div> row-gap: 12px → 4px",
        "N2 E01.1-S05[0] <div> y: 292.765625 → 340.765625 (48.00 px > 1 px)",
        "N2 E01.1-S07[0] <li> height: 82.484375 → 78.484375 (4.00 px > 1 px)",
        "N2 E01.1-S07[0] <li> y: 350.453125 → 398.453125 (48.00 px > 1 px)",
        "N2 E01.1-S08[0] <li> height: 105.171875 → 101.171875 (4.00 px > 1 px)",
        "N2 E01.1-S08[0] <li> y: 432.9375 → 476.9375 (44.00 px > 1 px)",
        "N2 E01.1-S09[0] <a> y: 463.625 → 505.625 (42.00 px > 1 px)",
        "N2 E01.1-S10[0] <li> height: 83.484375 → 79.484375 (4.00 px > 1 px)",
        "N2 E01.1-S10[0] <li> y: 538.109375 → 578.109375 (40.00 px > 1 px)",
        "N2 E01.1-S11[0] <li> height: 105.171875 → 101.171875 (4.00 px > 1 px)",
        "N2 E01.1-S11[0] <li> y: 621.59375 → 657.59375 (36.00 px > 1 px)",
        "N2 E01.1-S13[0] <li> height: 83.484375 → 79.484375 (4.00 px > 1 px)",
        "N2 E01.1-S13[0] <li> y: 726.765625 → 758.765625 (32.00 px > 1 px)",
        "N3 content: beyond 0.5 % of the zone",
      ],
      why: "Consequence of RUE-05-D1 to D5: the rows of C43 are a wrapping line (no arbitrary grid column, CA22) with 4 px less of height by row, every box under the head 16 to 48 px lower, and the zone of N3 differs by the same boxes",
      status: "submitted" as const,
    },
  ],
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
  "E11.5:infos-marque": entryDeviations([
    {
      cause: "language",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → "  - link \\"English\\":"',
        'N1 header: aria line 5: null → "    - /url: {variable}"',
      ],
    },
    {
      cause: "meta",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 3: "    - text: Étape 3 sur 3" → "    - text: Étape 3 sur 3 {variable}, adresse vérifiée"',
        'N1 main: aria line 4: "    - text: {variable}, adresse vérifiée" → "    - button \\"Changer\\""',
      ],
    },
    {
      cause: "meta",
      widths: [768, 1280, 1440],
      lines: [
        "N2 E11.5-S01[0] <p> height: 21.6875 → 65.0625 (43.38 px > 1 px)",
      ],
    },
    {
      cause: "meta",
      widths: [375],
      lines: ["N2 E11.5-S01[0] <p> height: 47.375 → 94.75 (47.38 px > 1 px)"],
    },
    {
      cause: "brandFields",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 23: "    - group \\"Vous vous inscrivez en tant que\\":" → null',
        'N1 main: aria line 24: "      - radio \\"Particulier\\"" → null',
        'N1 main: aria line 25: "      - text: Particulier" → null',
        'N1 main: aria line 26: "      - radio \\"Professionnel (société, entreprise individuelle, agence)\\" [checked]" → null',
        'N1 main: aria line 27: "      - text: Professionnel (société, entreprise individuelle, agence)" → null',
        'N1 main: aria line 29: "    - checkbox \\"Je certifie avoir 18 ans ou plus. Les personnes de moins de 18 ans ne peuvent pas utiliser INFLUX.\\"" → null',
        'N1 main: aria line 30: "    - text: Je certifie avoir 18 ans ou plus. Les personnes de moins de 18 ans ne peuvent pas utiliser INFLUX." → null',
      ],
    },
    {
      cause: "countries",
      widths: [375, 768, 1280, 1440],
      lines: [...countryOptionLines("E11.5")],
    },
    {
      cause: "consent",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 35: "    - checkbox \\"J\'accepte que mes coordonnées professionnelles soient enregistrées dans Brevo et Apollo.io, les outils d\'INFLUX, pour recevoir les e-mails commerciaux d\'INFLUX destinés aux marques et être contacté par un commercial. Vous pourrez retirer cet accord à tout moment depuis votre espace.\\"" → "    - separator"',
        "N1 main: aria line 36: \"    - text: J'accepte que mes coordonnées professionnelles soient enregistrées dans Brevo et Apollo.io, les outils d'INFLUX, pour recevoir les e-mails commerciaux d'INFLUX destinés aux marques et être contacté par un commercial. Vous pourrez retirer cet accord à tout moment depuis votre espace.\" → \"    - checkbox \\\"J'accepte que mes coordonnées professionnelles soient enregistrées dans Brevo et Apollo.io, les outils d'INFLUX, pour recevoir les e-mails commerciaux d'INFLUX destinés aux marques et être contacté à des fins de prospection commerciale. Cet accord est requis pour créer un compte ; je pourrai le retirer à tout moment depuis mon espace.\\\"\"",
        "N1 main: aria line 37: null → \"    - text: J'accepte que mes coordonnées professionnelles soient enregistrées dans Brevo et Apollo.io, les outils d'INFLUX, pour recevoir les e-mails commerciaux d'INFLUX destinés aux marques et être contacté à des fins de prospection commerciale. Cet accord est requis pour créer un compte ; je pourrai le retirer à tout moment depuis mon espace.\"",
      ],
    },
    {
      cause: "consent",
      widths: [768, 1280, 1440],
      lines: [
        "N2 E11.5-S12[0] <label> height: 136.875 → 139.984375 (3.11 px > 1 px)",
      ],
    },
    {
      cause: "consent",
      widths: [375],
      lines: [
        "N2 E11.5-S12[0] <label> height: 208.15625 → 214.375 (6.22 px > 1 px)",
      ],
    },
    {
      cause: "heardFrom",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 42: "    - option \\"Un événement\\"" → null',
        'N1 main: aria line 44: null → "    - option \\"Un commercial INFLUX\\""',
        'N1 main: aria line 44: null → "    - option \\"Un événement\\""',
      ],
    },
    {
      cause: "select",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N1 main: icons: circle-check,chevron-down,chevron-down → circle-check",
        "N2 E11.5-S06[0] <select> line-height: 24.8px → normal",
        "N2 E11.5-S06[0] <select> padding-right: 48px → 16px",
        "N2 E11.5-S13[0] <select> line-height: 24.8px → normal",
        "N2 E11.5-S13[0] <select> padding-right: 48px → 16px",
      ],
    },
    {
      cause: "input",
      widths: [375, 768, 1280, 1440],
      lines: ["N2 E11.5-S05[0] <input> outline-style: none → solid"],
    },
    {
      cause: "stack",
      widths: [375],
      lines: ["N2 E11.5-S01[0] <p> column-gap: 12px → 4px"],
    },
    {
      cause: "shadow",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.5-S14[0] <button> box-shadow: color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px",
      ],
    },
    {
      cause: "flow",
      widths: [375, 768, 1280, 1440],
      lines: ["N3 main: beyond 0.5 % of the zone"],
    },
    {
      cause: "flow",
      widths: [1280, 1440],
      lines: [
        "N2 E11.5-S02[0] <h1> y: 173.484375 → 216.859375 (43.38 px > 1 px)",
        "N2 E11.5-S03[0] <p> y: 212.484375 → 255.859375 (43.38 px > 1 px)",
        "N2 E11.5-S05[0] <input> y: 322.875 → 366.25 (43.38 px > 1 px)",
        "N2 E11.5-S06[0] <select> y: 445.359375 → 488.734375 (43.38 px > 1 px)",
        "N2 E11.5-S08[0] <span> y: 575.84375 → 611.21875 (35.38 px > 1 px)",
        "N2 E11.5-S11[0] <label> y: 911.921875 → 732.015625 (179.91 px > 1 px)",
        "N2 E11.5-S12[0] <label> y: 971.921875 → 809.015625 (162.91 px > 1 px)",
        "N2 E11.5-S13[0] <select> y: 1190.59375 → 1030.796875 (159.80 px > 1 px)",
        "N2 E11.5-S14[0] <button> y: 1262.59375 → 1102.796875 (159.80 px > 1 px)",
        "N2 E11.5-S15[0] <p> y: 1331.390625 → 1171.59375 (159.80 px > 1 px)",
      ],
    },
    {
      cause: "flow",
      widths: [375],
      lines: [
        "N2 E11.5-S02[0] <h1> y: 166.171875 → 213.546875 (47.38 px > 1 px)",
        "N2 E11.5-S03[0] <p> y: 205.171875 → 252.546875 (47.38 px > 1 px)",
        "N2 E11.5-S05[0] <input> y: 340.359375 → 387.734375 (47.38 px > 1 px)",
        "N2 E11.5-S06[0] <select> y: 484.53125 → 531.90625 (47.38 px > 1 px)",
        "N2 E11.5-S08[0] <span> y: 615.015625 → 654.390625 (39.38 px > 1 px)",
        "N2 E11.5-S11[0] <label> y: 994.375 → 775.1875 (219.19 px > 1 px)",
        "N2 E11.5-S12[0] <label> y: 1075.96875 → 873.78125 (202.19 px > 1 px)",
        "N2 E11.5-S13[0] <select> y: 1365.921875 → 1169.953125 (195.97 px > 1 px)",
        "N2 E11.5-S14[0] <button> y: 1437.921875 → 1241.953125 (195.97 px > 1 px)",
        "N2 E11.5-S15[0] <p> y: 1506.71875 → 1310.75 (195.97 px > 1 px)",
      ],
    },
    {
      cause: "flow",
      widths: [768],
      lines: [
        "N2 E11.5-S02[0] <h1> y: 165.484375 → 208.859375 (43.38 px > 1 px)",
        "N2 E11.5-S03[0] <p> y: 204.484375 → 247.859375 (43.38 px > 1 px)",
        "N2 E11.5-S05[0] <input> y: 314.875 → 358.25 (43.38 px > 1 px)",
        "N2 E11.5-S06[0] <select> y: 437.359375 → 480.734375 (43.38 px > 1 px)",
        "N2 E11.5-S08[0] <span> y: 567.84375 → 603.21875 (35.38 px > 1 px)",
        "N2 E11.5-S11[0] <label> y: 903.921875 → 724.015625 (179.91 px > 1 px)",
        "N2 E11.5-S12[0] <label> y: 963.921875 → 801.015625 (162.91 px > 1 px)",
        "N2 E11.5-S13[0] <select> y: 1182.59375 → 1022.796875 (159.80 px > 1 px)",
        "N2 E11.5-S14[0] <button> y: 1254.59375 → 1094.796875 (159.80 px > 1 px)",
        "N2 E11.5-S15[0] <p> y: 1323.390625 → 1163.59375 (159.80 px > 1 px)",
      ],
    },
  ]),
  "E11.6:infos-createur": entryDeviations([
    {
      cause: "language",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → "  - link \\"English\\":"',
        'N1 header: aria line 5: null → "    - /url: {variable}"',
      ],
    },
    {
      cause: "meta",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 3: "    - text: Étape 3 sur 3" → "    - text: Étape 3 sur 3 {variable}, adresse vérifiée"',
        'N1 main: aria line 4: "    - text: {variable}, adresse vérifiée" → "    - button \\"Changer\\""',
      ],
    },
    {
      cause: "meta",
      widths: [768, 1280, 1440],
      lines: [
        "N2 E11.6-S01[0] <p> height: 21.6875 → 65.0625 (43.38 px > 1 px)",
      ],
    },
    {
      cause: "meta",
      widths: [375],
      lines: ["N2 E11.6-S01[0] <p> height: 47.375 → 94.75 (47.38 px > 1 px)"],
    },
    {
      cause: "summary",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 10: "    - listitem:" → "      - listitem:"',
        'N1 main: aria line 11: "      - link \\"Votre pays\\":" → "        - link \\"Votre pays\\":"',
        'N1 main: aria line 12: "        - /url: {variable}" → "          - /url: {variable}"',
        'N1 main: aria line 13: "    - listitem:" → "      - listitem:"',
        'N1 main: aria line 14: "      - link \\"L\'attestation de 18 ans ou plus\\":" → "        - link \\"L\'attestation de 18 ans ou plus\\":"',
        'N1 main: aria line 15: "        - /url: {variable}" → "          - /url: {variable}"',
        'N1 main: aria line 16: "    - listitem:" → "      - listitem:"',
        'N1 main: aria line 17: "      - link \\"L\'accord pour l\'enregistrement de vos coordonnées\\":" → "        - link \\"L\'accord pour l\'enregistrement de vos coordonnées\\":"',
        'N1 main: aria line 18: "        - /url: {variable}" → "          - /url: {variable}"',
        'N1 main: aria line 7: "  - paragraph:" → "  - group \\"Il manque 3 réponses pour créer votre compte\\":"',
        'N1 main: aria line 8: "    - text: Il manque 3 réponses pour créer votre compte" → "    - paragraph: Il manque 3 réponses pour créer votre compte"',
        'N1 main: aria line 9: "  - list:" → "    - list:"',
      ],
    },
    {
      cause: "countries",
      widths: [375, 768, 1280, 1440],
      lines: [
        ...countryOptionLines("E11.6"),
        'N1 main: aria line 27: "    - paragraph:" → "      - option \\"Suriname\\""',
        'N1 main: aria line 28: "      - text: Choisissez votre pays." → "      - option \\"Svalbard et Jan Mayen\\""',
      ],
    },
    {
      cause: "fieldMessages",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 29: null → "    - paragraph: Choisissez votre pays."',
        'N1 main: aria line 41: "    - checkbox \\"Je certifie avoir 18 ans ou plus. Les personnes de moins de 18 ans ne peuvent pas utiliser INFLUX.\\"" → "    - checkbox \\"Je certifie avoir 18 ans ou plus. Les personnes de moins de 18 ans ne peuvent pas utiliser INFLUX.\\" [invalid]"',
        'N1 main: aria line 43: null → "    - paragraph: Vous devez certifier avoir 18 ans ou plus pour créer un compte créateur."',
        'N1 main: aria line 49: null → "    - paragraph: Pour créer votre compte, vous devez accepter que vos coordonnées soient enregistrées dans nos outils Brevo et Apollo.io. Vous pourrez retirer cet accord à tout moment depuis votre espace."',
      ],
    },
    {
      cause: "status",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 35: "    - group \\"Vous vous inscrivez en tant que\\":" → "    - radiogroup \\"Vous vous inscrivez en tant que\\":"',
      ],
    },
    {
      cause: "status",
      widths: [768, 1280, 1440],
      lines: [
        "N2 E11.6-S04[0] <fieldset> height: 120.796875 → 128.796875 (8.00 px > 1 px)",
      ],
    },
    {
      cause: "status",
      widths: [375],
      lines: [
        "N2 E11.6-S04[0] <fieldset> height: 142.390625 → 150.390625 (8.00 px > 1 px)",
      ],
    },
    {
      cause: "consent",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 47: "    - checkbox \\"J\'accepte que mes coordonnées soient enregistrées dans Brevo et Apollo.io, les outils d\'INFLUX, pour recevoir les e-mails commerciaux d\'INFLUX destinés aux créateurs et être contacté par un commercial. Vous pourrez retirer cet accord à tout moment depuis votre espace.\\"" → "    - separator"',
        "N1 main: aria line 48: \"    - text: J'accepte que mes coordonnées soient enregistrées dans Brevo et Apollo.io, les outils d'INFLUX, pour recevoir les e-mails commerciaux d'INFLUX destinés aux créateurs et être contacté par un commercial. Vous pourrez retirer cet accord à tout moment depuis votre espace.\" → \"    - checkbox \\\"J'accepte que mes coordonnées soient enregistrées dans Brevo et Apollo.io, les outils d'INFLUX, pour recevoir les e-mails commerciaux d'INFLUX destinés aux créateurs et être contacté à des fins de prospection commerciale. Cet accord est requis pour créer un compte ; je pourrai le retirer à tout moment depuis mon espace.\\\" [invalid]\"",
        "N1 main: aria line 49: null → \"    - text: J'accepte que mes coordonnées soient enregistrées dans Brevo et Apollo.io, les outils d'INFLUX, pour recevoir les e-mails commerciaux d'INFLUX destinés aux créateurs et être contacté à des fins de prospection commerciale. Cet accord est requis pour créer un compte ; je pourrai le retirer à tout moment depuis mon espace.\"",
      ],
    },
    {
      cause: "consent",
      widths: [768, 1280, 1440],
      lines: [
        "N2 E11.6-S08[0] <label> height: 112.078125 → 139.984375 (27.91 px > 1 px)",
      ],
    },
    {
      cause: "consent",
      widths: [375],
      lines: [
        "N2 E11.6-S08[0] <label> height: 183.359375 → 214.375 (31.02 px > 1 px)",
      ],
    },
    {
      cause: "heardFrom",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 54: "    - option \\"Un événement\\"" → null',
        'N1 main: aria line 56: null → "    - option \\"Un commercial INFLUX\\""',
        'N1 main: aria line 56: null → "    - option \\"Un événement\\""',
      ],
    },
    {
      cause: "select",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N1 main: icons: circle-check,circle-alert,chevron-down,circle-alert,chevron-down → circle-check,circle-alert,circle-alert,circle-alert,circle-alert",
        "N2 E11.6-S02[0] <select> line-height: 24.8px → normal",
        "N2 E11.6-S02[0] <select> padding-right: 48px → 15px",
      ],
    },
    {
      cause: "stack",
      widths: [375],
      lines: ["N2 E11.6-S01[0] <p> column-gap: 12px → 4px"],
    },
    {
      cause: "shadow",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.6-S09[0] <button> box-shadow: color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px",
      ],
    },
    {
      cause: "flow",
      widths: [375, 768, 1280, 1440],
      lines: ["N3 main: beyond 0.5 % of the zone"],
    },
    {
      cause: "flow",
      widths: [1280, 1440],
      lines: [
        "N2 E11.6-S02[0] <select> y: 521.75 → 614.734375 (92.98 px > 1 px)",
        "N2 E11.6-S03[0] <span> y: 681.921875 → 766.90625 (84.98 px > 1 px)",
        "N2 E11.6-S04[0] <fieldset> y: 741.921875 → 826.90625 (84.98 px > 1 px)",
        "N2 E11.6-S06[0] <label> y: 939.515625 → 1032.5 (92.98 px > 1 px)",
        "N2 E11.6-S07[0] <label> y: 1018 → 1140.671875 (122.67 px > 1 px)",
        "N2 E11.6-S08[0] <label> y: 1078 → 1217.671875 (139.67 px > 1 px)",
        "N2 E11.6-S09[0] <button> y: 1343.875 → 1584.515625 (240.64 px > 1 px)",
      ],
    },
    {
      cause: "flow",
      widths: [375],
      lines: [
        "N2 E11.6-S02[0] <select> y: 610.515625 → 678.703125 (68.19 px > 1 px)",
        "N2 E11.6-S03[0] <span> y: 770.6875 → 830.875 (60.19 px > 1 px)",
        "N2 E11.6-S04[0] <fieldset> y: 830.6875 → 890.875 (60.19 px > 1 px)",
        "N2 E11.6-S06[0] <label> y: 1049.875 → 1118.0625 (68.19 px > 1 px)",
        "N2 E11.6-S07[0] <label> y: 1150.046875 → 1269.609375 (119.56 px > 1 px)",
        "N2 E11.6-S08[0] <label> y: 1231.640625 → 1368.203125 (136.56 px > 1 px)",
        "N2 E11.6-S09[0] <button> y: 1568.796875 → 1831.125 (262.33 px > 1 px)",
      ],
    },
    {
      cause: "flow",
      widths: [768],
      lines: [
        "N2 E11.6-S02[0] <select> y: 513.75 → 606.734375 (92.98 px > 1 px)",
        "N2 E11.6-S03[0] <span> y: 673.921875 → 758.90625 (84.98 px > 1 px)",
        "N2 E11.6-S04[0] <fieldset> y: 733.921875 → 818.90625 (84.98 px > 1 px)",
        "N2 E11.6-S06[0] <label> y: 931.515625 → 1024.5 (92.98 px > 1 px)",
        "N2 E11.6-S07[0] <label> y: 1010 → 1132.671875 (122.67 px > 1 px)",
        "N2 E11.6-S08[0] <label> y: 1070 → 1209.671875 (139.67 px > 1 px)",
        "N2 E11.6-S09[0] <button> y: 1335.875 → 1576.515625 (240.64 px > 1 px)",
      ],
    },
  ]),
  "E11.7:autre-role": entryDeviations([
    {
      cause: "noticeLanguage",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 header: aria line 4: "  - button \\"English\\"" → null',
        "N3 header: beyond 0.5 % of the zone",
      ],
    },
    {
      cause: "roleActions",
      widths: [375, 768, 1280, 1440],
      lines: [
        'N1 main: aria line 5: "  - link \\"Accéder à mon espace marque\\":" → "  - button \\"Accéder à mon espace marque\\""',
        'N1 main: aria line 6: "    - /url: {variable}" → "  - button \\"Utiliser une autre adresse\\""',
        'N1 main: aria line 7: "  - link \\"Utiliser une autre adresse\\":" → null',
        'N1 main: aria line 8: "    - /url: {variable}" → null',
        "N2 E11.7-S04[0] <a> tag: a → button",
        "N2 E11.7-S05[0] <a> tag: a → button",
      ],
    },
    {
      cause: "stack",
      widths: [375],
      lines: ["N2 E11.7-S01[0] <p> column-gap: 12px → 4px"],
    },
    {
      cause: "shadow",
      widths: [375, 768, 1280, 1440],
      lines: [
        "N2 E11.7-S04[0] <a> box-shadow: color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px → rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, color(srgb 0.113725 0.839216 0.541176 / 0.25) 0px 4px 14px 0px",
      ],
    },
    {
      cause: "flow",
      widths: [375, 768, 1280, 1440],
      lines: ["N3 main: beyond 0.5 % of the zone"],
    },
    {
      cause: "flow",
      widths: [1280, 1440],
      lines: [
        "N2 E11.7-S01[0] <p> y: 143.796875 → 141 (2.80 px > 1 px)",
        "N2 E11.7-S02[0] <h1> y: 173.484375 → 170.6875 (2.80 px > 1 px)",
        "N2 E11.7-S03[0] <div> y: 228.484375 → 225.6875 (2.80 px > 1 px)",
        "N2 E11.7-S04[0] <a> y: 343.546875 → 340.75 (2.80 px > 1 px)",
        "N2 E11.7-S05[0] <a> y: 400.34375 → 397.546875 (2.80 px > 1 px)",
      ],
    },
    {
      cause: "flow",
      widths: [375],
      lines: [
        "N2 E11.7-S01[0] <p> y: 110.796875 → 108 (2.80 px > 1 px)",
        "N2 E11.7-S02[0] <h1> y: 140.484375 → 137.6875 (2.80 px > 1 px)",
        "N2 E11.7-S03[0] <div> y: 195.484375 → 192.6875 (2.80 px > 1 px)",
        "N2 E11.7-S04[0] <a> y: 332.234375 → 329.4375 (2.80 px > 1 px)",
        "N2 E11.7-S05[0] <a> y: 389.03125 → 386.234375 (2.80 px > 1 px)",
      ],
    },
    {
      cause: "flow",
      widths: [768],
      lines: [
        "N2 E11.7-S01[0] <p> y: 135.796875 → 133 (2.80 px > 1 px)",
        "N2 E11.7-S02[0] <h1> y: 165.484375 → 162.6875 (2.80 px > 1 px)",
        "N2 E11.7-S03[0] <div> y: 220.484375 → 217.6875 (2.80 px > 1 px)",
        "N2 E11.7-S04[0] <a> y: 335.546875 → 332.75 (2.80 px > 1 px)",
        "N2 E11.7-S05[0] <a> y: 392.34375 → 389.546875 (2.80 px > 1 px)",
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
