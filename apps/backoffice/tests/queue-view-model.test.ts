// The list of a queue in words and in the address bar (docs/mvp/15 RG27 C2 C5, RG28, RG32, RG33,
// RG119, RG121; 17b §2.2; L2C-16): pure functions of src/components/queue-view-model.ts, without a
// browser. The server says what is overdue and who holds what; these only word and gather. Then what
// draws a list (RUC-T3; 22-refonte-ux-ui/02b C58 and C63, 02a C30 and C32), rendered on the server:
// the keyboard, the focus and the pinned column are looked at in apps/web/e2e.
import { readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  QueueCounters,
  QueueEntryRow,
} from "@influx/contracts/backoffice-queues";
import {
  addressOf,
  chipText,
  chipWords,
  counterWords,
  dueWords,
  durationWords,
  emptyWords,
  escalatedCount,
  filtersOf,
  lockWords,
  pagingOf,
  policyLine,
  searchBodyOf,
  rowStateOf,
  shortcutOf,
  steppedIndex,
  type OwnFilter,
} from "../src/components/queue-view-model";
import { fileRowsOf } from "../src/components/home-view";
import { QueueFilterBar } from "../src/components/QueueFilterBar";
import { BatchBar } from "../src/components/ui/BatchBar";
import {
  DenseTable,
  type DenseTableProps,
} from "../src/components/ui/DenseTable";
import { Pager } from "../src/components/ui/Pager";
import { messages } from "../src/messages/fr";

const OWN: readonly OwnFilter[] = [
  {
    key: "kind",
    label: "Origine",
    options: [
      { value: "submission", label: "Première soumission" },
      { value: "revision", label: "Modification" },
    ],
  },
];
const AS_OF = "2026-11-04T10:00:00.000Z";
const PERSON = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";

function reader(address: string): (name: string) => string | null {
  const search = new URLSearchParams(address);
  return (name) => search.get(name);
}

type Facts = Pick<
  QueueEntryRow,
  "overdue" | "claim" | "slaDueAt" | "escalateAt"
>;

function row(changes: Partial<Facts> = {}): Facts {
  return {
    overdue: false,
    slaDueAt: "2026-11-04T12:05:00.000Z",
    escalateAt: null,
    claim: {
      holder: null,
      claimedAt: null,
      claimExpiresAt: null,
      heldByCaller: false,
    },
    ...changes,
  };
}

const COUNTERS: QueueCounters = {
  queue: "profiles_advertiser",
  pending: 7,
  oldestCreatedAt: "2026-11-04T07:50:00.000Z",
  overdue: 2,
  unclaimed: 1,
  lastDecidedAt: "2026-11-04T09:48:00.000Z",
  policy: {
    decisionMinutes: 480,
    claimTargetMinutes: 240,
    escalateAfterMinutes: 960,
    businessHours: true,
  },
};

describe("RG121: the filters the address bar may carry", () => {
  it("keeps the valid common filters and those of the queue, nothing else", () => {
    expect(
      filtersOf(
        reader(
          "overdue=true&holder=free&owner=none&alert=true&kind=revision&x=1",
        ),
        OWN,
      ),
    ).toEqual({
      overdue: "true",
      holder: "free",
      owner: "none",
      alert: "true",
      kind: "revision",
    });
  });

  it("drops a value the screen does not know, and keeps a colleague named by identifier", () => {
    expect(
      filtersOf(
        reader(
          `overdue=yes&holder=everyone&owner=${PERSON}&kind=other&alert=false`,
        ),
        OWN,
      ),
    ).toEqual({ owner: PERSON });
    expect(filtersOf(reader(`holder=${PERSON}`), OWN)).toEqual({
      holder: PERSON,
    });
    expect(filtersOf(reader("holder=me"), OWN)).toEqual({ holder: "me" });
  });

  it("writes the address back with codes only, the bare path when no filter is active", () => {
    expect(addressOf("/files/profils-marque", {})).toBe(
      "/files/profils-marque",
    );
    expect(
      addressOf("/files/profils-marque", { overdue: "true", kind: "revision" }),
    ).toBe("/files/profils-marque?overdue=true&kind=revision");
  });

  it("carries the period as days and the page as a number and a cursor, in the address (L2C 18c)", () => {
    expect(
      filtersOf(reader("from=2026-11-01&to=2026-11-05&kind=revision"), OWN),
    ).toEqual({ from: "2026-11-01", to: "2026-11-05", kind: "revision" });
    expect(filtersOf(reader("from=yesterday&to=2026-11-5"), OWN)).toEqual({});
    expect(chipWords("to", "2026-11-05", OWN)).toEqual({
      name: messages.queueList.periodTo,
      value: "05/11/2026",
    });
    expect(pagingOf(reader("page=3&cursor=AbC_-9"))).toEqual({
      page: 3,
      cursor: "AbC_-9",
    });
    expect(pagingOf(reader("page=12&cursor=x"))).toEqual({
      page: 12,
      cursor: "x",
    });
    // a number alone, a cursor alone, page 1 or 0, a malformed value: the first page
    for (const query of [
      "page=3",
      "cursor=abc",
      "page=1&cursor=abc",
      "page=0&cursor=abc",
      "page=2x&cursor=abc",
      "page=2&cursor=a%3Ab",
      `page=2&cursor=${"a".repeat(301)}`,
    ]) {
      expect(pagingOf(reader(query)), query).toEqual({
        page: 1,
        cursor: null,
      });
    }
    expect(
      addressOf(
        "/files/profils-marque",
        { kind: "revision", from: "2026-11-01" },
        { page: 2, cursor: "AbC" },
      ),
    ).toBe(
      "/files/profils-marque?kind=revision&from=2026-11-01&page=2&cursor=AbC",
    );
  });

  it("sends the filters, the period as instants and the cursor in a body, never the days (L2C 18c)", () => {
    expect(
      searchBodyOf(
        { overdue: "true", from: "2026-11-01", to: "2026-11-05" },
        { from: "2026-10-31T23:00:00.000Z", to: "2026-11-05T22:59:59.999Z" },
        { page: 2, cursor: "AbC" },
        50,
      ),
    ).toEqual({
      overdue: "true",
      from: "2026-10-31T23:00:00.000Z",
      to: "2026-11-05T22:59:59.999Z",
      cursor: "AbC",
      limit: 50,
    });
    expect(searchBodyOf({}, {}, { page: 1, cursor: null }, 50)).toEqual({
      limit: 50,
    });
  });

  it("says each active filter in words, for its chip (17b §4.2)", () => {
    expect(chipWords("overdue", "true", OWN)).toEqual({
      name: messages.queueList.overdueOnly,
      value: "",
    });
    expect(chipText(messages.queueList.overdueOnly, "")).toBe(
      messages.queueList.overdueOnly,
    );
    const words = chipWords("kind", "revision", OWN);
    expect(chipText(words.name, words.value)).toBe("Origine : Modification");
    expect(chipWords("holder", PERSON, OWN).value).toBe(
      messages.queueList.holderOther,
    );
  });
});

describe("17b §2.2: the durations, the counters and the empty state", () => {
  it("words a duration in minutes, hours, then days from 48 h, never negative", () => {
    expect(durationWords(0)).toBe("0 min");
    expect(durationWords(12)).toBe("12 min");
    expect(durationWords(60)).toBe("1 h");
    expect(durationWords(192)).toBe("3 h 12");
    expect(durationWords(125)).toBe("2 h 05");
    expect(durationWords(26 * 60)).toBe("26 h");
    expect(durationWords(3 * 24 * 60 + 4 * 60)).toBe("3 j 4 h");
    expect(durationWords(2 * 24 * 60)).toBe("2 j");
    expect(durationWords(-5)).toBe("0 min");
  });

  it("gives the head banner: volume, age of the oldest, overdue, unclaimed, from the database instant", () => {
    expect(counterWords(COUNTERS, AS_OF)).toEqual([
      "7 entrées en attente",
      "plus ancienne : 2 h 10",
      "hors délai : 2",
      "sans preneur : 1",
    ]);
    expect(
      counterWords(
        { ...COUNTERS, pending: 1, oldestCreatedAt: null },
        AS_OF,
      ).slice(0, 2),
    ).toEqual(["1 entrée en attente", "plus ancienne : —"]);
  });

  it("recalls the delay of the queue in clear, as data (RG38)", () => {
    expect(policyLine(COUNTERS)).toBe(
      "Délai de décision : 8 h ouvrées · Objectif de prise en charge : 4 h ouvrées",
    );
    expect(
      policyLine({
        ...COUNTERS,
        policy: {
          ...COUNTERS.policy,
          claimTargetMinutes: null,
          businessHours: false,
        },
      }),
    ).toBe("Délai de décision : 8 h en continu");
  });

  it("says how long ago the last entry was handled when the queue is empty (RG32), and nothing else when unknown", () => {
    expect(emptyWords(COUNTERS, AS_OF)).toBe(
      "Aucune entrée en attente — la dernière a été traitée il y a 12 min.",
    );
    expect(emptyWords({ ...COUNTERS, lastDecidedAt: null }, AS_OF)).toBe(
      messages.queueList.empty,
    );
    expect(emptyWords(null, AS_OF)).toBe(messages.queueList.empty);
  });

  it("E04.1-T05: gives the line of a queue in « Files », « vide » apart, and counts the entries past the threshold of age (RG7)", () => {
    const { queue, lastDecidedAt, oldestCreatedAt, ...figures } = COUNTERS;
    const [line] = fileRowsOf({
      asOf: AS_OF,
      queues: [{ queue, lastDecidedAt, oldestCreatedAt, ...figures }],
      syncFailures: { brevo: 0, apollo: 0, oldestAt: null },
      dualControl: null,
      totals: { pending: 7, overdue: 2 },
    });
    expect(line).toMatchObject({
      name: "Profils marque à valider",
      pending: 7,
      oldest: "2 h 10",
      overdue: 2,
      unclaimed: 1,
    });
    const past = row({ overdue: true, escalateAt: "2026-11-04T09:00:00.000Z" });
    const before = row({
      overdue: true,
      escalateAt: "2026-11-04T11:00:00.000Z",
    });
    expect(
      escalatedCount({
        asOf: AS_OF,
        items: [past, before, row({ overdue: true })],
        nextCursor: null,
      }),
    ).toEqual({ count: 1, atLeast: false });
    expect(
      escalatedCount({ asOf: AS_OF, items: [past], nextCursor: "abc" }),
    ).toEqual({ count: 1, atLeast: true });
  });
});

describe("15 RG27, RG119: the state, the deadline and the lock of a row", () => {
  const holder = { accountId: PERSON, displayName: "Marie D." };
  const claimedAt = "2026-11-04T09:42:00.000Z";

  it("gives a row one state: overdue first, then held, else free", () => {
    expect(rowStateOf(row())).toBe("free");
    expect(rowStateOf(row({ overdue: true }))).toBe("overdue");
    expect(
      rowStateOf(
        row({
          claim: {
            holder,
            claimedAt,
            claimExpiresAt: AS_OF,
            heldByCaller: false,
          },
        }),
      ),
    ).toBe("held");
    expect(
      rowStateOf(
        row({
          overdue: true,
          claim: {
            holder: null,
            claimedAt,
            claimExpiresAt: AS_OF,
            heldByCaller: true,
          },
        }),
      ),
    ).toBe("overdue");
  });

  it("writes an overdue entry as such, with its duration; a late one is still a deadline (C5, C8)", () => {
    const late = dueWords(
      row({ overdue: true, slaDueAt: "2026-11-04T06:48:00.000Z" }),
      AS_OF,
    );
    expect(late.overdue).toBe(true);
    expect(late.text).toBe("HORS DÉLAI depuis 3 h 12");
    expect(dueWords(row(), AS_OF)).toMatchObject({
      overdue: false,
      text: "dans 2 h 05",
    });
  });

  it("names the holder of the lock and the hour, never an identifier (C2)", () => {
    expect(lockWords(row())).toBe("libre");
    const named = lockWords(
      row({
        claim: {
          holder,
          claimedAt,
          claimExpiresAt: claimedAt,
          heldByCaller: false,
        },
      }),
    );
    expect(named).toContain("Marie D. depuis ");
    expect(named).not.toContain(PERSON);
    expect(
      lockWords(
        row({
          claim: {
            holder,
            claimedAt,
            claimExpiresAt: claimedAt,
            heldByCaller: true,
          },
        }),
      ),
    ).toContain("Vous depuis ");
    expect(
      lockWords(
        row({
          claim: {
            holder: { accountId: PERSON, displayName: null },
            claimedAt: null,
            claimExpiresAt: null,
            heldByCaller: false,
          },
        }),
      ),
    ).toBe(messages.queueList.lockUnknown);
  });
});

describe("17b §2.2: the keys of the list", () => {
  const body = { tagName: "BODY", isContentEditable: false };
  const keys = (key: string, changes: object = {}) =>
    shortcutOf({
      key,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      target: body,
      ...changes,
    });

  it("reads ‹j›, ‹k› and ‹?› outside a field", () => {
    expect(keys("j")).toBe("next");
    expect(keys("k")).toBe("previous");
    expect(keys("?")).toBe("help");
    expect(keys("x")).toBeNull();
    expect(keys("Enter")).toBeNull();
  });

  it("never takes a key from a field, an editable text or a modified key", () => {
    for (const tagName of ["INPUT", "SELECT", "TEXTAREA"]) {
      expect(
        keys("j", { target: { tagName, isContentEditable: false } }),
      ).toBeNull();
    }
    expect(
      keys("j", { target: { tagName: "DIV", isContentEditable: true } }),
    ).toBeNull();
    expect(keys("j", { ctrlKey: true })).toBeNull();
    expect(keys("k", { metaKey: true })).toBeNull();
    expect(keys("?", { altKey: true })).toBeNull();
  });

  it("moves between the rows without leaving them, from the first one when none has the focus", () => {
    expect(steppedIndex("next", -1, 3)).toBe(0);
    expect(steppedIndex("previous", -1, 3)).toBe(0);
    expect(steppedIndex("next", 0, 3)).toBe(1);
    expect(steppedIndex("next", 2, 3)).toBe(2);
    expect(steppedIndex("previous", 2, 3)).toBe(1);
    expect(steppedIndex("previous", 0, 3)).toBe(0);
    expect(steppedIndex("next", 0, 0)).toBe(-1);
  });
});

// RUC-T3: what draws a list.
const render = (element: ReactElement) => renderToStaticMarkup(element);
const count = (markup: string, pattern: RegExp) =>
  [...markup.matchAll(pattern)].length;

const TABLE: DenseTableProps = {
  caption: "Entrées",
  state: "ready",
  columns: [
    {
      id: "state",
      label: "État",
      sort: { direction: "ascending", mark: " ▲" },
    },
    { id: "brand", label: "Marque" },
    { id: "completeness", label: "Complétude", align: "end" },
  ],
  rows: [
    {
      id: "one",
      href: "/files/une",
      linkLabel: "Ouvrir l’entrée de Une",
      cells: ["Hors délai", "Une", "80 %"],
      tone: "overdue",
      locked: true,
      note: "Alerte : marque semblable",
    },
    {
      id: "two",
      href: "/files/deux",
      linkLabel: "Ouvrir l’entrée de Deux",
      cells: ["Libre", "Deux", "72 %"],
    },
  ],
};

describe("RUC-T3: the dense table (C58)", () => {
  it("opens a row by its first cell, in one link the keyboard reaches, with the same target out of the tree in every other cell and no column to open it", () => {
    const markup = render(createElement(DenseTable, TABLE));
    expect(markup).toMatch(/role="region" aria-label="Entrées" tabindex="0"/);
    // one column per column given: nothing is added to open the entry, and no box without a mass action
    expect(count(markup, /<th scope="col"/g)).toBe(3);
    expect(markup).not.toContain('type="checkbox"');
    expect(count(markup, /data-entry-link=""/g)).toBe(2);
    expect(markup).toMatch(
      /<a href="\/files\/une" aria-label="Ouvrir l’entrée de Une" data-row-link="" data-entry-link="" class="[^"]*after:absolute after:inset-0">Hors délai<\/a>/,
    );
    expect(
      count(
        markup,
        /<a href="\/files\/(?:une|deux)" tabindex="-1" aria-hidden="true" data-row-link="" class="absolute inset-0"><\/a>/g,
      ),
    ).toBe(4);
    // the sort is said and drawn; a number is to the right, in tabular figures
    expect(markup).toMatch(
      /aria-sort="ascending"[^>]*>État<span aria-hidden="true"> ▲<\/span>/,
    );
    expect(markup).toMatch(/<th [^>]*text-right[^>]*>Complétude</);
    expect(markup).toMatch(
      /<td class="[^"]*text-right tabular-nums[^"]*">80 %/,
    );
    // the first column is pinned (two rows and the line of the alert, under its row)
    expect(count(markup, /<td class="[^"]*sticky left-0[^"]*"/g)).toBe(3);
    expect(markup).toMatch(
      /<tr data-row-note="">.*Alerte : marque semblable<\/td><\/tr>/,
    );
  });

  it("never says the state of a row by a colour: an overdue, held row is drawn as the others, without zebra; a box only where a mass action exists", () => {
    const markup = render(createElement(DenseTable, TABLE));
    expect(markup).toContain('data-tone="overdue" data-locked=""');
    const rowClassLists = [...markup.matchAll(/<tr class="([^"]*)"/g)].map(
      (match) => match[1],
    );
    expect(rowClassLists).toHaveLength(2);
    expect(rowClassLists[0]).toBe(rowClassLists[1]);
    expect(markup).not.toMatch(/(?:odd|even):/);
    const selectable = render(
      createElement(DenseTable, {
        ...TABLE,
        selectable: true,
        selected: ["two"],
        selectColumnLabel: "Sélection",
        rows: TABLE.rows.map((row) => ({ ...row, selectLabel: row.id })),
      }),
    );
    expect(count(selectable, /type="checkbox"/g)).toBe(2);
    expect(selectable).toMatch(/aria-label="two"[^>]*checked=""/);
  });

  it("draws five rows of a fixed height while it loads, and what the screen says instead of a table when empty, filtered to nothing or failed", () => {
    const loading = render(
      createElement(DenseTable, { ...TABLE, state: "loading", rows: [] }),
    );
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toMatch(/<table [^>]*aria-hidden="true"/);
    expect(count(loading, /<tr>/g)).toBe(5);
    expect(loading).not.toContain("animate-");
    for (const state of ["empty", "filtered", "error"] as const) {
      const markup = render(
        createElement(DenseTable, {
          ...TABLE,
          state,
          rows: [],
          message: createElement("p", null, "Rien à montrer."),
        }),
      );
      expect(markup).toContain('data-dense-table="' + state + '"');
      expect(markup).toContain("<p>Rien à montrer.</p>");
      expect(markup).not.toContain("<table");
    }
  });
});

describe("RUC-T3: the filters of a queue (C30, 15 RG33)", () => {
  const t = messages.queueList;
  const bar = (
    filters: Record<string, string>,
    own: readonly OwnFilter[] = OWN,
  ) =>
    render(
      createElement(QueueFilterBar, {
        filters,
        own,
        onChange: () => {},
        onReset: () => {},
      }),
    );
  const pressed = (state: boolean) =>
    new RegExp(
      'aria-pressed="' + state + '"[^>]*>' + t.overdueOnly + "</button>",
    );

  it("keeps the common filters in the order of RG33, then those of the queue after a separator, each choice saying the name of its filter, and the period as two days typed", () => {
    const markup = bar({});
    const named = (name: string) => 'aria-label="' + name + '"';
    const order = [
      named(t.filters),
      t.overdueOnly,
      named(t.holder),
      named(t.owner),
      named(t.alert),
      'role="separator"',
      named(t.ownFilters),
      named("Origine"),
      ">" + t.period + "</legend>",
    ].map((text) => markup.indexOf(text));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(markup).toMatch(pressed(false));
    expect(markup).toContain(
      ">" +
        t.chip(t.holder, t.all) +
        '</option><option value="free">' +
        t.chip(t.holder, t.holderOptions.free) +
        "</option>",
    );
    expect(markup).not.toMatch(/type="(?:date|checkbox)"/);
    const dates = [...markup.matchAll(/<input [^>]*queue-period-[^>]*>/g)];
    expect(dates).toHaveLength(2);
    for (const [input] of dates) {
      expect(input).toContain('type="text"');
      expect(input).toContain('placeholder="' + t.periodPlaceholder + '"');
    }
    // no filter of its own: no separator and no second bar; nothing active: no chip, no reset
    const bare = bar({}, []);
    expect(bare).not.toContain('role="separator"');
    expect(bare).not.toContain(t.ownFilters);
    expect(bare).not.toContain(t.chipsLabel);
    expect(bare).not.toContain(t.reset);
  });

  it("makes each active filter a pill that its cross retires, with « Réinitialiser », and shows the day of the address as it is typed", () => {
    const markup = bar({ overdue: "true", from: "2026-11-04" });
    expect(markup).toMatch(pressed(true));
    expect(markup).toContain('aria-label="' + t.chipsLabel + '"');
    for (const chip of [t.overdueOnly, t.chip(t.periodFrom, "04/11/2026")]) {
      expect(markup).toContain('aria-label="' + t.chipRemove(chip) + '"');
    }
    expect(markup).toContain('value="04/11/2026"');
    expect(markup).toContain(">" + t.reset + "</button>");
  });
});

describe("RUC-T3: the foot of a list (C32) and the bar of a mass action (C63)", () => {
  const pager = (props: { hasNext: boolean; total?: string }) =>
    render(
      createElement(Pager, {
        kind: "cursor",
        hasPrevious: false,
        onPrevious: () => {},
        onNext: () => {},
        summary: messages.queueList.page(1),
        label: messages.queueList.pagination,
        previousLabel: messages.queueList.pagePrevious,
        nextLabel: messages.queueList.pageNext,
        ...props,
      }),
    );

  it("says « Page n » in a group that is no nav, never « n/m » without a served total and never « charger plus »; without a neighbour, the line alone when a total is given, else nothing", () => {
    const next = pager({ hasNext: true });
    expect(next).toMatch(/role="group" aria-label="Pages de la file"/);
    expect(next).not.toContain("<nav");
    expect(next).toContain("<span>Page 1</span>");
    expect(next).not.toMatch(/Page 1 ?\//);
    expect(pager({ hasNext: false })).toBe("");
    const alone = pager({ hasNext: false, total: "2 entrées" });
    expect(alone).toContain("<span>Page 1</span><span>2 entrées</span>");
    expect(alone).not.toContain("<button");
    // the template of the lists pages by its two buttons: no scroll is watched, nothing is appended
    const template = readFileSync(
      new URL("../src/components/QueueTemplate.tsx", import.meta.url),
      "utf8",
    );
    expect(template).toContain("<Pager");
    expect(template).not.toMatch(/IntersectionObserver|onScroll|<nav/);
    expect(JSON.stringify(Object.values(messages.queueList))).not.toMatch(
      /charger plus|voir plus/i,
    );
  });

  it("counts the selection, holds its one action while nothing is selected, says the cap in words and announces its report in a region that is there before", () => {
    const batch = (selected: number, report?: string) =>
      render(
        createElement(BatchBar, {
          label: "Action sur la sélection",
          count: selected,
          max: 50,
          countLabel: selected + " sélectionnés",
          capLabel: "Plafond atteint",
          action: { label: "Rejouer", busyLabel: "Rejeu…", onRun: () => {} },
          report,
        }),
      );
    const none = batch(0);
    const described = /aria-describedby="([^"]+)"/.exec(none)?.[1] ?? "";
    expect(none).toContain(
      '<span id="' + described + '">0 sélectionnés</span>',
    );
    expect(none).toMatch(/aria-disabled="true"/);
    expect(none).toMatch(/<p role="status" class="[^"]*"><\/p>/);
    expect(none).not.toContain("Plafond atteint");
    expect(batch(3)).not.toContain('aria-disabled="true"');
    expect(batch(50)).toContain("Plafond atteint");
    expect(batch(0, "3 rejoués")).toMatch(
      /<p role="status" class="[^"]*">3 rejoués<\/p>/,
    );
  });
});
