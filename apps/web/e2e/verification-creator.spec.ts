// The proof of ownership and the deposit of an audience's evidence by a creator (docs/mvp/08 RG1 to RG7,
// RG10, RG12, RG19, RG21 to RG24, RG28, RG29, RG31 to RG36, RG56, RG57, RG60, RG85, RG87, RG93, RG95 to
// RG97; 17 §5.3; jalons/l2e, commits 18 and 19; split off `verification.spec.ts` by jalons/l2f, commit 01),
// in French and in English, at 375 and 1 440 px (the widths in a loop on the long screens), against the
// real API and the local stack, and the texts of the locale files, never copies. The journey: the state of
// the line on "mon profil", screen 1 (what the badge states and does not state, BEFORE anything is asked),
// the code step (the code the API issued, « Copier »; RUI-02: two steps), the request sent, then what only an agent
// does, written by the database as the agent's own door would: a refusal with its reason and the delay
// left, then the badge with its complete date; the audience: the condition written before any button, the
// instructions, a real image sent as raw bytes and a PDF refused without costing the rest, the follow-up,
// a refusal and the badge with its period and its source. No agent screen is run here, no amount, rate or
// price anywhere (D78).
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { seedMember } from "./support/account";
import { expectHeadingOrder } from "./support/axe";
import { retireInternals, seedColleague } from "./support/backoffice";
import {
  depositVisuals,
  seedCreatorWithoutPortfolio,
} from "./support/creator-portfolio";
import { expect, open, reload, test, title } from "./support/journey";
import { settled } from "./support/rendering";
import { WEB_ORIGIN } from "./support/servers";
import {
  disputesOf,
  seedNetworkLine,
  seedRevokedBadge,
  upholdDispute,
  withSql,
} from "./support/verification-cycle";
import {
  accountRow,
  audienceRequestsOf,
  audienceRow,
  AUDIENCE,
  COPY,
  EVIDENCE_FIXTURE,
  expectAxe,
  expectCheckZoneAffirm,
  expectHead,
  expectPageStates,
  expectNothingForbidden,
  expectStateReadOnly,
  fixed,
  grantAsAgent,
  grantAudienceAsAgent,
  HUB,
  JOURNEY,
  openNetworkRow,
  PDF_REPORT,
  PROFILE,
  NETWORKS_STEP,
  refuseAsAgent,
  requestsOf,
  seedLines,
  selectBranch,
  WIDTHS,
} from "./support/verification";
import enCreatorProfile from "@/locales/en/creator-profile.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };

/**
 * The send button, active and its colour transition over: the first piece enables it, and axe measures the
 * contrast of a background still changing (120 ms) as a lack of it.
 */
async function sendButtonSettled(page: Page, name: string): Promise<void> {
  const send = page.getByRole("button", { name });
  await expect(send).not.toHaveAttribute("aria-disabled", "true");
  await settled(send);
}

test.afterAll(async () => {
  await retireInternals();
});

test("a creator proves the ownership of a network account in French, from the line to the badge, at 375 then 1 440 px (08 RG1 à RG7, RG12, RG21 à RG24, RG56, RG60, RG93, RG96; E14.2-T01, E14.2-T02; E14.2-CA01, E14.2-CA02, E14.2-CA03, E14.2-CA04, E14.2-CA05, E14.2-CA06; RUI-T1, RUI-AX)", async ({
  page,
  context,
}) => {
  const copy = COPY.fr.own;
  const network = COPY.fr.brand.reference.network.instagram;
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await seedLines(accountId, true);
  const agent = await seedColleague("agent", "Noa");
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: WEB_ORIGIN,
  });
  // every request the page asks apps/api to open: a visit asks none, one click asks one (E14-Q2)
  const opened: string[] = [];
  page.on("request", (sent) => {
    if (
      sent.method() === "POST" &&
      sent.url().endsWith("/api/v1/me/verification/requests")
    ) {
      opened.push(sent.url());
    }
  });

  // The line: nothing is verified, a row per level, the audience told to wait for the account BEFORE any
  // button (RG12), a line with no handle told so; no global badge anywhere (RG13).
  await open(page, NETWORKS_STEP.fr);
  // The head of each row says its line and nothing of a verification nobody asked for, never « not verified »
  // (RUF-fix-13).
  const headOf = (code: string) =>
    page.locator(`li[data-network-line="${code}"]`).first();
  const toComplete = frCreatorProfile.summary.incomplete;
  // A profile still to send says the check left to ask on the row of each network (B §7; RUH line 12).
  const toRequest = frCreatorProfile.networkCheck.toRequest;
  await expectHead(headOf("instagram"), [toComplete, toRequest]);
  await expectHead(headOf("tiktok"), [toComplete, toRequest]);
  await openNetworkRow(page, "instagram");
  // Its page prepares the check: what the badge states, the gesture, the captures locked until a code (RUH line 12).
  await expectCheckZoneAffirm(page, "fr");
  await expect(page.locator("[data-badge]")).toHaveCount(0);
  // The line with no handle offers the way to the field to fill, never the button that starts a request
  // nobody could process (L2EU-3): the link takes the focus to the field. One row opens at a time: its row opens first.
  await openNetworkRow(page, "tiktok");
  // D100: the page of a line holds its own verification, so the line told to fill its identifier is the one open.
  await expect(page.getByText(copy.line.needIdentifier)).toHaveCount(1);
  const tiktokRow = page.locator(
    '[data-verification-line="tiktok"] [data-verification-row="account_verified"]',
  );
  await expect(
    tiktokRow.getByRole("link", { name: new RegExp(copy.line.cta.start) }),
  ).toHaveCount(0);
  const fill = tiktokRow.getByRole("link", {
    name: new RegExp(copy.line.cta.fillIdentifier),
  });
  await expect(fill).toHaveCount(1);
  const fieldId = (await fill.getAttribute("href"))?.slice(1) ?? "";
  expect(fieldId).toMatch(/^creator-network-.+-handle$/);
  await fill.click();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id))
    .toBe(fieldId);

  // The hub keeps its own gesture for the same request (RUF-04); visiting step 3 opened none (E14-Q2).
  await open(page, HUB.fr);
  await expect(title(page)).toHaveText(copy.hub.title);
  await expect(
    accountRow(page).getByRole("button", {
      name: new RegExp(copy.line.cta.start),
    }),
  ).toBeVisible();

  // Step 1, nothing asked: what the badge states and does not state, what the brands read, and no request
  // exists yet (RG1, RG2, RG96).
  await open(page, `${JOURNEY.fr}?network=instagram`);
  await expect(title(page)).toHaveText(
    copy.ownership.title.replace("{network}", network),
  );
  await expect(page.locator("[data-step]")).toHaveText(
    copy.ownership.steps.progress
      .replace("{current}", "1")
      .replace("{total}", "2")
      .replace("{name}", copy.ownership.steps.code),
  );
  const main = page.getByRole("main");
  for (const text of [
    copy.ownership.affirm.title,
    copy.ownership.affirm.intro,
    copy.ownership.affirm.yesTitle,
    copy.ownership.affirm.not.title,
    copy.verif.ownership.neverAsk,
    copy.ownership.affirm.items.fact,
    copy.ownership.affirm.items.evidence,
    copy.ownership.affirm.items.agent,
    copy.ownership.affirm.items.date,
    copy.ownership.affirm.not.authenticity,
    copy.ownership.affirm.not.stability,
    copy.ownership.affirm.not.performance,
    copy.ownership.affirm.not.quality,
    copy.ownership.affirm.not.commitments,
    copy.ownership.affirm.preview.never,
  ]) {
    await expect(main.getByText(text, { exact: true })).toBeVisible();
  }
  // « Compte vérifié — Instagram, le {date} », the date complete, and its short explanation beside it
  await expect(page.locator("[data-preview]")).toContainText(
    new RegExp(`Compte vérifié — ${network}, le \\d{1,2}(er)? \\S+ 20\\d\\d`),
  );
  await expect(page.locator("[data-preview]")).toContainText(
    copy.verif.badge.accountVerified.help,
  );
  await expectNothingForbidden(page);
  // the button comes after the whole of it, and nothing was asked before it
  const preview = await page.locator("[data-preview]").boundingBox();
  const proceed = page.getByRole("button", {
    name: copy.ownership.affirm.continue,
  });
  expect((await proceed.boundingBox())!.y).toBeGreaterThan(
    preview!.y + preview!.height,
  );
  expect(await requestsOf(accountId)).toEqual([]);
  await expectAxe(page, "ownership, screen 1, fr", WIDTHS);
  await expectHeadingOrder(page, "ownership, screen 1, fr");
  // a reload, then the way back and forth: still nothing asked (E14-Q2)
  await reload(page);
  await expect(proceed).toBeVisible();
  await page.goBack();
  await expect(title(page)).toHaveText(copy.hub.title);
  await page.goForward();
  await expect(proceed).toBeVisible();
  expect(opened).toEqual([]);

  // The code step: the code the API issued (INFLUX- and eight signs of 31), « Copier », where, how long, what
  // INFLUXX never asks, what it does not accept (RG21 to RG24, RG28, RG29).
  await proceed.dblclick();
  const code = page.locator("[data-ownership-code] [data-code-box-value]");
  await expect(code).toHaveText(/^INFLUX-[2-9A-HJKMNP-Z]{8}$/);
  await expect(
    page.getByRole("heading", { name: copy.ownership.code.label }),
  ).toBeFocused();
  await expect(page.locator("[data-step]")).toContainText(
    copy.ownership.steps.progress
      .replace("{current}", "1")
      .replace("{total}", "2")
      .replace("{name}", copy.ownership.steps.code),
  );
  expect(opened).toHaveLength(1);
  expect(await requestsOf(accountId)).toHaveLength(1);
  const [draft] = await requestsOf(accountId);
  expect(draft?.status).toBe("draft");
  expect(draft?.code).toBe(await code.innerText());
  await expect(
    main.getByText(copy.ownership.affirm.not.commitments, { exact: true }),
  ).toBeVisible();
  // the three instructions in their order, the first one this network's, then what is observed (E14-Q6)
  await expect(
    main
      .getByRole("listitem")
      .filter({ hasText: copy.ownership.code.where.instagram }),
  ).toBeVisible();
  await expect(main.getByText(copy.ownership.code.steps.paste)).toBeVisible();
  await expect(main.getByText(copy.ownership.code.steps.send)).toBeVisible();
  await expect(main.getByText(copy.ownership.code.observed)).toBeVisible();
  await expect(main.getByText(copy.verif.ownership.neverAsk)).toBeVisible();
  await expect(
    main.getByText(fixed(copy.verif.ownership.codeExpiry)),
  ).toBeVisible();
  await main.getByText(copy.ownership.code.fold, { exact: true }).click();
  await expect(main.getByText(copy.ownership.code.public)).toBeVisible();
  for (const alternative of [
    copy.ownership.code.notAccepted.dm,
    copy.ownership.code.notAccepted.connected,
    copy.ownership.code.notAccepted.bio,
    copy.ownership.code.notAccepted.oath,
    copy.ownership.code.notAccepted.link,
    copy.ownership.code.notAccepted.video,
    copy.ownership.code.notAccepted.credentials,
  ]) {
    await expect(main.getByText(alternative, { exact: true })).toBeVisible();
  }
  await expectNothingForbidden(page);
  await page.getByRole("button", { name: copy.ownership.code.copy }).click();
  // the box says it, and the page's region says it again to a screen reader
  await expect(
    page.locator("[data-ownership-code]").getByText(copy.ownership.code.copied),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    draft?.code,
  );
  await expectAxe(page, "ownership, screen 2, fr", WIDTHS);
  await expectHeadingOrder(page, "ownership, screen 2, fr");

  // A reload takes the draft back at its own screen, with the same code (the API's state, not memory).
  await reload(page);
  await expect(code).toHaveText(draft?.code ?? "");

  // Step 2: the request is sent, only now; the state stays in the line of the network.
  expect((await requestsOf(accountId))[0]?.status).toBe("draft");
  await page.getByRole("button", { name: copy.ownership.code.pasted }).click();
  await expect(page.locator("[data-step]")).toHaveAttribute(
    "data-step",
    "confirm",
  );
  await expect(title(page)).toBeFocused();
  await expect(main.getByText(copy.ownership.confirm.body)).toBeVisible();
  await expect(main.getByText(copy.verif.request.pending)).toBeVisible();
  await expect(main.getByText(copy.ownership.confirm.keepCode)).toBeVisible();
  expect((await requestsOf(accountId))[0]?.status).toBe("pending");
  await expect(code).toHaveText(draft?.code ?? "");
  await expectAxe(page, "ownership, screen 3, fr", WIDTHS);
  await page.getByRole("link", { name: copy.hub.return }).click();
  await expect(title(page)).toHaveText(copy.hub.title);
  // the code still lives: the one gesture of the row leads back to it (L2FU-1), never a second request; beside it,
  // « Modifier » opens the page of the line (D107)
  const gestures = accountRow(page).locator("[data-verification-action]");
  await expect(gestures).toHaveCount(1);
  await expect(gestures).toHaveJSProperty("tagName", "A");
  await expect(gestures).toContainText(copy.line.cta.see);
  await expect(
    accountRow(page).locator('[data-networks-edit="account_verified"]'),
  ).toHaveCount(1);
  await open(page, NETWORKS_STEP.fr);
  await openNetworkRow(page, "instagram");
  await expect(accountRow(page)).toContainText(
    new RegExp(
      fixed(copy.state.requested).replace(/\s+$/, "") +
        " \\d{1,2}(er)? \\S+ 20\\d\\d",
    ),
  );
  await expectPageStates(page, [
    toComplete,
    new RegExp(
      String.raw`^${fixed(selectBranch(frCreatorProfile.networks.verif.requested, "other"))} \d{1,2}(er)? \S+ 20\d\d$`,
    ),
  ]);
  await expectStateReadOnly(page, "fr");

  // The agent refuses for a reason about a piece, which an ownership does not hold (`missing_evidence`
  // leaves no delay, 0222): the sentence reopens the proof, « Redemander » leads back to the first screen,
  // a new draft carries a new code and is sent at once (L2E-25, C1).
  const [first] = await requestsOf(accountId);
  await refuseAsAgent(first!.id, agent.accountId, "missing_evidence");
  await open(page, HUB.fr);
  await expect(
    accountRow(page).locator('[data-reason="missing_evidence"]'),
  ).toContainText(copy.refusal.next.restartOwnership);
  await expect(
    accountRow(page).getByRole("button", {
      name: new RegExp(copy.line.cta.restart),
    }),
  ).toBeVisible();
  await open(page, `${JOURNEY.fr}?network=instagram`);
  await page
    .getByRole("button", { name: copy.ownership.affirm.continue })
    .click();
  await expect(code).toHaveText(/^INFLUX-[2-9A-HJKMNP-Z]{8}$/);
  expect(await code.innerText()).not.toBe(draft?.code);
  await page.getByRole("button", { name: copy.ownership.code.pasted }).click();
  await expect(page.locator("[data-step]")).toHaveAttribute(
    "data-step",
    "confirm",
  );
  expect((await requestsOf(accountId))[0]?.status).toBe("pending");
  await page.getByRole("link", { name: copy.hub.return }).click();
  // the target page is on screen before the database is written and the page loaded (L2FT-1)
  await expect(title(page)).toHaveText(copy.hub.title);
  await open(page, NETWORKS_STEP.fr);

  // The agent refuses (the database writes what his door writes): the reason, its text, what to do next,
  // the way to ask again; asked again at once, the delay left is the real Retry-After (RG56, RG57, RG60).
  const [sent] = await requestsOf(accountId);
  await refuseAsAgent(sent!.id, agent.accountId, "ownership_not_proven");
  await reload(page);
  // a refusal is taken up again from the row too (RUF-fix-13)
  await expectHead(headOf("instagram"), [
    toComplete,
    selectBranch(frCreatorProfile.networks.verif.resume, "other"),
  ]);
  // innerText reads what is shown only: the page of the network opens first, or this would read nothing (D100)
  await openNetworkRow(page, "instagram");
  // the profile dates the refusal; its reason and what next are read on the hub (RUF-04)
  await expect(
    accountRow(page).locator('[data-request="refused"]'),
  ).toContainText(fixed(copy.state.refused));
  await expectNothingForbidden(page, "[data-verification-line=instagram]");
  await open(page, HUB.fr);
  const refusal = accountRow(page).locator(
    '[data-reason="ownership_not_proven"]',
  );
  await expect(refusal).toContainText(copy.refusal.reason.ownership_not_proven);
  await expect(refusal).toContainText(copy.refusal.next.restartOwnership);
  await expectNothingForbidden(page, "[data-verification-line=instagram]");
  await open(page, `${JOURNEY.fr}?network=instagram`);
  await expect(page.locator('[data-request="refused"]')).toContainText(
    copy.refusal.reason.ownership_not_proven,
  );
  await page
    .getByRole("button", { name: copy.ownership.affirm.continue })
    .click();
  await expect(page.locator('[data-failure="retryLater"]')).toContainText(
    /dans 24\sheures/,
  );
  expect((await requestsOf(accountId))[0]?.status).toBe("rejected");

  // The badge, granted by an agent: the complete date, the explanation beside it, and the end of the
  // journey says the code can leave the bio (RG24).
  await grantAsAgent(accountId, agent.accountId);
  await reload(page);
  await expect(
    page.getByRole("heading", { name: copy.ownership.done.title }),
  ).toBeVisible();
  await expect(page.locator('[data-badge="account_verified"]')).toContainText(
    new RegExp(`Compte vérifié — ${network}, le \\d{1,2}(er)? \\S+ 20\\d\\d`),
  );
  await expect(main.getByText(copy.ownership.done.removeCode)).toBeVisible();
  await page.getByRole("link", { name: copy.hub.return }).click();
  await expect(title(page)).toHaveText(copy.hub.title);
  await open(page, NETWORKS_STEP.fr);
  // the badge is told in the head, word for word and dated; the audience, which nobody asked for, says nothing
  await expectHead(headOf("instagram"), [
    toComplete,
    new RegExp(
      String.raw`^${copy.verif.badge.accountVerified.label
        .split("{date}")[0]!
        .replace("{network}", network)}\d{1,2}(er)? \S+ 20\d\d$`,
    ),
  ]);
  // A second account of the same network says nothing of a verification: the line that speaks for the network keeps it
  await withSql((sql) =>
    seedNetworkLine(sql, accountId, "instagram", "camille_voyage"),
  );
  await reload(page);
  const instagramHeads = page.locator('li[data-network-line="instagram"]');
  await expect(instagramHeads).toHaveCount(2);
  await expect(instagramHeads.first().locator("ul")).toContainText(
    copy.verif.badge.accountVerified.label.split(" — ")[0]!,
  );
  await expectHead(instagramHeads.nth(1), [toComplete]);
  await openNetworkRow(page, "instagram");
  await expect(accountRow(page).locator("[data-badge]")).toContainText(
    copy.verif.badge.accountVerified.help,
  );
  await expect(accountRow(page).locator("a")).toHaveCount(0);
  // the audience still waits for its own journey, but no longer for the account
  await expect(audienceRow(page)).toContainText(copy.line.absent.audience);
});

test("a creator proves the ownership of a network account in English, from the line to the badge, then appeals a badge withdrawn by INFLUXX's own error (08 RG73, RG77, RG93, RG96, RG97, CA52; E14.4-CA02, E14.4-CA05)", async ({
  page,
}) => {
  const copy = COPY.en.own;
  const network = COPY.en.brand.reference.network.instagram;
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await seedLines(accountId, false);
  const agent = await seedColleague("agent", "Noa");
  // Another line whose badge INFLUXX withdrew by its own error, read at the end of the case (RG73, RG77).
  const badgeId = await withSql(async (sql) => {
    await seedNetworkLine(sql, accountId, "tiktok", "camille_tt");
    return seedRevokedBadge(sql, accountId, agent.accountId, {
      networkCode: "tiktok",
      reason: "influx_error",
      memberMessage: null,
    });
  });

  await open(page, NETWORKS_STEP.en);
  await expect(title(page)).toHaveText(enCreatorProfile.page.title);
  await openNetworkRow(page, "instagram");
  await expectCheckZoneAffirm(page, "en");
  await open(page, `${JOURNEY.en}?network=instagram`);
  await expect(title(page)).toHaveText(
    copy.ownership.title.replace("{network}", network),
  );
  const main = page.getByRole("main");
  await expect(
    main.getByText(copy.ownership.affirm.not.authenticity, { exact: true }),
  ).toBeVisible();
  await expect(page.locator("[data-preview]")).toContainText(
    new RegExp(`Account verified — ${network}, on \\w+ \\d{1,2}, 20\\d\\d`),
  );
  await expectNothingForbidden(page);
  await expectAxe(page, "ownership, screen 1, en", WIDTHS);
  await page
    .getByRole("button", { name: copy.ownership.affirm.continue })
    .click();
  await expect(
    page.locator("[data-ownership-code] [data-code-box-value]"),
  ).toHaveText(/^INFLUX-[2-9A-HJKMNP-Z]{8}$/);
  await expect(
    main.getByText(copy.ownership.code.where.instagram),
  ).toBeVisible();
  await expect(main.getByText(copy.verif.ownership.neverAsk)).toBeVisible();
  await expectAxe(page, "ownership, screen 2, en", WIDTHS);
  await page.getByRole("button", { name: copy.ownership.code.pasted }).click();
  await expect(main.getByText(copy.ownership.confirm.body)).toBeVisible();
  await expectAxe(page, "ownership, screen 3, en", WIDTHS);

  expect((await requestsOf(accountId))[0]?.status).toBe("pending");

  await grantAsAgent(accountId, agent.accountId);
  await open(page, NETWORKS_STEP.en);
  await openNetworkRow(page, "instagram");
  await expect(accountRow(page).locator("[data-badge]")).toContainText(
    new RegExp(`Account verified — ${network}, on \\w+ \\d{1,2}, 20\\d\\d`),
  );

  // The withdrawn badge of the other line: its reason with the apologies and no accusation (RG73), the
  // window written, then the contest and its outcome with a motive (RG77, CA52, CA53).
  await openNetworkRow(page, "tiktok");
  await expect(
    page.locator('[data-verification-line="tiktok"] [data-revocation]'),
  ).toContainText(fixed(copy.hub.revokedOn));
  await open(page, HUB.en);
  const withdrawn = page.locator(
    '[data-verification-line="tiktok"] [data-contestable="revocation"]',
  );
  const withdrawnLine = page.locator('[data-verification-line="tiktok"]');
  await expect(withdrawnLine).toContainText(
    copy.verif.revoked.notice.replace(
      "{reason}",
      copy.revocation.reason.influx_error,
    ),
  );
  await expect(withdrawn.locator("[data-appeal-window]")).toHaveText(
    copy.verif.dispute.open,
  );
  await expect(withdrawnLine).not.toContainText(
    copy.revocation.reason.terms_breach,
  );
  await withdrawn.getByRole("link", { name: copy.appeal.cta }).click();
  await expect(page).toHaveURL(
    new RegExp(`/en/account/profile/verification/appeal\\?badge=${badgeId}$`),
  );
  await expect(title(page)).toHaveText(copy.appeal.title);
  await expect(main.locator('[data-about="revocation"]')).toContainText(
    copy.appeal.about.revocation
      .replace("{badge}", copy.appeal.badgeName.account_verified)
      .replace("{network}", COPY.en.brand.reference.network.tiktok)
      .split("{date}")[0] ?? "",
  );
  await expectAxe(page, "appeal, en", WIDTHS);

  // « Another reason » asks for his own words: nothing is sent without, and the focus goes to the field.
  await main.getByRole("radio", { name: copy.appeal.reason.other }).check();
  await main.getByRole("button", { name: copy.appeal.form.submit }).click();
  await expect(main.getByText(copy.appeal.problem.text)).toBeVisible();
  await expect(page.locator("#appeal-text")).toBeFocused();
  expect(await disputesOf(accountId)).toEqual([]);
  await page
    .locator("#appeal-text")
    .fill("The badge was withdrawn by mistake.");
  await main.getByRole("button", { name: copy.appeal.form.submit }).click();
  await expect(
    page.getByRole("heading", { name: copy.appeal.sent.title }),
  ).toBeVisible();
  expect(await disputesOf(accountId)).toEqual([
    {
      state: "open",
      reason: "other",
      text: "The badge was withdrawn by mistake.",
      kind: "revocation",
    },
  ]);
  await upholdDispute(accountId, agent.accountId);
  const appealUrl = page.url();
  await main.getByRole("link", { name: copy.hub.return, exact: true }).click();
  await expect(title(page)).toHaveText(copy.hub.title);
  // followed up on its row of the hub, nothing left to contest
  await expect(
    page.locator('[data-verification-line="tiktok"] [data-dispute="upheld"]'),
  ).toContainText(fixed(copy.appeal.state.decided));
  await expect(page.locator("[data-contestable]")).toHaveCount(0);

  // E14.4-CA05: the issue upheld on the screen of the contest, with the way to ask again.
  await open(page, appealUrl);
  await expect(
    page.getByRole("heading", { name: copy.appeal.outcome.title }),
  ).toBeVisible();
  await expect(main.locator('[data-outcome="new_request_needed"]')).toHaveText(
    copy.appeal.outcome.new_request_needed,
  );
  await expect(main.locator("[data-appeal-restart]")).toHaveAttribute(
    "href",
    /\/en\/account\/profile\/verification\/ownership\?network=tiktok$/,
  );
});

test("E14.3-T01, E14.3-T02, E14.3-CA01, E14.3-CA02, E14.3-CA03, E14.3-CA04, E14.3-CA05, E14.3-CA06, E14.3-CA07, RUI-T1, RUI-T2, RUI-AX: a creator deposits the evidence of an audience in French on one page, from the condition to the badge, a refused PDF costing nothing and no file name ever sent or shown (08 RG12, RG19, RG31 à RG36, RG85, RG87, RG95, RG96; 18 T9.9)", async ({
  page,
}) => {
  const copy = COPY.fr.own;
  const network = COPY.fr.brand.reference.network.instagram;
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await seedLines(accountId, false);
  const agent = await seedColleague("agent", "Noa");
  const main = page.getByRole("main");
  const puts: Record<string, string>[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/evidence")) {
      void request.allHeaders().then((headers) => puts.push(headers));
    }
  });
  // RUI-T2: the files are chosen under a name that must never leave the picker, neither to the network, the page,
  // the storage of the browser nor its console (F0 Q4, RUI-S §3).
  const MARKER = "NOM-MARQUEUR-rui-t2";
  const logged: string[] = [];
  page.on("console", (message) => logged.push(message.text()));
  const nowhere = async (where: string) => {
    expect(await page.content(), where).not.toContain(MARKER);
  };

  // The condition is written before any button (RG12): no request, no deposit, a way to the account.
  await open(page, `${AUDIENCE.fr}?network=instagram`);
  await expect(title(page)).toHaveText(
    copy.audience.title.replace("{network}", network),
  );
  await expect(page.locator("[data-audience-locked]")).toHaveText(
    copy.audience.locked.body.replace("{network}", network),
  );
  await expect(
    page.getByRole("link", {
      name: copy.audience.locked.cta.replace("{network}", network),
    }),
  ).toHaveAttribute(
    "href",
    /\/fr\/compte\/profil\/verification\/propriete\?network=instagram$/,
  );
  await expect(page.locator("[data-step]")).toHaveCount(0);
  expect(await audienceRequestsOf(accountId)).toEqual([]);

  // The account verified: what the badge states and what a brand reads, before anything is asked (RG96).
  await grantAsAgent(accountId, agent.accountId);
  await reload(page);
  for (const text of [
    copy.audience.affirm.intro.replace("{network}", network),
    copy.ownership.affirm.not.authenticity,
    copy.audience.preview.public.bands,
    copy.audience.preview.internal.pieces,
    copy.audience.preview.internal.gap,
    copy.verif.evidence.freshness,
  ]) {
    await expect(main.getByText(text, { exact: true })).toBeVisible();
  }
  await expect(page.locator("[data-preview]")).toContainText(
    new RegExp(
      `Audience vérifiée — ${network}, le \\d{1,2}(er)? \\S+ 20\\d\\d`,
    ),
  );
  await expectNothingForbidden(page);
  expect(await audienceRequestsOf(accountId)).toEqual([]);
  await expectAxe(page, "audience, screen 1, fr", WIDTHS);
  await expectHeadingOrder(page, "audience, screen 1, fr");

  // The deposit: the instructions are the screen (RG87), the piece expected on Instagram (RG32); the request is
  // opened at the button alone, once at a double click too (E14-Q2, RUI-S §1).
  await page
    .getByRole("button", { name: copy.audience.affirm.continue })
    .dblclick();
  await expect(page.locator("[data-step]")).toHaveAttribute(
    "data-step",
    "deposit",
  );
  // RUI-T1: what the badge states and does not state, what a brand reads and never reads, the instructions and the
  // privacy of the deposit, word for word, open and visible above the deposit (RG1, RG2, RG5, RG87, RG96; RUI-S §2).
  const not = copy.ownership.affirm.not;
  const preview = copy.audience.preview;
  const instructions = copy.audience.deposit.instructions;
  for (const text of [
    copy.audience.affirm.intro,
    ...Object.values(copy.audience.affirm.items),
    not.title,
    not.authenticity,
    not.stability,
    not.performance,
    not.quality,
    not.commitments,
    preview.help,
    ...Object.values(preview.public),
    ...Object.values(preview.internal),
    instructions.see.title,
    instructions.see.text,
    instructions.hide.title,
    instructions.hide.text,
    instructions.never.title,
    instructions.never.text,
    instructions.why,
    copy.audience.deposit.private,
  ]) {
    await expect(
      main.getByText(text.replace("{network}", network), { exact: true }),
    ).toBeVisible();
  }
  await expect(
    main.getByRole("heading", { name: copy.audience.affirm.title }),
  ).toBeAttached();
  for (const part of [
    instructions.see,
    instructions.hide,
    instructions.never,
  ]) {
    await expect(page.locator("[data-instructions]")).toContainText(part.title);
    await expect(page.locator("[data-instructions]")).toContainText(part.text);
  }
  await expect(page.locator('[data-expected="instagram"]')).toHaveText(
    copy.audience.deposit.expected.instagram,
  );
  await expect(
    main.getByText(copy.audience.deposit.formats.replace("{size}", "8")),
  ).toBeVisible();
  await expectNothingForbidden(page);
  expect(await audienceRequestsOf(accountId)).toHaveLength(1);
  expect((await audienceRequestsOf(accountId))[0]).toMatchObject({
    status: "draft",
    active: 0,
  });
  const picker = page.locator("input[type=file]");

  // A PDF is refused with its own words and costs nothing: no piece, nothing kept (RG34, RG95, CA67).
  await picker.setInputFiles({ ...PDF_REPORT, name: `${MARKER}.pdf` });
  await expect(
    page.locator('[data-evidence-failure="unsupported_type"]'),
  ).toHaveText(copy.audience.errors.unsupported_type);
  await expect(page.locator("[data-piece]")).toHaveCount(0);
  await nowhere("a file not taken");
  // nothing to send: the button says it (`aria-disabled`, still pressed by a member), the reason under it, the focus
  // on the action of the file not taken (CA05)
  await page
    .getByRole("button", { name: copy.audience.deposit.submit })
    .click({ force: true });
  await expect(main.getByText(copy.audience.deposit.submitHelp)).toBeVisible();
  await expect(
    page.getByRole("button", { name: copy.audience.deposit.attempt.dismiss }),
  ).toBeFocused();
  expect((await audienceRequestsOf(accountId))[0]?.status).toBe("draft");
  expect((await audienceRequestsOf(accountId))[0]?.active).toBe(0);
  await page
    .getByRole("button", { name: copy.audience.deposit.attempt.dismiss })
    .click();
  await expect(page.locator("[data-attempt]")).toHaveCount(0);

  // A real image held on its way (sending), a PDF behind it (waiting): the image re-encoded by the API and shown by
  // its numbers, never by a name, the PDF refused beside it without costing it (RG35, RG85, RG95, CA67); the bytes
  // leave as they were chosen, without a declared type or a name.
  const image = readFileSync(EVIDENCE_FIXTURE);
  const bodies: { url: string; body: Buffer | null }[] = [];
  let release: () => void = () => undefined;
  const held = new Promise<void>((done) => {
    release = done;
  });
  const EVIDENCE_ROUTE = "**/api/v1/me/verification/requests/*/evidence";
  await page.route(EVIDENCE_ROUTE, async (route) => {
    bodies.push({
      url: route.request().url(),
      body: route.request().postDataBuffer(),
    });
    await held;
    await route.continue();
  });
  await picker.setInputFiles([
    { name: `${MARKER}-1.jpg`, mimeType: "image/jpeg", buffer: image },
    { ...PDF_REPORT, name: `${MARKER}-2.pdf` },
  ]);
  await expect(page.locator('[data-attempt="sending"]')).toHaveCount(1);
  await expect(page.locator('[data-attempt="waiting"]')).toHaveCount(1);
  await nowhere("a file sending, another waiting");
  expect(await picker.inputValue()).toBe("");
  release();
  await expect(page.locator("[data-piece]")).toHaveCount(1);
  await expect(
    page.locator(
      '[data-attempt="failed"][data-failure-key="unsupported_type"]',
    ),
  ).toHaveCount(1);
  await page.unroute(EVIDENCE_ROUTE);
  expect(bodies.map((sent) => sent.url).join(" ")).not.toContain(MARKER);
  expect(bodies[0]?.body?.equals(image)).toBe(true);
  expect(bodies[1]?.body?.equals(PDF_REPORT.buffer)).toBe(true);
  await nowhere("a piece deposited beside a file not taken");
  await page
    .getByRole("button", { name: copy.audience.deposit.attempt.dismiss })
    .click();
  await expect(page.locator("[data-attempt]")).toHaveCount(0);
  await expect(page.locator("[data-piece]")).toContainText(
    /Capture 1 : \d+ × \d+ px, \d+\s?ko/i,
  );
  await expect(main.getByText(/1 capture déposée/)).toBeVisible();
  expect(puts.at(-1)?.["content-type"]).toBe("application/octet-stream");
  expect(JSON.stringify(puts)).not.toMatch(/geotagged|rapport-agence/);
  expect(JSON.stringify(puts)).not.toContain(MARKER);
  expect(await main.innerText()).not.toMatch(/geotagged|rapport-agence/);
  expect(
    await page.evaluate(() =>
      // eslint-disable-next-line no-restricted-globals -- RUI-T2 reads the storage to prove it holds no file name
      JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
    ),
  ).not.toContain(MARKER);
  expect((await audienceRequestsOf(accountId))[0]).toMatchObject({
    status: "draft",
    active: 1,
  });
  await sendButtonSettled(page, copy.audience.deposit.submit);
  // from here on the journey runs at 375 px: that width comes last in each pass, which gives it back
  await expectAxe(page, "audience, screen 2, fr", [1440, 375]);

  // The request is sent; an agent has the last word, the database writes what his door writes.
  await page
    .getByRole("button", { name: copy.audience.deposit.submit })
    .click();
  await expect(main.getByText(copy.audience.sent.body)).toBeVisible();
  await expect(main.getByText(copy.verif.request.pending)).toBeVisible();
  // in review: the pieces read only, nothing to add or withdraw
  await expect(page.locator("[data-pieces] [data-piece]")).toHaveCount(1);
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  await expect(
    main.getByRole("button", { name: copy.audience.deposit.pieces.remove }),
  ).toHaveCount(0);
  await expectAxe(page, "audience, in review, fr", [1440, 375]);
  await nowhere("in review");
  expect(logged.join("\n")).not.toContain(MARKER);
  const [sent] = await audienceRequestsOf(accountId);
  expect(sent).toMatchObject({ status: "pending", active: 1 });

  // Refused for a piece too wide: the reason, what to do next, the way to deposit again (RG56, RG57).
  await refuseAsAgent(sent!.id, agent.accountId, "evidence_too_wide");
  await open(page, NETWORKS_STEP.fr);
  await openNetworkRow(page, "instagram");
  await expect(
    audienceRow(page).locator('[data-request="refused"]'),
  ).toContainText(fixed(copy.state.refused));
  await expectStateReadOnly(page, "fr");
  await open(page, HUB.fr);
  const refusal = audienceRow(page).locator(
    '[data-reason="evidence_too_wide"]',
  );
  await expect(refusal).toContainText(copy.refusal.reason.evidence_too_wide);
  await expect(refusal).toContainText(copy.refusal.next.redeposit);
  await expect(
    audienceRow(page).locator("[data-verification-action]"),
  ).toContainText(copy.line.cta.audienceRestart);
  await expectNothingForbidden(page, "[data-verification-line=instagram]");
  // and on the journey itself: the refusal alone, its reason, what next, a new deposit at a button (E14.3-CA06)
  await open(page, `${AUDIENCE.fr}?network=instagram`);
  const refused = main.locator(
    '[data-request="refused"][data-reason="evidence_too_wide"]',
  );
  await expect(refused).toContainText(copy.refusal.next.redeposit);
  await expect(
    refused.getByRole("button", { name: copy.line.cta.audienceRestart }),
  ).toBeVisible();
  // with the contest of that refusal and its closing day (E14.3-CA06)
  const contest = refused.locator('[data-appeal-link="refusal"]');
  await expect(contest).toBeVisible();
  await expect(contest).toContainText(copy.appeal.cta);
  await expect(refused.getByText(fixed(copy.appeal.until))).toBeVisible();
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  await expectAxe(page, "audience, refused, fr", [1440, 375]);

  // The badge: the date, the network, the period and the source with the authenticity sentence at the
  // same place (RG4, RG5, RG10); only an agent grants it.
  await grantAudienceAsAgent(accountId, agent.accountId);
  await open(page, `${AUDIENCE.fr}?network=instagram`);
  await expect(
    page.getByRole("heading", { name: copy.audience.done.title }),
  ).toBeVisible();
  const badge = page.locator('[data-badge="audience_verified"]');
  await expect(badge).toContainText(
    new RegExp(
      `Audience vérifiée — ${network}, le \\d{1,2}(er)? \\S+ 20\\d\\d`,
    ),
  );
  await expect(badge).toContainText(`tableau de bord ${network}, période du`);
  await expect(badge).toContainText(
    "INFLUXX ne se prononce pas sur l'authenticité des abonnés",
  );
  await expect(main.getByText(/Ce badge arrive à échéance le/)).toBeVisible();
  await expectAxe(page, "audience, granted, fr", [1440, 375]);
});

test("E14.3-T02, RUI-AX: a creator deposits the evidence of an audience in English: the condition lifted, one image, the request sent (08 RG87, RG93, RG96)", async ({
  page,
}) => {
  const copy = COPY.en.own;
  const network = COPY.en.brand.reference.network.instagram;
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await seedLines(accountId, false);
  const agent = await seedColleague("agent", "Noa");
  await grantAsAgent(accountId, agent.accountId);

  await open(page, NETWORKS_STEP.en);
  await openNetworkRow(page, "instagram");
  await expect(audienceRow(page)).toContainText(copy.line.absent.audience);
  await expectStateReadOnly(page, "en");
  await open(page, `${AUDIENCE.en}?network=instagram`);
  const main = page.getByRole("main");
  await expect(
    main.getByText(copy.ownership.affirm.not.authenticity, { exact: true }),
  ).toBeVisible();
  await expect(page.locator("[data-preview]")).toContainText(
    new RegExp(`Audience verified — ${network}, on \\w+ \\d{1,2}, 20\\d\\d`),
  );
  await expectNothingForbidden(page);
  await page
    .getByRole("button", { name: copy.audience.affirm.continue })
    .click();
  await expect(
    main.getByText(copy.audience.deposit.formats.replace("{size}", "8")),
  ).toBeVisible();
  await expect(page.locator("[data-instructions]")).toContainText(
    copy.audience.deposit.instructions.hide.text,
  );
  await page.locator("input[type=file]").setInputFiles(EVIDENCE_FIXTURE);
  await expect(page.locator("[data-piece]")).toContainText(
    /Screenshot 1: \d+ × \d+ px, \d+\s?kB/,
  );
  await sendButtonSettled(page, copy.audience.deposit.submit);
  await expectAxe(page, "audience, screen 2, en", WIDTHS);
  await page
    .getByRole("button", { name: copy.audience.deposit.submit })
    .click();
  await expect(main.getByText(copy.audience.sent.body)).toBeVisible();
  await expectAxe(page, "audience, in review, en", WIDTHS);
  expect((await audienceRequestsOf(accountId))[0]).toMatchObject({
    status: "pending",
    active: 1,
  });
});

test("RUH-T9, RUH-AX: step « Réseaux » prepares the checks and one click sends them with the profile, in French: no visit opens a code, a capture without its name, a grouped refusal with the focus, then the confirmation and « Mes vérifications » (D101; F0 Q12; E03.9; E14-Q2)", async ({
  page,
}) => {
  const copy = COPY.fr.own;
  const profile = frCreatorProfile;
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await seedCreatorWithoutPortfolio(page, accountId, null);
  await depositVisuals(page, 3);
  const MARKER = "NOM-MARQUEUR-ruh-t9";
  // the requests a gesture opens, the sendings of the profile and anything that would carry the name of the file
  const opened: string[] = [];
  const submits: string[] = [];
  const named: string[] = [];
  page.on("request", (sent) => {
    const path = new URL(sent.url()).pathname;
    if (
      sent.method() === "POST" &&
      path === "/api/v1/me/verification/requests"
    ) {
      opened.push(path);
    }
    if (path.endsWith("/creator-profile/submit")) {
      submits.push(sent.postData() ?? "");
    }
    if (`${sent.url()} ${JSON.stringify(sent.headers())}`.includes(MARKER)) {
      named.push(path);
    }
  });

  // The row says the check left to ask; its page, visited and reloaded, opens nothing (E14-Q2).
  await open(page, NETWORKS_STEP.fr);
  const row = page.locator('li[data-network-line="instagram"]').first();
  await expectHead(row, [
    profile.summary.complete,
    profile.networkCheck.toRequest,
  ]);
  await openNetworkRow(page, "instagram");
  await expectCheckZoneAffirm(page, "fr");
  await reload(page);
  await expectCheckZoneAffirm(page, "fr");
  expect(opened).toEqual([]);

  // The code is born of the gesture alone, a double click opening one request; it takes the focus.
  await page.locator("button[data-get-code]").dblclick();
  const zone = page.locator(
    '[data-verification-line="instagram"][data-check-zone="code"]',
  );
  await expect(
    zone.locator("[data-ownership-code] [data-code-box-value]"),
  ).toHaveText(/^INFLUX-[2-9A-HJKMNP-Z]{8}$/);
  await expect(
    zone.getByRole("heading", { name: copy.ownership.code.label }),
  ).toBeFocused();
  expect(opened).toHaveLength(1);
  await expect(zone.getByText(profile.networkCheck.stepSend)).toBeVisible();

  // A capture, deposited on its draft, said « Capture 1 », its name never sent nor shown (S-8).
  await zone.locator("[data-captures] input[type=file]").setInputFiles({
    name: `${MARKER}.jpg`,
    mimeType: "image/jpeg",
    buffer: readFileSync(EVIDENCE_FIXTURE),
  });
  await expect
    .poll(async () => (await audienceRequestsOf(accountId))[0]?.active)
    .toBe(1);
  expect(opened).toHaveLength(2);
  const readyOne = selectBranch(profile.networkCheck.ready, "one").replace(
    "#",
    "1",
  );
  await expect(page.locator("[data-network-states]")).toContainText(readyOne);
  await expectAxe(page, "networks step, code and capture, fr", WIDTHS);
  expect(await page.content()).not.toContain(MARKER);

  // « Publier »: what leaves with the profile, then one button; the code ran out meanwhile, so nothing is sent and
  // the refusal says where, its link giving the gesture the focus (G5).
  const [ownership] = await requestsOf(accountId);
  const [audience] = await audienceRequestsOf(accountId);
  // RUH-T5, RUHT-4 (RUHU-2, reported and not corrected here): the read of the verifications fails (that call alone is
  // answered, and the sending of the profile is answered by the double so that nothing leaves): the block says nothing of
  // the checks, offers the profile alone, and « Envoyer mon profil » leaves with no request, then says the profile only
  const unreadable = /\/api\/v1\/me\/verification$/;
  const sending = /\/api\/v1\/me\/creator-profile\/submit$/;
  // The answer is held first: while the verifications load the button says it is not ready, never taking a click it
  // would drop (R6f).
  let answerRead = () => {};
  const held = new Promise<void>((resolve) => {
    answerRead = resolve;
  });
  await page.route(unreadable, async (route) => {
    await held;
    await route.fulfill({
      status: 500,
      json: { error: { code: "internal_error", message: "refused" } },
    });
  });
  await page.route(sending, (route) =>
    route.fulfill({
      json: { status: "pending_review", missing: [], refusals: [] },
    }),
  );
  await open(page, `${PROFILE.fr}?step=verifier`);
  const alone = page.getByRole("button", {
    name: profile.publish.submitProfile,
  });
  await expect(alone).toBeVisible();
  await expect(alone).toHaveAttribute("aria-disabled", "true");
  answerRead();
  await expect(alone).not.toHaveAttribute("aria-disabled");
  await expect(page.locator("[data-publish-contents]")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: profile.publish.submitAll }),
  ).toHaveCount(0);
  await alone.click();
  // the answer of the double is read (the profile itself is not sent, so the screen keeps its state): nothing says
  // the checks stayed behind, no failure either, and the call left with no identifier of a request
  await expect.poll(() => submits.length).toBe(1);
  await expect(alone).toBeVisible();
  await expect(page.locator("[data-sent-all]")).toHaveCount(0);
  await expect(page.getByText(profile.publish.failed)).toHaveCount(0);
  expect(submits).toEqual([""]);
  expect((await requestsOf(accountId))[0]?.status).toBe("draft");
  await page.unroute(unreadable);
  await page.unroute(sending);
  submits.length = 0;
  await open(page, `${PROFILE.fr}?step=verifier`);
  await expect(page.locator("[data-publish-contents]")).toContainText(readyOne);
  const send = page.getByRole("button", { name: profile.publish.submitAll });
  await withSql(
    (sql) => sql`
      update verification.ownership_codes
         set created_at = now() - interval '3 days', expires_at = now() - interval '1 minute'
       where request_id = ${ownership!.id}`,
  );
  await send.click();
  const refused = page.locator("[data-publish-refused]");
  await expect(refused).toBeFocused();
  await expect(refused).toContainText(profile.publish.refused.title);
  await expect(
    refused.locator('[data-refused-line="instagram"]').first(),
  ).toContainText(copy.verif.request.expired);
  expect(submits).toHaveLength(1);
  expect((await requestsOf(accountId))[0]?.status).toBe("draft");
  await expectAxe(page, "my profile, grouped refusal, fr", WIDTHS);
  await refused
    .getByRole("link", { name: new RegExp(profile.publish.refused.fix) })
    .first()
    .click();
  await expect(page).toHaveURL(/\?step=3&network=instagram$/);
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ""))
    .toMatch(/^creator-network-.+-check-renew$/);
  await page.locator(":focus").click();
  await expect(
    zone.locator("[data-ownership-code] [data-code-box-value]"),
  ).toHaveText(/^INFLUX-[2-9A-HJKMNP-Z]{8}$/);

  // One click, a double one included, sends the profile and its two requests in one call (G1, G2).
  await open(page, `${PROFILE.fr}?step=verifier`);
  await send.dblclick();
  const sentTitle = page.locator("[data-sent-title]");
  await expect(sentTitle).toBeFocused();
  await expect(sentTitle).toHaveText(profile.publish.sentAll.title);
  expect(submits).toHaveLength(2);
  expect(
    [
      ...(JSON.parse(submits[1]!) as { requestIds: string[] }).requestIds,
    ].sort(),
  ).toEqual([ownership!.id, audience!.id].sort());
  expect((await requestsOf(accountId))[0]?.status).toBe("pending");
  expect((await audienceRequestsOf(accountId))[0]).toMatchObject({
    status: "pending",
    active: 1,
  });
  expect(named).toEqual([]);

  // « Mes vérifications » takes the requests up.
  await page.locator("[data-sent-all] a").click();
  await expect(title(page)).toHaveText(copy.hub.title);
  await expect(accountRow(page)).toContainText(
    fixed(copy.state.requested).replace(/\s+$/, ""),
  );
});
