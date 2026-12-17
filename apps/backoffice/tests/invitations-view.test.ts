// RUK-08 (E21.4, E21.5; jalons/ruk/modele-ux.md §5, modele-secu.md §4, S7): the words of the invitations and of the
// internal accounts, the gesture of each row, the reader's own line and the break-glass notice.
import { describe, expect, it } from "vitest";
import {
  accountStateOf,
  breakGlassNoticeOf,
  expiryCellOf,
  hasBreakGlass,
  internalGestureOf,
  internalStateOf,
  isReader,
  memberGestureOf,
  memberPrefillOf,
  memberStateOf,
  personOf,
} from "../src/components/invitations-view";
import { messages } from "../src/messages/fr";

const ID = "00000000-0000-4000-8000-000000000001";

function member(
  state: "pending" | "redeemed" | "revoked" | "expired",
  accountId: string | null = null,
) {
  return {
    id: ID,
    email: "atelier@lumen.example",
    proposedRole: "advertiser" as const,
    preferredLanguage: "en" as const,
    createdBy: ID,
    createdAt: "2026-11-24T09:12:00.000Z",
    expiresAt: "2026-11-27T09:12:00.000Z",
    state,
    accountId,
  };
}

function internal(
  state:
    "awaiting_dual_control" | "pending" | "accepted" | "revoked" | "expired",
) {
  return {
    id: ID,
    email: "julien@influxx.example",
    role: "agent" as const,
    reasonCode: "new_team_member" as const,
    createdBy: ID,
    createdAt: "2026-11-24T09:12:00.000Z",
    expiresAt: "2026-11-27T09:12:00.000Z",
    state,
    dualControlRequestId: null,
    accountId: null,
    revokeReasonCode: null,
  };
}

function account(overrides: Partial<ReturnType<typeof baseAccount>> = {}) {
  return { ...baseAccount(), ...overrides };
}

function baseAccount() {
  return {
    id: ID,
    firstName: "Julien" as string | null,
    email: "julien@influxx.example",
    role: "agent" as const,
    secondFactorActive: true,
    active: true,
    breakGlass: false,
    absence: null as { from: string; to: string } | null,
    ownedAccounts: 42,
  };
}

const NOW = new Date(2026, 10, 24, 10, 30);

describe("E21.4-T01, E21.4-CA04, E21.4-CA05: the state and the gesture of a member invitation", () => {
  it("says each state in words: usable, accepted with its check, expired and revoked in tertiary text", () => {
    expect(memberStateOf("pending")).toEqual({
      label: "utilisable",
      tone: "plain",
    });
    expect(memberStateOf("redeemed")).toEqual({
      label: "acceptée",
      tone: "success",
    });
    expect(memberStateOf("expired").tone).toBe("muted");
    expect(memberStateOf("revoked")).toEqual({
      label: "révoquée",
      tone: "muted",
    });
  });

  it("offers « Révoquer » to a usable invitation only, « Fiche » once accepted, « Réinviter » once expired (E21-Q16)", () => {
    expect(memberGestureOf(member("pending"))).toBe("revoke");
    expect(memberGestureOf(member("redeemed", ID))).toBe("record");
    expect(memberGestureOf(member("redeemed"))).toBeNull();
    expect(memberGestureOf(member("expired"))).toBe("reinvite");
    expect(memberGestureOf(member("revoked"))).toBeNull();
  });

  it("puts the expired invitation back into the form, address, role and language, in memory", () => {
    expect(memberPrefillOf(member("expired"))).toEqual({
      email: "atelier@lumen.example",
      role: "advertiser",
      language: "en",
    });
  });

  it("writes « — » as the expiry of an invitation already used", () => {
    expect(expiryCellOf(member("redeemed"), NOW)).toBe(messages.common.none);
    expect(expiryCellOf(internal("accepted"), NOW)).toBe(messages.common.none);
    expect(expiryCellOf(member("pending"), NOW)).toMatch(
      /^27\/11 · \d{2} h \d{2}$/,
    );
  });
});

describe("E21.5-T02, E21.5-CA04: an internal invitation is revoked while usable or awaiting its dual control", () => {
  it("revokes, reinvites or offers nothing, and words its states", () => {
    expect(internalGestureOf(internal("pending"))).toBe("revoke");
    expect(internalGestureOf(internal("awaiting_dual_control"))).toBe("revoke");
    expect(internalGestureOf(internal("expired"))).toBe("reinvite");
    expect(internalGestureOf(internal("accepted"))).toBeNull();
    expect(internalGestureOf(internal("revoked"))).toBeNull();
    expect(internalStateOf("awaiting_dual_control")).toEqual({
      label: "attend la double validation",
      tone: "plain",
    });
    expect(internalStateOf("accepted").tone).toBe("success");
  });
});

describe("E21.5-T01, E21.5-CA01, E21.5-CA02: the line of an internal account", () => {
  it("says the break-glass account before any other state, then a deactivation, an absence, active", () => {
    expect(
      accountStateOf(account({ breakGlass: true, active: false }), NOW),
    ).toEqual({ label: "bris de glace", tone: "breakGlass" });
    expect(accountStateOf(account({ active: false }), NOW)).toEqual({
      label: "désactivé",
      tone: "muted",
    });
    expect(accountStateOf(account(), NOW)).toEqual({
      label: "actif",
      tone: "plain",
    });
  });

  it("writes an absence begun « jusqu'au », one to come with its two days", () => {
    expect(
      accountStateOf(
        account({ absence: { from: "2026-11-02", to: "2026-12-02" } }),
        NOW,
      ),
    ).toEqual({ label: "absence jusqu’au 02/12", tone: "absence" });
    expect(
      accountStateOf(
        account({ absence: { from: "2026-11-30", to: "2026-12-02" } }),
        NOW,
      ).label,
    ).toBe("absence du 30/11 au 02/12");
  });

  it("names the person by the first name served, else by the address, and finds the reader by the address", () => {
    expect(personOf(account())).toBe("Julien");
    expect(personOf(account({ firstName: null }))).toBe(
      "julien@influxx.example",
    );
    expect(isReader(account(), "JULIEN@influxx.example")).toBe(true);
    expect(isReader(account(), "camille@influxx.example")).toBe(false);
  });

  it("counts the accounts held, « 0 » when none, as the mockup writes it", () => {
    expect(messages.internalAccounts.owned(0)).toBe("0");
    expect(messages.internalAccounts.owned(1)).toBe("1 compte");
    expect(messages.internalAccounts.owned(12)).toBe("12 comptes");
  });

  it("shows the notice while a break-glass account is listed, its first sentence in bold (RU-30)", () => {
    expect(hasBreakGlass([account()])).toBe(false);
    expect(hasBreakGlass([account(), account({ breakGlass: true })])).toBe(
      true,
    );
    const notice = breakGlassNoticeOf();
    expect(notice.title).toBe("Compte de secours.");
    expect(`${notice.title} ${notice.rest}`).toBe(
      messages.internalAccounts.breakGlass,
    );
    expect(notice.rest).toContain("second facteur hors ligne");
  });
});
