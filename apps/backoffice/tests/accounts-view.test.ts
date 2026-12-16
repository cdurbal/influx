// The list of the registered members in words and in the address bar (docs/mvp/05 RG97 to RG100; 15 RG34, RG121; E16.2;
// jalons/ruj/modele-po.md E16-Q08, E16-Q11, E16-Q15; modele-secu.md §4; RUJ-T6): pure functions of
// src/components/accounts-view.ts, without a browser, then the bar rendered on the server. The server says what is
// synchronised and which name an answer may carry; these only word. No address is ever worded here, and no term.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  AccountRow,
  SyncStatus,
} from "@influx/contracts/backoffice-accounts";
import { AccountsFilterBar } from "../src/components/AccountsFilterBar";
import {
  accountFilterLists,
  accountFiltersOf,
  causeWords,
  consentOf,
  countLineOf,
  isFailuresView,
  memberOf,
  roleOf,
  signupDay,
  syncOf,
  withDestinationRule,
} from "../src/components/accounts-view";
import { messages } from "../src/messages/fr";

const t = messages.accounts;
const LISTS = accountFilterLists();

function reader(address: string): (name: string) => string | null {
  const params = new URLSearchParams(address);
  return (name) => params.get(name);
}

function status(changes: Partial<SyncStatus> = {}): SyncStatus {
  return {
    state: "synced",
    nature: "success",
    cause: "synced",
    setting: null,
    retryAt: null,
    lastAttemptAt: null,
    ...changes,
  };
}

describe("E16.2-T03, E16.2-CA04: the filters of the address bar (05 RG97, RG121)", () => {
  it("keeps the codes the bar offers and the two days of the period, and drops anything else", () => {
    expect(
      accountFiltersOf(
        reader(
          "role=creator&country=BE&language=fr&declaredStatus=business&consent=withdrawn&syncState=failed&syncDestination=apollo&from=2026-11-01&to=2026-11-05",
        ),
        LISTS,
      ),
    ).toEqual({
      role: "creator",
      country: "BE",
      language: "fr",
      declaredStatus: "business",
      consent: "withdrawn",
      syncState: "failed",
      syncDestination: "apollo",
      from: "2026-11-01",
      to: "2026-11-05",
    });
    expect(
      accountFiltersOf(
        reader("role=admin&country=ZZ&language=de&consent=maybe&from=hier&q=a"),
        LISTS,
      ),
    ).toEqual({});
  });

  it("keeps a destination only with a state: the contract refuses it otherwise", () => {
    expect(accountFiltersOf(reader("syncDestination=brevo"), LISTS)).toEqual(
      {},
    );
    expect(
      withDestinationRule({ syncDestination: "brevo", role: "creator" }),
    ).toEqual({ role: "creator" });
    expect(
      withDestinationRule({ syncState: "skipped", syncDestination: "brevo" }),
    ).toEqual({ syncState: "skipped", syncDestination: "brevo" });
  });

  it("offers the lists of the mockup in its order, then the synchronisation and its destination (RU-26)", () => {
    expect(LISTS.map((list) => list.label)).toEqual([
      "Rôle",
      "Pays",
      "Langue",
      "Statut déclaré",
      "Consentement",
      "Synchronisation",
      "Destination",
    ]);
    expect(isFailuresView({ syncState: "failed" })).toBe(true);
    expect(isFailuresView({ syncState: "skipped" })).toBe(false);
    expect(isFailuresView({})).toBe(false);
  });
});

describe("E16.2-T01, RUJ-T6, E16.2-CA07, E16.2-CA08: the cells (E16.2-S07 to S11)", () => {
  const row = (
    changes: Partial<Pick<AccountRow, "publicName" | "status">> = {},
  ) => ({ publicName: "Maison Azur", status: "active" as const, ...changes });

  it("names a row by its public name, or says it has no profile, and says an account that is not active in words", () => {
    expect(memberOf(row(), false)).toEqual({
      name: "Maison Azur",
      mention: null,
      label: "Maison Azur",
    });
    expect(memberOf(row({ publicName: null }), false).name).toBe("Sans profil");
    expect(memberOf(row({ status: "suspended" }), false)).toMatchObject({
      mention: "suspendu",
      label: "Maison Azur — suspendu",
    });
    expect(memberOf(row({ status: "deleted" }), false).mention).toBe(
      "supprimé",
    );
  });

  it("names nobody in an answer searched by address, whatever name the row carries (S-2)", () => {
    expect(memberOf(row({ publicName: "Maison Azur" }), true)).toEqual({
      name: "Ouvrir la fiche",
      mention: null,
      label: "Ouvrir la fiche",
    });
    expect(
      memberOf(row({ publicName: null, status: "deleted" }), true),
    ).toEqual({
      name: "Ouvrir la fiche",
      mention: "supprimé",
      label: "Ouvrir la fiche — supprimé",
    });
  });

  it("writes the role and the declared status, the consent and the day", () => {
    expect(roleOf({ role: "advertiser", declaredStatus: "business" })).toEqual({
      role: "Marque",
      declared: "professionnel",
    });
    expect(roleOf({ role: "creator", declaredStatus: "individual" })).toEqual({
      role: "Créateur",
      declared: "particulier",
    });
    const when = "2026-11-24T10:00:00.000Z";
    expect(
      consentOf({
        consent: { granted: true, occurredAt: when, source: "signup_form" },
      }),
    ).toEqual({ text: "accordé", quiet: false });
    expect(
      consentOf({
        consent: { granted: false, occurredAt: when, source: "signup_form" },
      }).text,
    ).toBe("retiré");
    expect(consentOf({ consent: null })).toEqual({ text: "—", quiet: true });
    expect(signupDay({ createdAt: "2026-11-24T12:00:00.000Z" })).toBe(
      "24/11/2026",
    );
  });

  it("writes the state of a synchronisation as the state it is, and a normal case by its short cause (E16-Q11)", () => {
    expect(syncOf(status())).toEqual({ tone: "plain", text: "synchronisé" });
    expect(syncOf(status({ state: "pending", cause: "waiting" }))).toEqual({
      tone: "wait",
      text: "en file",
    });
    expect(syncOf(status({ state: "failed", cause: "other_failure" }))).toEqual(
      { tone: "failed", text: "échec" },
    );
    expect(
      syncOf(status({ state: "not_attempted", cause: "not_attempted" })),
    ).toEqual({ tone: "quiet", text: "non tenté" });
    const skipped = (cause: SyncStatus["cause"]) =>
      syncOf(status({ state: "skipped", cause })).text;
    expect(skipped("country_excluded")).toBe("exclu par pays");
    expect(skipped("no_consent")).toBe("sans consentement");
    expect(skipped("out_of_apollo_scope_individual")).toBe(
      "particulier, hors Apollo",
    );
    expect(skipped("non_production")).toBe("test, aucun envoi");
    // a cause the list does not word is still a normal case, never a code
    expect(skipped("configuration_missing")).toBe("cas normal");
  });

  it("gives the cause in clear in the view of the failures, and the setting at fault, never a code (05 RG99, RG160)", () => {
    expect(
      causeWords(status({ state: "failed", cause: "service_unavailable" })),
    ).toBe("Service indisponible");
    expect(
      causeWords(
        status({
          state: "failed",
          cause: "configuration_missing",
          setting: "brevo_list_creators",
        }),
      ),
    ).toBe("Incident : réglage manquant — liste Brevo des créateurs");
  });
});

describe("E16.2-T03, RUJ-T6, E16.2-CA05: the line over the table (E16.2-S06, E16-Q15)", () => {
  it("counts the list when it is on one page, and says the order", () => {
    expect(
      countLineOf({ count: 20, whole: true, filtered: false, search: "none" }),
    ).toBe("20 inscrits · les plus récents d’abord");
    expect(
      countLineOf({ count: 1, whole: true, filtered: false, search: "none" }),
    ).toBe("1 inscrit · les plus récents d’abord");
    expect(
      countLineOf({ count: 3, whole: true, filtered: true, search: "none" }),
    ).toBe("3 inscrits, filtres actifs · les plus récents d’abord");
  });

  it("serves no total: a list of several pages says its order alone (15 RG34)", () => {
    expect(
      countLineOf({ count: 20, whole: false, filtered: false, search: "none" }),
    ).toBe("Les plus récents d’abord");
  });

  it("says what a search was and never its term: « pour cette adresse », « pour ce fragment »", () => {
    expect(
      countLineOf({ count: 1, whole: true, filtered: false, search: "exact" }),
    ).toBe("1 inscrit pour cette adresse · recherche exacte, non enregistrée");
    expect(
      countLineOf({
        count: 4,
        whole: true,
        filtered: false,
        search: "partial",
      }),
    ).toBe(
      "4 inscrits pour ce fragment · recherche partielle, enregistrée à votre nom",
    );
    expect(
      countLineOf({
        count: 20,
        whole: false,
        filtered: false,
        search: "partial",
      }),
    ).toBe(
      "Les plus récents d’abord · recherche partielle, enregistrée à votre nom",
    );
  });
});

describe("E16.2-T03, RUJ-T6: the bar and the search (E16.2-S03 to S05; J8S-7)", () => {
  const bar = (filters: Record<string, string> = {}, active = false) =>
    renderToStaticMarkup(
      createElement(AccountsFilterBar, {
        lists: LISTS,
        filters,
        term: "",
        termError: false,
        active,
        onTerm: () => {},
        onSearch: () => {},
        onChange: () => {},
        onChangeMany: () => {},
        onReset: () => {},
      }),
    );

  it("draws the search as a pill: a field with no name, no memory, read as « Rechercher par adresse », and « Chercher »", () => {
    const markup = bar();
    expect(markup).toContain('role="search"');
    expect(markup).toContain(">Rechercher par adresse</span>");
    expect(markup).toContain('placeholder="Rechercher par adresse e-mail"');
    const field = /<input type="search"[^>]*>/.exec(markup)?.[0] ?? "";
    expect(field).toContain('autoComplete="off"');
    expect(field).not.toMatch(/\sname=/);
    expect(markup).toMatch(/<button type="submit"[^>]*sr-only[^>]*>Chercher</);
    // the rule of the search, with its three sentences, under the pills
    expect(markup).toContain(t.searchHelp);
  });

  it("draws the pills of the mockup in order, the period last, and « Réinitialiser » only when something is on", () => {
    const markup = bar();
    const at = [
      "Rôle : tous",
      "Pays : tous",
      "Langue : toutes",
      "Statut déclaré : tous",
      "Consentement : tous",
      "Synchronisation : toutes",
      "Période d’inscription",
    ].map((words) => markup.indexOf(words));
    expect(at.every((position) => position > 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(markup).not.toContain(">Réinitialiser<");
    expect(bar({ role: "creator" }, true)).toContain("Réinitialiser");
  });

  it("offers the destination only once a state of synchronisation is chosen", () => {
    expect(bar()).not.toContain("Destination : ");
    expect(bar({ syncState: "failed" })).toContain("Destination : toutes");
    expect(bar({ syncState: "failed" })).toContain("Synchronisation : échec");
  });
});

describe("RUJ-T6, E16.2-CA06: no address in the screen's sources (D93)", () => {
  it("draws no e-mail field of the row: the cells are the public name, the role, the place, the consent, the two states, the owner and the day", () => {
    const source = readFileSync(
      new URL("../src/components/AccountsScreen.tsx", import.meta.url),
      "utf8",
    );
    expect(source).not.toMatch(/\.email\b|\.address\b|maskedEmail|emailMasked/);
  });
});
