// The states of the mockups no loader can create today (docs/mvp/22-refonte-ux-ui/05 §4, 06b §5;
// RU-21, RU-22, RU-24, RUA-04). Each entry names the state, the datum or the route that is missing,
// and the decision that lifts it. A state leaves this list when its decision is taken and the screen
// that needs it is delivered: its loader is then added to `support/recette.ts`, never a table written
// by hand. The comparison (N1 to N3) skips these states; the survey still captures the mockup.
import type { StateKey } from "./states";

export type NonRecettable = {
  id: string;
  /** The states of the mockups that cannot be created, as `proto-<name>.html#<state>`. */
  states: readonly StateKey[];
  /** What the state shows that no route, table or helper serves today. */
  missing: string;
  /** The decision that lifts it, or the jalon that delivers the datum. */
  decision: string;
};

export const NON_RECETTABLE: readonly NonRecettable[] = [
  {
    id: "internal-account-deactivation",
    states: ["proto-bo-admin.html#desactiver"],
    missing:
      "E21.5: no route deactivates or transfers an internal account (06b §5, E21b)",
    decision:
      "RU-22: the route is specified and coded, or the gesture is delivered later (gap to grant)",
  },
  {
    id: "messaging-lot-4",
    states: [
      "proto-bo-mobile.html#convs",
      "proto-bo-mobile.html#conv",
      "proto-bo-recherche.html#lot4",
      "proto-campagnes-createur.html#fiche-lot4",
    ],
    missing:
      "the introduction, the conversation of three and the applications of the creator belong to the Lot 4: no table, no route",
    decision:
      "Lot 4 (D45, D47): the states are recorded after its delivery, not before",
  },
  {
    id: "backoffice-mobile-lot-4",
    states: [
      "proto-bo-mobile.html#files",
      "proto-bo-mobile.html#entree",
      "proto-bo-mobile.html#prise",
      "proto-bo-mobile.html#refuser",
      "proto-bo-mobile.html#decide",
    ],
    missing:
      "E19.2: the first gesture of the phone view of the backoffice (the entries to handle, one entry, take it, refuse it, decide it) has no screen, no route and no component: it is delivered in the Lot 4, only E19.1 (the window too small) is in the lot (E19 §1)",
    decision:
      "Lot 4 (D58): the states are recorded after its delivery, not before",
  },
  {
    id: "campaign-closed-single-answer",
    states: ["proto-campagnes-createur.html#fiche-close"],
    missing:
      "the record of a closed campaign is not served to a creator: RG24 and T14 answer « n'est plus ouverte », the same answer as for an unknown campaign, so the mockup's closed record cannot be reached (06b §7, E08-Q5)",
    decision:
      "D98 (RUG, F0 of 2026-12-07): the single answer is kept, the state is not built unless RG24 is amended",
  },
  {
    id: "selection-proposed-by-the-team",
    states: ["proto-selections.html#cible-equipe"],
    missing:
      "E09.1-S15: no rule creates a selection proposed by the INFLUXX team, so no list carries the badge « Proposée par INFLUXX » (E09-Q3, 06b §5); the request joins the brand's own selection since RUH-08",
    decision:
      "Lot 4 (E09-Q3): the proposal of the INFLUXX team is specified with the introduction, or abandoned",
  },
];
