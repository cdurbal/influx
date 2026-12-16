"use client";

// The decision screen of a verification request, queue 4, in either view (docs/mvp/08 RG43 to RG59; 06 RG49 to
// RG52; 17b §3.7; jalons/l2e/modele.md §4, §6; L2E-22, L2E-23): what is queue 4's own, kept out of the
// components so that they only draw — the pieces, the proof of a brand's domain, the comparison of the
// figures, the grant by level, the refusal and the re-examination. RUJ-X1: the claim, the calls of the cycle,
// the clock and the keys are the one cycle (`useClaimedEntry`), with the words and the rules of queue 4
// (`VERIFICATION_RULES`). Every decision is bound to the review token of the version read; what the agent
// typed stays (RG116). The wording and the checks are `verification-decision-view.ts`; the rules are the
// database's and apps/api's.
import type {
  CompareFiguresResponse,
  GrantAccountRequest,
  GrantAudienceRequest,
  GrantBrandByLoginRequest,
  GrantBrandRequest,
  ObservedFigures,
  VerificationOpenResponse,
  VerificationQueueView,
} from "@influx/contracts/verification";
import { useCallback, useEffect, useRef, useState } from "react";
import { messages } from "@/messages/fr";
import {
  compareVerificationFigures,
  extendVerificationEntryClaim,
  forceReleaseVerificationEntryClaim,
  grantVerificationAccount,
  grantVerificationAudience,
  grantVerificationBrand,
  grantVerificationBrandByLogin,
  openVerificationEntry,
  reexamineVerificationEntry,
  rejectVerificationEntry,
  releaseVerificationEntry,
} from "./backoffice-api";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";
import {
  accountGrantCheck,
  audienceGrantCheck,
  brandGrantByLoginCheck,
  brandGrantCheck,
  compareCheck,
  CREATOR_VERIFICATION_RULES,
  figuresKeyOf,
  grantedNotice,
  isAudience,
  isBrand,
  reexamineCheck,
  reexaminedNotice,
  rejectCheck,
  rejectedNotice,
  rejectionReasonsOf,
  VERIFICATION_RULES,
  whoOf,
  type DomainProof,
  type Problem,
} from "./verification-decision-view";
import { useVerificationEvidence } from "./use-verification-evidence";
import { loginProofOffered } from "./verification-opening-view";

const t = messages.verificationReview;

/** What the grant sends, by level, once what the agent typed and saw has been checked. */
type GrantPlan =
  | { ok: true; level: "account"; body: GrantAccountRequest }
  | { ok: true; level: "audience"; body: GrantAudienceRequest }
  | { ok: true; level: "brand"; body: GrantBrandRequest }
  | { ok: true; level: "brandLogin"; body: GrantBrandByLoginRequest }
  | { ok: false; problem: Problem };

export type VerificationPanel =
  "grant" | "reject" | "reexamine" | "release" | "force" | "help" | null;

type VerificationDecisionPanel = "grant" | "reject" | "reexamine";

/** The figures the agent typed, the answer of the database, and the typing the answer speaks of. */
export type Comparison = {
  key: string;
  typed: ObservedFigures;
  result: CompareFiguresResponse;
};

/** The calls of the cycle, by view: the request is read and claimed in the queue of its view. */
function apiOf(
  queue: VerificationQueueView,
): ClaimedApi<VerificationOpenResponse> {
  return {
    open: (id) => openVerificationEntry(queue, id),
    release: (id) => releaseVerificationEntry(queue, id),
    extend: (id) => extendVerificationEntryClaim(queue, id),
    forceRelease: (id, body) =>
      forceReleaseVerificationEntryClaim(queue, id, body),
  };
}

const APIS: Readonly<
  Record<VerificationQueueView, ClaimedApi<VerificationOpenResponse>>
> = { creators: apiOf("creators"), brands: apiOf("brands") };

/** `list` is the address of the view the request belongs to: the chain of 17b §2.6 and the way back go there. */
export function useVerificationEntry(
  id: string,
  queue: VerificationQueueView,
  list: string,
) {
  const evidence = useVerificationEvidence(id);
  const [proof, setProof] = useState<DomainProof | null>(null);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  // ‹v› opens the recap of the grant once what is typed is checked (RG115): the gesture is this hook's own
  const openGrantRef = useRef<(view: VerificationOpenResponse) => void>(
    () => undefined,
  );
  const [keys] = useState<
    ClaimedKeys<VerificationDecisionPanel, VerificationOpenResponse>
  >(() => ({
    positive: (view) => openGrantRef.current(view),
    negative: "reject",
  }));
  const entry = useClaimedEntry(
    id,
    list,
    APIS[queue],
    keys,
    // RUJ-08: the creators' view is drawn as queue 1 (its line of facts); the brands' until RUJ-08b
    queue === "creators" ? CREATOR_VERIFICATION_RULES : VERIFICATION_RULES,
    // a new reading of the request drops the comparison, which spoke of the former one
    { onReopen: () => setComparison(null) },
  );
  const { draft, perform, finish, setPanel, setProblem } = entry;

  /** What the grant of this level asks of the agent, before any panel opens or any call leaves. */
  const grantPlan = useCallback(
    (view: VerificationOpenResponse, token: string): GrantPlan => {
      if (isBrand(view)) {
        const sources = view.dossier?.brand?.registrySources ?? [];
        // D83 A-bis: offered only when the base says the login address proves the domain; the agent chooses
        if (loginProofOffered(view)) {
          if (proof === null) {
            return {
              ok: false,
              problem: { field: "proof", text: t.brand.problems.proof },
            };
          }
          if (proof === "login") {
            const byLogin = brandGrantByLoginCheck(draft, token, sources);
            return byLogin.ok
              ? { ok: true, level: "brandLogin", body: byLogin.body }
              : byLogin;
          }
        }
        const checked = brandGrantCheck(draft, token, sources);
        return checked.ok
          ? { ok: true, level: "brand", body: checked.body }
          : checked;
      }
      if (!isAudience(view)) {
        const checked = accountGrantCheck(draft, token);
        return checked.ok
          ? { ok: true, level: "account", body: checked.body }
          : checked;
      }
      const refusal = (text: string): GrantPlan => ({
        ok: false,
        problem: { field: null, text },
      });
      if ((view.dossier?.evidence.length ?? 0) === 0) {
        return refusal(t.problems.missingEvidence);
      }
      if (evidence.blocked) {
        return refusal(t.evidence.blockedGrant);
      }
      if (evidence.seen === 0) {
        return refusal(t.evidence.mustOpen);
      }
      const checked = audienceGrantCheck(draft, token);
      return checked.ok
        ? { ok: true, level: "audience", body: checked.body }
        : checked;
    },
    [draft, evidence.blocked, evidence.seen, proof],
  );

  /** ‹v› and the button open the recap, never grant (RG115): what is typed is checked before it opens. */
  const openGrant = useCallback(
    (view: VerificationOpenResponse) => {
      if (view.reviewToken === null) {
        return;
      }
      const checked = grantPlan(view, view.reviewToken);
      if (!checked.ok) {
        setPanel(null);
        setProblem(checked.problem);
        return;
      }
      setProblem(null);
      setPanel("grant");
    },
    [grantPlan, setPanel, setProblem],
  );

  const grant = useCallback(
    (view: VerificationOpenResponse) => {
      if (view.reviewToken === null) {
        return;
      }
      const checked = grantPlan(view, view.reviewToken);
      if (!checked.ok) {
        setPanel(null);
        setProblem(checked.problem);
        return;
      }
      void perform(
        "grant",
        view,
        () =>
          checked.level === "brandLogin"
            ? grantVerificationBrandByLogin(view.entry.id, checked.body)
            : checked.level === "brand"
              ? grantVerificationBrand(view.entry.id, checked.body)
              : checked.level === "audience"
                ? grantVerificationAudience(view.entry.id, checked.body)
                : grantVerificationAccount(view.entry.id, checked.body),
        (data) =>
          finish(view, data.next, grantedNotice(view, data.outcome, data.late)),
      );
    },
    [finish, grantPlan, perform, setPanel, setProblem],
  );

  const reject = useCallback(
    (view: VerificationOpenResponse) => {
      if (view.reviewToken === null) {
        return;
      }
      const checked = rejectCheck(
        draft,
        rejectionReasonsOf(view),
        view.reviewToken,
        whoOf(view),
      );
      if (!checked.ok) {
        setProblem(checked.problem);
        return;
      }
      void perform(
        "reject",
        view,
        () => rejectVerificationEntry(queue, view.entry.id, checked.body),
        (data) =>
          finish(
            view,
            data.next,
            rejectedNotice(
              view,
              checked.body.reasonCode,
              data.status,
              data.escalated,
              data.late,
            ),
          ),
      );
    },
    [draft, finish, perform, queue, setProblem],
  );

  const reexamine = useCallback(
    (view: VerificationOpenResponse) => {
      if (view.reviewToken === null) {
        return;
      }
      const checked = reexamineCheck(draft, view.reviewToken);
      if (!checked.ok) {
        setProblem(checked.problem);
        return;
      }
      void perform(
        "reexamine",
        view,
        () => reexamineVerificationEntry(queue, view.entry.id, checked.body),
        (data) => finish(view, data.next, reexaminedNotice(view)),
      );
    },
    [draft, finish, perform, queue, setProblem],
  );

  /** Modele -19: the typed figures leave, the declared ones and the verdict of the gap come back. */
  const compare = useCallback(
    (view: VerificationOpenResponse) => {
      if (view.reviewToken === null) {
        return;
      }
      const checked = compareCheck(draft, view.reviewToken);
      if (!checked.ok) {
        setProblem(checked.problem);
        return;
      }
      const typed: ObservedFigures = {
        followers: checked.body.followers,
        postsLast30Days: checked.body.postsLast30Days,
        avgComments: checked.body.avgComments,
        engagementBp: checked.body.engagementBp,
      };
      const key = figuresKeyOf(draft);
      void perform(
        "compare",
        view,
        () => compareVerificationFigures(view.entry.id, checked.body),
        (result) => setComparison({ key, typed, result }),
      );
    },
    [draft, perform, setProblem],
  );

  useEffect(() => {
    openGrantRef.current = openGrant;
  });

  return {
    ...entry,
    proof,
    setProof,
    comparison,
    evidence,
    openGrant,
    grant,
    reject,
    reexamine,
    compare,
  };
}
