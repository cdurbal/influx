// The life of a creator's badge and the contest of a decision (docs/mvp/08 RG10, RG70, RG73, RG77, RG78,
// RG93, CA46, CA48, CA52; 17 §5.3; jalons/l2f, commit 17), in French, against the real API and
// the local stack, and the texts of the locale files, never copies. The states a badge is in after the
// worker's task or the 2V of a colleague (« à rafraîchir », « à reconfirmer », withdrawn), a refusal and a
// decided contest are written by the database as those doors would (support/verification-cycle.ts): what is
// proven here is what the creator reads and does, never the doors. A line with a badge to refresh (the end
// of its grace written, a redeposit offered WITHOUT the proof of ownership), a line to reconfirm, a refusal
// contested (the confirmation, then the follow-up on the line), a verification an agent opened (its code
// read on screen 3, L2FU-1), a renewal of an audience refused then redeposited (E14.3-T03). The withdrawn
// badge, its apologies and its contest, in English, extend the English case of verification-creator.spec.ts.
// No agent, no decider, no amount, rate or price anywhere (D78).
import { seedMember } from "./support/account";
import { retireInternals, seedColleague } from "./support/backoffice";
import { expect, open, test, title } from "./support/journey";
import {
  accountRow,
  audienceRow,
  AUDIENCE,
  COPY,
  expectAxe,
  expectNothingForbidden,
  expectStateReadOnly,
  fixed,
  HUB,
  NETWORKS_STEP,
  openNetworkRow,
  seedLines,
  WIDTHS,
} from "./support/verification";
import {
  decideDisputeOfRefusal,
  disputesOf,
  graceEndOf,
  seedAgentOpenedRequest,
  seedBadge,
  seedNetworkLine,
  seedRefusal,
  withSql,
} from "./support/verification-cycle";

test.afterAll(async () => {
  await retireInternals();
});

const lineRow = (
  page: Parameters<typeof accountRow>[0],
  networkCode: string,
  level: "account_verified" | "audience_verified" = "account_verified",
) =>
  page.locator(
    `[data-verification-line="${networkCode}"] [data-verification-row="${level}"]`,
  );

test("a creator redeposits a badge to refresh without proving ownership again, sees a line to reconfirm, then contests a refusal, in French (08 RG10, RG70, RG77, RG78, RG93, CA46, CA48, CA52; E14.1-T03, E14.3-T03, E14.4-T01, E14.4-T02, E14.4-T03; E14.1-CA02, E14.1-CA04, E14.1-CA06, E14.3-CA06, E14.4-CA01, E14.4-CA02, E14.4-CA03, E14.4-CA04, E14.4-CA05)", async ({
  page,
}) => {
  const copy = COPY.fr.own;
  const network = COPY.fr.brand.reference.network;
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await seedLines(accountId, false);
  const agent = await seedColleague("agent", "Noa");
  const { requestId, graceEndAt, openedCode } = await withSql(async (sql) => {
    await seedNetworkLine(sql, accountId, "tiktok", "camille_tt");
    await seedNetworkLine(sql, accountId, "youtube", "camille_yt");
    await seedNetworkLine(sql, accountId, "twitch", "camille_tw");
    await seedBadge(sql, accountId, agent.accountId, {
      networkCode: "instagram",
      level: "account_verified",
      state: "active",
    });
    await seedBadge(sql, accountId, agent.accountId, {
      networkCode: "instagram",
      level: "audience_verified",
      state: "to_refresh",
    });
    await seedBadge(sql, accountId, agent.accountId, {
      networkCode: "youtube",
      level: "account_verified",
      state: "to_reconfirm",
    });
    return {
      requestId: await seedRefusal(
        sql,
        accountId,
        agent.accountId,
        "tiktok",
        "ownership_not_proven",
      ),
      graceEndAt: (await graceEndOf(sql, accountId)).toISOString(),
      openedCode: await seedAgentOpenedRequest(
        sql,
        accountId,
        agent.accountId,
        "twitch",
      ),
    };
  });

  // The audience past its 90 days: written « à rafraîchir » with its date, until when it stays shown (the
  // end of its grace), and the ownership of the account untouched (RG70, RG71, RG93, CA46).
  await open(page, NETWORKS_STEP.fr);
  await openNetworkRow(page, "instagram");
  const audience = audienceRow(page).locator(
    '[data-badge="audience_verified"]',
  );
  await expect(audience).toContainText(
    new RegExp(
      "Audience vérifiée le \\d{1,2}(er)? \\S+ 20\\d\\d — vérification à rafraîchir\\.",
    ),
  );
  const graceEnd = await page.evaluate(
    ([instant]) =>
      new Intl.DateTimeFormat("fr", { dateStyle: "long" }).format(
        new Date(instant ?? ""),
      ),
    [graceEndAt],
  );
  await expect(
    audience.locator('[data-badge-notice="verif.expiry.toRefresh"]'),
  ).toHaveText(copy.verif.expiry.toRefresh.replace("{date}", graceEnd));
  await expect(
    accountRow(page).locator('[data-badge="account_verified"]'),
  ).toContainText(`Compte vérifié — ${network.instagram}, le `);
  await expect(accountRow(page).locator("[data-badge-notice]")).toHaveCount(0);

  // Another line: the account to reconfirm after a changed handle, written with what to do (RG78).
  await openNetworkRow(page, "youtube");
  const reconfirm = lineRow(page, "youtube");
  await expect(
    reconfirm.locator('[data-badge-state="to_reconfirm"]'),
  ).toContainText("à reconfirmer après un changement d'identifiant");
  await expect(
    reconfirm.locator('[data-badge-notice="verif.reconfirm.notice"]'),
  ).toHaveText(
    copy.verif.reconfirm.notice.replace("{network}", network.youtube),
  );
  // The profile only reads: every gesture is on the hub (RUF-04).
  await expectStateReadOnly(page, "fr", "youtube");

  // A refusal, dated on its line; its reason and its contest are read on the hub.
  await openNetworkRow(page, "tiktok");
  await expect(
    lineRow(page, "tiktok").locator('[data-request="refused"]'),
  ).toContainText(fixed(copy.state.refused));
  // innerText reads what is shown only: the row opens first, or this would read nothing
  await openNetworkRow(page, "instagram");
  await expectNothingForbidden(page, '[data-verification-line="instagram"]');

  // The same states on « Mes vérifications » (E14.1): the banner holds what is due and that alone (the audience
  // to refresh, the account to reconfirm, the refusal open to appeal; neither the request an agent opened),
  // each badge with its date, the refusal with its reason, what to do, the contest and its closing day.
  await open(page, HUB.fr);
  const hub = page.getByRole("main");
  await expect(
    hub.getByText("3 vérifications demandent votre attention"),
  ).toBeVisible();
  await expect(hub.locator('a[href^="#reseau-"]')).toHaveCount(3);
  await hub.locator('a[href="#reseau-tiktok"]').click();
  await expect(page.locator("#reseau-tiktok")).toBeFocused();
  // D107, D34: the short badge, its dated sentence and its notice in the tip
  const toRefresh = audienceRow(page).locator(
    '[data-badge="audience_verified"]',
  );
  await expect(toRefresh.getByRole("button")).toHaveText(
    copy.hub.badge.toRefresh,
  );
  await expect(
    toRefresh.getByRole("tooltip", { includeHidden: true }),
  ).toContainText("vérification à rafraîchir");
  // one green action: the first badge that waits, a button that opens the new request at the click (RUI-03)
  await expect(
    audienceRow(page).locator('button[data-verification-action="refresh"]'),
  ).toHaveText(new RegExp(copy.line.cta.audienceRefresh));
  await expect(
    lineRow(page, "youtube").getByRole("button", {
      name: new RegExp(copy.line.cta.reconfirm),
    }),
  ).toBeVisible();
  // A verification an agent opened (D83): sent at once, the row offers « Voir la demande » to the journey of
  // the line (followed at the end of the case, L2FU-1).
  const see = lineRow(page, "twitch").getByRole("link", {
    name: new RegExp(copy.line.cta.see),
  });
  await expect(see).toHaveCount(1);
  const seeHref = (await see.getAttribute("href")) ?? "";
  expect(seeHref).toMatch(/\/propriete\?network=twitch$/);
  // A refusal, the window to contest it written in days from the setting, and the way there (RG77, CA52).
  const refusedOnHub = lineRow(page, "tiktok");
  await expect(
    refusedOnHub.locator('[data-reason="ownership_not_proven"]'),
  ).toContainText(copy.refusal.reason.ownership_not_proven);
  await expect(
    refusedOnHub.locator('[data-reason="ownership_not_proven"]'),
  ).toContainText(copy.refusal.next.restartOwnership);
  await expect(refusedOnHub.locator("[data-appeal-window]")).toHaveText(
    copy.verif.dispute.open,
  );
  await expect(refusedOnHub.getByText(fixed(copy.appeal.until))).toBeVisible();
  await expect(refusedOnHub.locator("[data-appeal-link]")).toHaveText(
    new RegExp(copy.appeal.cta),
  );
  await expectNothingForbidden(page, '[data-verification-line="instagram"]');
  await expectAxe(page, "my verifications, states, fr", WIDTHS);

  // The contest of the refusal: the decision, the window and its closing day, the four reasons, no attachment.
  await refusedOnHub
    .getByRole("link", { name: new RegExp(copy.appeal.cta) })
    .click();
  await expect(page).toHaveURL(
    new RegExp(
      `/fr/compte/profil/verification/contestation\\?request=${requestId}$`,
    ),
  );
  await expect(title(page)).toHaveText(copy.appeal.title);
  const main = page.getByRole("main");
  await expect(main.locator("[data-about]")).toContainText(
    copy.appeal.about.refusal
      .replace("{badge}", copy.appeal.badgeName.account_verified)
      .replace("{network}", network.tiktok)
      .split("{date}")[0] ?? "",
  );
  await expect(
    main.getByText(copy.refusal.reason.ownership_not_proven),
  ).toBeVisible();
  await expect(main.locator("[data-appeal-window]")).toHaveText(
    copy.verif.dispute.open,
  );
  await expect(main.getByText(fixed(copy.appeal.until))).toBeVisible();
  for (const reason of Object.values(copy.appeal.reason)) {
    await expect(main.getByRole("radio", { name: reason })).toBeVisible();
  }
  // RUI-T1: the privacy of the words and the absence of attachment, open and visible before the send, with who
  // reviews the contest (RG77, E14.4-CA03).
  for (const text of [
    copy.appeal.form.textHelp,
    copy.appeal.form.noAttachment,
    copy.appeal.form.secondReview,
  ]) {
    await expect(main.getByText(text)).toBeVisible();
  }
  await expect(main.locator('input[type="file"]')).toHaveCount(0);
  await expectAxe(page, "appeal, fr", WIDTHS);

  // No reason: nothing sent, the focus on the first one (E14.4-CA02).
  const send = main.getByRole("button", { name: copy.appeal.form.submit });
  await send.click();
  const noReason = main
    .locator("fieldset")
    .getByText(copy.appeal.problem.reason);
  await expect(noReason).toBeVisible();
  const misread = main.getByRole("radio", { name: copy.appeal.reason.misread });
  await expect(misread).toBeFocused();
  await misread.check();
  await expect(noReason).toHaveCount(0);
  // A contact in the words is refused by the API, said under the field, gone at the next key (RG19, RUI-T1).
  await page.locator("#appeal-text").fill("camille@example.test");
  await send.click();
  await expect(main.getByText(copy.appeal.failure.directContact)).toBeVisible();
  await expect(page.locator("#appeal-text")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(await disputesOf(accountId)).toEqual([]);
  // The contest: the confirmation is the follow-up read back from the API, and it stays on the line.
  await page
    .locator("#appeal-text")
    .fill("Le code figurait bien dans ma biographie.");
  await expect(main.getByText(copy.appeal.failure.directContact)).toHaveCount(
    0,
  );
  await send.click();
  await expect(
    page.getByRole("heading", { name: copy.appeal.sent.title }),
  ).toBeVisible();
  await expect(
    main.getByText(
      copy.appeal.sent.received.replace(
        "{badge}",
        copy.appeal.badgeName.account_verified,
      ),
    ),
  ).toBeVisible();
  await expect(main.locator('[data-dispute="open"]')).toContainText(
    fixed(copy.appeal.state.open),
  );
  expect(await disputesOf(accountId)).toEqual([
    {
      state: "open",
      reason: "misread",
      text: "Le code figurait bien dans ma biographie.",
      kind: "refusal",
    },
  ]);
  await expect(
    page.getByRole("heading", { name: copy.appeal.sent.title }),
  ).toBeFocused();
  await expect(main.locator("[data-own-text]")).toHaveText(
    "Le code figurait bien dans ma biographie.",
  );
  await expectAxe(page, "appeal sent, fr", WIDTHS);
  // back to « Mes vérifications » (E14.4): followed up on its row, nothing left to contest
  await main.getByRole("link", { name: copy.hub.return }).click();
  await expect(title(page)).toHaveText(copy.hub.title);
  await expect(
    lineRow(page, "tiktok").locator('[data-dispute="open"]'),
  ).toContainText(fixed(copy.appeal.state.open));
  await expect(page.locator("[data-contestable]")).toHaveCount(0);
  // its line of the profile still dates the refusal, and offers no contest
  await open(page, NETWORKS_STEP.fr);
  await openNetworkRow(page, "tiktok");
  await expect(
    lineRow(page, "tiktok").locator('[data-request="refused"]'),
  ).toContainText(fixed(copy.state.refused));
  await expect(page.locator("[data-contestable]")).toHaveCount(0);

  // The redeposit: no proof of ownership asked again while the identifier is unchanged (CA48).
  await open(page, `${AUDIENCE.fr}?network=instagram`);
  await expect(page.locator("[data-audience-locked]")).toHaveCount(0);
  await expect(
    page.getByRole("main").getByText(copy.audience.affirm.refresh),
  ).toBeVisible();
  await page
    .getByRole("button", { name: copy.audience.affirm.continueRefresh })
    .click();
  await expect(page.locator("[data-step]")).toHaveAttribute(
    "data-step",
    "deposit",
  );
  await expect(page).not.toHaveURL(/propriete/);

  // « Voir la demande » of the verification an agent opened: screen 3, where the code is read with « Copier »
  // and its validity; who opened it is not said (L2FU-1).
  await open(page, seeHref);
  await expect(page.locator("[data-step]")).toHaveAttribute(
    "data-step",
    "confirm",
  );
  await expect(
    page.locator("[data-ownership-code] [data-code-box-value]"),
  ).toHaveText(openedCode);
  await expect(
    page.getByRole("button", { name: copy.ownership.code.copy }),
  ).toBeVisible();
  await expect(page.locator("[data-code-validity]")).toBeVisible();

  // E14.4-T03: the contest reversed, on its own screen, with INFLUXX's apologies and nothing left to ask again.
  await decideDisputeOfRefusal(requestId, "overturned");
  await open(
    page,
    `/fr/compte/profil/verification/contestation?request=${requestId}`,
  );
  await expect(
    page.getByRole("heading", { name: copy.appeal.outcome.title }),
  ).toBeVisible();
  await expect(
    page.locator('[data-outcome="decision_overturned"]'),
  ).toContainText(
    copy.appeal.outcome.decision_overturned
      .replace("{badge}", copy.appeal.badgeName.account_verified)
      .split("{date}")[0] ?? "",
  );
  await expect(page.locator("[data-appeal-restart]")).toHaveCount(0);

  // E14.3-T03, on a line of its own: a renewal of the audience refused takes nothing from the badge, written
  // above the refusal with what a new deposit does; then the reason, what next, the contest and its closing
  // day (E14.3-CA06, RUI-fix-2), and the new deposit asked at the button alone (E14-Q2).
  await withSql(async (sql) => {
    await seedNetworkLine(sql, accountId, "facebook", "camille_fb");
    await seedBadge(sql, accountId, agent.accountId, {
      networkCode: "facebook",
      level: "account_verified",
      state: "active",
    });
    await seedBadge(sql, accountId, agent.accountId, {
      networkCode: "facebook",
      level: "audience_verified",
      state: "to_refresh",
    });
    await seedRefusal(
      sql,
      accountId,
      agent.accountId,
      "facebook",
      "evidence_too_wide",
      "audience_verified",
    );
  });
  const renewals = async () =>
    (
      await withSql(
        (sql) => sql<{ status: string }[]>`
          select status::text as status from verification.verification_requests
           where account_id = ${accountId} and network_code = 'facebook'
             and level = 'audience_verified'
           order by created_at desc, id desc`,
      )
    ).map((request) => request.status);
  await open(page, `${AUDIENCE.fr}?network=facebook`);
  const step = page.locator('[data-step="affirm"]');
  await expect(step.locator('[data-badge="audience_verified"]')).toContainText(
    "vérification à rafraîchir",
  );
  await expect(step.getByText(copy.audience.affirm.refresh)).toBeVisible();
  const renewal = step.locator(
    '[data-request="refused"][data-reason="evidence_too_wide"]',
  );
  await expect(renewal).toContainText(copy.refusal.reason.evidence_too_wide);
  await expect(renewal).toContainText(copy.refusal.next.redeposit);
  const contest = renewal.locator('[data-appeal-link="refusal"]');
  await expect(contest).toBeVisible();
  await expect(contest).toContainText(copy.appeal.cta);
  await expect(renewal.getByText(fixed(copy.appeal.until))).toBeVisible();
  // in the order of the page: the badge, what a new deposit does, the refusal
  const written = (await step.textContent()) ?? "";
  const places = [
    "vérification à rafraîchir",
    copy.audience.affirm.refresh,
    copy.refusal.reason.evidence_too_wide,
  ].map((text) => written.indexOf(text));
  expect(places[0]).toBeGreaterThanOrEqual(0);
  expect(places).toEqual([...places].sort((left, right) => left - right));
  expect(await renewals()).toEqual(["rejected", "approved"]);
  await renewal
    .getByRole("button", { name: copy.line.cta.audienceRestart })
    .click();
  await expect(page.locator("[data-step]")).toHaveAttribute(
    "data-step",
    "deposit",
  );
  await expect(page.locator("input[type=file]")).toHaveCount(1);
  expect(await renewals()).toEqual(["draft", "rejected", "approved"]);
});
