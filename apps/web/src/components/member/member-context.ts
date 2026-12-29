// The session of the member, read by the shell and handed to the pages (docs/mvp/02 §21.5 point 1):
// a page never reads GET /v1/me itself (G9), it calls useMember(). Only rendered under
// MemberShell, which provides it once the account is read and the terms are settled.
import type { MeResponse } from "@influx/contracts/account";
import { createContext, useContext } from "react";
import type { BrandSummary } from "@/components/brand-profile/use-brand-summary";
import type { CreatorSummary } from "@/components/creator-profile/use-creator-summary";
import type { AttentionRead } from "./use-attention";
import type { MemberNavSteps } from "./MemberNav";

export type MemberContextValue = {
  me: MeResponse;
  /** Reads the account again (after a change of address, a new language, the terms accepted…). */
  refresh: () => Promise<void>;
  /** Closes the session, then shows "signed out" (17 §2.3: never in a hidden menu). */
  signOut: () => Promise<void>;
  /** Ends the page on "signed out", with the sentence that says why (null: the member chose to). */
  signedOut: (message: string | null) => void;
  /** Ends the page on "your account is deleted" (D72): no navigation, the session is closed. */
  accountDeleted: () => void;
  /**
   * The state of a brand's profile (17 §2.3, §2.4), read by the shell for the column and the home;
   * `none` for a creator. The profile screen gives it each answer it gets (`adopt`).
   */
  brandProfile: BrandSummary;
  /** The same for a creator's profile (L2D, commit 15): alias, state, score, what is missing; `none` for a brand. */
  creatorProfile: CreatorSummary;
  /**
   * What awaits an answer from the account (GET /v1/me/attention, 17 §6.5), read once by the shell: the homes list it
   * and the bell of the header counts it, from the same answer.
   */
  attention: AttentionRead;
  /**
   * The profile screen publishes the steps the column lists under « Mon profil » (D97 (2)), drawn from its own
   * resolution, and null when it shows none or unmounts: the column never resolves a step by itself.
   */
  showProfileSteps: (steps: MemberNavSteps | null) => void;
};

export const MemberContext = createContext<MemberContextValue | null>(null);

export function useMember(): MemberContextValue {
  const value = useContext(MemberContext);
  if (value === null) {
    throw new Error("useMember() is called outside MemberShell");
  }
  return value;
}
