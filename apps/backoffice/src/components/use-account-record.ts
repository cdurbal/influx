"use client";

// The reads of the record of a member account, one caller (jalons/ruk/modele-archi.md §2; 15 RG40 amended by D111;
// modele-secu.md S3): the record once per opening — its read is the journal line `history.account_read` —, again at
// « Événements plus anciens » and after a writing that changes it, never at a hover, a prefetch nor a fold. Once the
// record is served, and only then, the reads without a journal line, in parallel: the open entries of the account,
// its badges, the targets of « Lancer la vérification » (an account not deleted; RUK-02: the button of the head is
// drawn when one is served) and, for a brand, its campaigns and its active logo. A refused record reads nothing else.
// Each of these is read again after its own gesture only. A creator's social block (SAI-06) is the one of them with a
// journal line of its own (`social.account_social_read`): once per opening, again after its own gestures. No JSX here.
import type {
  AccountBrandLogoResponse,
  AccountCampaignsResponse,
  AccountDetailResponse,
  HistoryEvent,
} from "@influx/contracts/backoffice-accounts";
import type { AccountEntriesResponse } from "@influx/contracts/backoffice-queues";
import type { AccountSocialResponse } from "@influx/contracts/backoffice-social";
import type {
  AccountBadgesResponse,
  AccountOpeningsResponse,
} from "@influx/contracts/verification";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { messages } from "@/messages/fr";
import {
  readAccount,
  readAccountBadges,
  readAccountBrandLogo,
  readAccountEntries,
  readAccountOpenings,
  readAccountSocial,
  searchAccountCampaigns,
} from "./backoffice-api";
import { bytesOf } from "./use-review-logo";

export type RecordLoad =
  | { kind: "loading" }
  | { kind: "ok"; data: AccountDetailResponse }
  | { kind: "error"; message: string };

/** A read beside the record: its own state, told in its own block (E06a §5: a block in failure says it there). */
export type Part<Data> =
  { kind: "loading" } | { kind: "ok"; data: Data } | { kind: "error" };

export type RecordLogo = { url: string; blob: Blob } | null;

export type AccountRecord = {
  record: RecordLoad;
  events: readonly HistoryEvent[];
  nextBefore: number | null;
  moreBusy: boolean;
  more: () => void;
  /** After a writing that changes the record (a correction that changed, a replay): one more journaled read. */
  reload: () => void;
  entries: Part<AccountEntriesResponse>;
  badges: Part<AccountBadgesResponse>;
  reloadBadges: () => void;
  campaigns: Part<AccountCampaignsResponse> | null;
  reloadCampaigns: () => void;
  /** The targets of a verification launched by an agent (06 RG51); null on a deleted account. */
  openings: Part<AccountOpeningsResponse> | null;
  reloadOpenings: () => void;
  /**
   * The social block of a creator (SAI-06): its read is a journal line of its own (`social.account_social_read`), so
   * it is read once per opening and again after its own gestures only; null for a brand and for a deleted account.
   */
  social: Part<AccountSocialResponse> | null;
  reloadSocial: () => void;
  /** The active logo of a brand, as a `blob:` address revoked when the record leaves; null without one. */
  logo: RecordLogo;
};

/** Reads one part, keeps the answer of the last call only, and sends a lost session back to the sign-in. */
function usePart<Data>(
  read: (() => Promise<RelayResult<Data>>) | null,
  round: number,
  signOut: () => void,
): Part<Data> {
  const [part, setPart] = useState<{ round: number; value: Part<Data> }>({
    round: -1,
    value: { kind: "loading" },
  });
  useEffect(() => {
    if (read === null) {
      return;
    }
    let active = true;
    void read().then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setPart({ round, value: { kind: "ok", data: result.data } });
      } else if (result.kind === "unauthenticated") {
        signOut();
      } else {
        setPart({ round, value: { kind: "error" } });
      }
    });
    return () => {
      active = false;
    };
  }, [read, round, signOut]);
  return part.value;
}

export function useAccountRecord(id: string): AccountRecord {
  const router = useRouter();
  const [record, setRecord] = useState<RecordLoad>({ kind: "loading" });
  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const [round, setRound] = useState(0);
  const [badgesRound, setBadgesRound] = useState(0);
  const [campaignsRound, setCampaignsRound] = useState(0);
  const [openingsRound, setOpeningsRound] = useState(0);
  const [socialRound, setSocialRound] = useState(0);
  /** A deleted account offers no verification to launch: its targets are not read. */
  const [openable, setOpenable] = useState(false);
  /** The role of the record once served: the reads beside it start then, once per opening. */
  const [opened, setOpened] = useState<
    AccountDetailResponse["account"]["role"] | null
  >(null);
  const [logo, setLogo] = useState<RecordLogo>(null);

  const signOut = useCallback(() => router.replace("/"), [router]);

  useEffect(() => {
    let active = true;
    void readAccount(id, null).then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setRecord({ kind: "ok", data: result.data });
        setEvents(result.data.history.events);
        setNextBefore(result.data.history.nextBefore);
        setOpened(result.data.account.role);
        setOpenable(result.data.account.status !== "deleted");
      } else if (result.kind === "unauthenticated") {
        signOut();
      } else {
        setRecord({
          kind: "error",
          message:
            result.code === "not_found"
              ? messages.failure.notFound
              : messages.account.error,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [id, round, signOut]);

  const brand = opened === "advertiser";
  const readEntries = useCallback(() => readAccountEntries(id), [id]);
  const readBadges = useCallback(() => readAccountBadges(id), [id]);
  const readCampaigns = useCallback(() => searchAccountCampaigns(id, {}), [id]);
  const readOpenings = useCallback(() => readAccountOpenings(id), [id]);
  const entries = usePart(opened === null ? null : readEntries, 0, signOut);
  const badges = usePart(
    opened === null ? null : readBadges,
    badgesRound,
    signOut,
  );
  const campaigns = usePart(
    brand ? readCampaigns : null,
    campaignsRound,
    signOut,
  );
  const openings = usePart(
    openable ? readOpenings : null,
    openingsRound,
    signOut,
  );
  const readSocial = useCallback(() => readAccountSocial(id), [id]);
  const socialOpen = opened === "creator" && openable;
  const social = usePart(socialOpen ? readSocial : null, socialRound, signOut);

  useEffect(() => {
    if (!brand) {
      return;
    }
    let active = true;
    let url: string | null = null;
    void readAccountBrandLogo(id).then(
      (result: RelayResult<AccountBrandLogoResponse>) => {
        if (!active || result.kind !== "ok" || result.data.logo === null) {
          return;
        }
        try {
          const blob = new Blob([bytesOf(result.data.logo.data)], {
            type: result.data.logo.contentType,
          });
          url = URL.createObjectURL(blob);
          setLogo({ url, blob });
        } catch {
          // a base64 that does not decode: the initials stand for the logo
        }
      },
    );
    return () => {
      active = false;
      if (url !== null) {
        URL.revokeObjectURL(url);
      }
    };
  }, [id, brand]);

  const more = useCallback(() => {
    if (nextBefore === null || moreBusy) {
      return;
    }
    setMoreBusy(true);
    void readAccount(id, nextBefore)
      .then((result) => {
        if (result.kind === "ok") {
          setEvents((current) => [...current, ...result.data.history.events]);
          setNextBefore(result.data.history.nextBefore);
        }
      })
      .finally(() => setMoreBusy(false));
  }, [id, nextBefore, moreBusy]);

  return {
    record,
    events,
    nextBefore,
    moreBusy,
    more,
    reload: useCallback(() => setRound((count) => count + 1), []),
    entries,
    badges,
    reloadBadges: useCallback(() => setBadgesRound((count) => count + 1), []),
    campaigns: brand ? campaigns : null,
    reloadCampaigns: useCallback(
      () => setCampaignsRound((count) => count + 1),
      [],
    ),
    openings: openable ? openings : null,
    reloadOpenings: useCallback(
      () => setOpeningsRound((count) => count + 1),
      [],
    ),
    social: socialOpen ? social : null,
    reloadSocial: useCallback(() => setSocialRound((count) => count + 1), []),
    logo,
  };
}
