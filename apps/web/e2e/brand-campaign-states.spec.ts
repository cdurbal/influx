// The states of a campaign and the passages of a brand (docs/mvp/09 RG3, RG8, RG9, RG10, RG90, RG109, CA59, CA74;
// 17 §4.9; jalons/l3c, commit 10, L3C-E3): the six states written in the list with the reason of a refusal and the
// step that follows (French, 375 px, axe); a published campaign paused, resumed, then closed behind a confirmation
// that says it is final (English, 1 440 px, axe) on the record E18.1 (jalons/rug, commit 07); a pause of INFLUX the
// brand cannot lift, and a refused campaign whose record says its reason and leads to « Corriger » (French). The brand and its campaigns are written by the API's routes and the base (the
// decisions are not under test); the texts are the locale files', never copies. No amount anywhere. Budget 5 s.
import enCampaign from "@/locales/en/campaign.json" with { type: "json" };
import frCampaign from "@/locales/fr/campaign.json" with { type: "json" };
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import { retireInternals, runTag, seedColleague } from "./support/backoffice";
import { ownBrand, removeOwnCampaigns } from "./support/campaign-cleanup";
import {
  campaignStateOf,
  seedCampaignInState,
  withdrawOpenEntries,
} from "./support/campaign-states";
import { expect, open, test, title } from "./support/journey";
import { longWord, overflowsOf } from "./support/overflow";
import { completeCampaignBody } from "./support/campaign-review";
import { withSql } from "./support/verification-cycle";

test.afterAll(async () => {
  await removeOwnCampaigns();
  await retireInternals();
});

/** The colleague who decides the campaigns of the journeys, seeded once (the e2e budget counts every insert). */
let deciderOnce: ReturnType<typeof seedColleague> | null = null;
function decider(): ReturnType<typeof seedColleague> {
  deciderOnce ??= seedColleague("agent", "Alice");
  return deciderOnce;
}

/** A brand with a published profile (the decision of its queue is L2C's), signed in on this page. */
async function signedInBrand(
  page: Parameters<typeof seedMember>[0],
  language: "fr" | "en",
) {
  const member = await seedMember(page, {
    role: "advertiser",
    language,
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  ownBrand(member.accountId);
  await withSql(async (sql) => {
    await sql`
      update profiles.advertiser_profiles
         set status = 'published', submitted_at = now(), first_published_at = now()
       where account_id = ${member.accountId}`;
  });
  return member;
}

test("L3C-E3 L3D-T1: my campaigns tell their six states in words, with the reason of a refusal and the step that follows (RG10, RG90, CA59, CA74), in French at 375 px", async ({
  page,
}) => {
  const copy = frCampaign;
  await page.setViewportSize({ width: 375, height: 800 });
  const colleague = await decider();
  await signedInBrand(page, "fr");
  const states = [
    "draft",
    "pending_review",
    "published",
    "paused",
    "closed",
    "rejected",
  ] as const;
  const ids = await Promise.all(
    states.map((state) =>
      seedCampaignInState(page, {
        title: `Campagne ${state}`,
        state,
        decider: colleague.accountId,
        refusal: { reasonCode: "contact_in_text" },
      }),
    ),
  );

  await open(page, "/fr/campagnes");
  await expect(title(page)).toHaveText(copy.list.title);
  const main = page.locator("main");
  // E12.1-CA03, CA04: three groups; what is over sits in a fold, closed until it is opened (« Terminées »)
  for (const [group, inside] of [
    ["todo", ["rejected", "draft"]],
    ["running", ["pending_review", "published", "paused"]],
    ["done", ["closed"]],
  ] as const) {
    const heading = copy.list.groups[group];
    if (group === "done") {
      await expect(main.getByText("Campagne closed")).toBeHidden();
      await main.getByText(heading, { exact: true }).click();
    } else {
      await expect(
        main.getByRole("heading", { level: 2, name: new RegExp(heading) }),
      ).toBeVisible();
    }
    for (const state of inside) {
      const row = main
        .locator(`[data-list-group=${group}] li`)
        .filter({ hasText: `Campagne ${state}` });
      await expect(
        row.getByText(copy.status.label[state], { exact: true }),
      ).toBeVisible();
    }
  }
  // the precision under each state (E12.1-CA07): what the API counted, never a delay
  const row = (state: (typeof states)[number]) =>
    main.locator("li", { hasText: `Campagne ${state}` });
  await expect(row("pending_review")).toContainText(copy.list.row.pending);
  await expect(row("paused")).toContainText(copy.list.row.paused);
  // the refusal: its reason in words (never « motif de votre commercial »), then « Corriger » for this campaign alone,
  // which opens the review; the generic sentence is not told instead
  const refused = row("rejected");
  await expect(refused).toContainText(
    copy.list.row.reason.replace("{reason}", copy.rejection.contact_in_text),
  );
  const fix = refused.getByRole("link", {
    name: copy.list.row.fixLabel.replace("{title}", "Campagne rejected"),
  });
  await expect(fix).toHaveText(copy.list.row.fix);
  await expect(fix).toHaveAttribute(
    "href",
    new RegExp(`/fr/campagnes/${ids[5]}\\?step=verifier$`),
  );
  await expect(main.getByText(copy.status.rejectedNoReason)).toHaveCount(0);
  const screen = await main.innerText();
  for (const forbidden of ["€", "EUR", "commission"]) {
    expect(screen, forbidden).not.toContain(forbidden);
  }
  await expectNoAxeViolation(page, "my campaigns states, fr, 375", {
    wcag22: true,
  });

  // E18.1: the record of the refused campaign says the reason, `Corriger ma campagne` leads to the review, and the
  // bar of a phone carries the same gesture; no passage of the cycle is offered
  await open(page, `/fr/campagnes/${ids[5]}`);
  const record = page.locator("[data-campaign-record-brand=rejected]");
  await expect(record.locator("[data-record-notice=rejected]")).toContainText(
    copy.brandRecord.rejectedLead,
  );
  await expect(record.locator("[data-record-reason]")).toHaveText(
    copy.rejection.contact_in_text,
  );
  const fixLink = record.getByRole("link", { name: copy.brandRecord.fix });
  await expect(fixLink).toHaveAttribute(
    "href",
    new RegExp(`/fr/campagnes/${ids[5]}\\?step=verifier$`),
  );
  await expect(record.locator("[data-record-bar-action=fix]")).toHaveText(
    copy.brandRecord.fixShort,
  );
  await expect(record.locator("[data-record-gestures] summary")).toHaveCount(0);
  await withdrawOpenEntries(ids);
});

test("L3C-E3 L3D-T1: a brand pauses, resumes and closes its published campaign, the closing confirmed as final (RG8, RG9, 17 §4.9), in English at 1 440 px", async ({
  page,
}) => {
  const copy = enCampaign;
  await page.setViewportSize({ width: 1440, height: 900 });
  const colleague = await decider();
  await signedInBrand(page, "en");
  const id = await seedCampaignInState(page, {
    title: "Live campaign",
    state: "published",
    decider: colleague.accountId,
  });

  // the list in English at 1 440 px (RUG-AX): the row of a running campaign, its state in words, no axe violation
  await open(page, "/en/campaigns");
  await expect(title(page)).toHaveText(copy.list.title);
  await expect(
    page
      .locator("[data-list-group=running] li", { hasText: "Live campaign" })
      .getByText(copy.status.label.published, { exact: true }),
  ).toBeVisible();
  await expectNoAxeViolation(page, "my campaigns, en, 1 440", {
    wcag22: true,
  });

  // E18.1: the record, its gestures folded in the box (the same ones are in the « Follow-up » of a phone, hidden here)
  await open(page, `/en/campaigns/${id}`);
  const record = page.locator("[data-campaign-record-brand]");
  const aside = page.locator("[data-record-gestures=aside]");
  const gesture = (name: "pause" | "resume" | "close") =>
    aside.locator(`[data-record-gesture=${name}]`);
  const unfold = (label: string) =>
    aside.locator("summary", { hasText: label }).click();
  await expect(record).toHaveAttribute(
    "data-campaign-record-brand",
    "published",
  );
  await expect(
    record.getByText(copy.status.label.published, { exact: true }),
  ).toBeVisible();
  await expect(gesture("pause")).toBeHidden();
  await unfold(copy.lifecycle.pause);
  await gesture("pause").click();
  await expect(page.locator("[data-record-outcome=done]")).toContainText(
    copy.lifecycle.done.pause,
  );
  await expect(record).toHaveAttribute("data-campaign-record-brand", "paused");
  await expect(page.locator("[data-record-sentence=paused]")).toHaveText(
    copy.lifecycle.paused,
  );
  expect(await campaignStateOf(id)).toBe("paused");

  // a pause of the brand is lifted by « Resume »
  await unfold(copy.lifecycle.resume);
  await gesture("resume").click();
  await expect(page.locator("[data-record-outcome=done]")).toContainText(
    copy.lifecycle.done.resume,
  );
  await expect(record).toHaveAttribute(
    "data-campaign-record-brand",
    "published",
  );
  expect(await campaignStateOf(id)).toBe("published");

  // closing says it is final BEFORE it is done, asks its box ticked and says so when it is not; cancelling folds it
  // back and changes nothing
  await unfold(copy.lifecycle.close);
  await expect(aside.getByText(copy.lifecycle.closeWarning)).toBeVisible();
  await gesture("close").click();
  await expect(
    aside.getByText(copy.brandRecord.closeCheckRequired),
  ).toBeVisible();
  expect(await campaignStateOf(id)).toBe("published");
  await expectNoAxeViolation(page, "campaign closing confirmation, en, 1 440", {
    wcag22: true,
  });
  await aside.getByRole("button", { name: copy.lifecycle.cancel }).click();
  await expect(aside.getByText(copy.lifecycle.closeWarning)).toBeHidden();
  expect(await campaignStateOf(id)).toBe("published");

  await unfold(copy.lifecycle.close);
  await aside.getByLabel(copy.brandRecord.closeCheck).check();
  await gesture("close").click();
  await expect(page.locator("[data-record-outcome=done]")).toContainText(
    copy.lifecycle.done.close,
  );
  await expect(record).toHaveAttribute("data-campaign-record-brand", "closed");
  await expect(record.locator("[data-record-sentence=closed]")).toHaveText(
    copy.lifecycle.closed,
  );
  await expect(page.locator("[data-record-gesture]")).toHaveCount(0);
  expect(await campaignStateOf(id)).toBe("closed");
});

test("L3C-E3 L3D-T1: a pause of INFLUX is not the brand's to lift, and a refused campaign states its reason and stays editable (RG8, RG10, CA59), in French", async ({
  page,
}) => {
  const copy = frCampaign;
  await page.setViewportSize({ width: 1440, height: 900 });
  const colleague = await decider();
  await signedInBrand(page, "fr");
  const message = "Merci de retirer le numéro de téléphone du résumé.";
  const [paused, refused] = await Promise.all([
    seedCampaignInState(page, {
      title: "Campagne mise en pause",
      state: "paused",
      decider: colleague.accountId,
    }),
    seedCampaignInState(page, {
      title: "Campagne refusée",
      state: "rejected",
      decider: colleague.accountId,
      refusal: { reasonCode: "other", memberMessage: message },
    }),
  ]);

  // E18-Q7: a pause of INFLUX says so, without a name, and offers no « Reprendre »; the brand can still close
  await open(page, `/fr/campagnes/${paused}`);
  const record = page.locator("[data-campaign-record-brand=paused]");
  await expect(
    record.locator("[data-record-sentence=pausedByInflux]"),
  ).toHaveText(copy.lifecycle.pausedByInflux);
  await expect(
    page.getByRole("button", { name: copy.lifecycle.resume }),
  ).toHaveCount(0);
  await expect(page.locator("[data-record-gesture=resume]")).toHaveCount(0);
  await expect(record.locator("[data-record-held]").first()).toHaveText(
    copy.status.paused,
  );
  await expect(
    record.locator("[data-record-gestures=aside] summary", {
      hasText: copy.lifecycle.close,
    }),
  ).toBeVisible();
  expect(await campaignStateOf(paused)).toBe("paused");

  // E12-Q3: a refusal to talk about says its sentence at the row, with the message of the agent as served, and gives
  // no gesture of correction (no « Corriger », the row alone leads to the campaign)
  await open(page, "/fr/campagnes");
  const refusedRow = page
    .locator("main li")
    .filter({ hasText: "Campagne refusée" });
  await expect(refusedRow).toContainText(
    copy.list.row.reason.replace("{reason}", copy.rejection.other),
  );
  await expect(refusedRow).toContainText(message);
  await expect(refusedRow).toContainText(copy.refusal.contact);
  await expect(
    refusedRow.getByRole("link", { name: copy.list.row.fix }),
  ).toHaveCount(0);
  await expect(refusedRow.getByRole("link")).toHaveCount(1);

  // E18: the record of that refusal says its reason and the message, tells to contact INFLUX, and has neither a
  // correction nor a gesture of the cycle (the campaign is not written again before INFLUX has talked)
  await open(page, `/fr/campagnes/${refused}`);
  const refusedRecord = page.locator("[data-campaign-record-brand=rejected]");
  await expect(
    refusedRecord
      .locator("header")
      .getByText(copy.status.label.rejected, { exact: true }),
  ).toBeVisible();
  await expect(refusedRecord.locator("[data-record-reason]")).toHaveText(
    copy.rejection.other,
  );
  await expect(refusedRecord.getByText(message)).toBeVisible();
  await expect(refusedRecord.getByText(copy.refusal.contact)).toBeVisible();
  await expect(refusedRecord.locator("[data-record-fix]")).toHaveCount(0);
  await expect(
    refusedRecord.locator("[data-record-gestures] summary"),
  ).toHaveCount(0);
  await expect(page.locator("fieldset[disabled]")).toHaveCount(0);
});

test("RUG-fix-1: words with no space in the title and the brief wrap on the record of a brand at 375 px, in French then in English, the whole word kept (jalons/rug, J1)", async ({
  page,
}) => {
  const colleague = await decider();
  await page.setViewportSize({ width: 375, height: 900 });
  // One member, one seeding for both languages: the locale is the address's, the words are the same.
  const tag = runTag("B");
  const words = {
    title: longWord(tag, "titre"),
    brief: longWord(tag, "brief"),
  };
  await signedInBrand(page, "fr");
  const brief = completeCampaignBody("").brief as string;
  const published = await seedCampaignInState(page, {
    title: `Offre ${words.title}`,
    state: "published",
    decider: colleague.accountId,
    overrides: { brief: `Le mot ${words.brief} ouvre ce brief. ${brief}` },
  });
  for (const language of ["fr", "en"] as const) {
    const label = `${language} 375`;

    // E18.1: the title of the head and the brief, in a box that does not grow with them.
    await open(
      page,
      `/${language}/${language === "fr" ? "campagnes" : "campaigns"}/${published}`,
    );
    const record = page.locator("[data-campaign-record-brand]");
    await expect(
      page.getByRole("heading", { level: 1, name: `Offre ${words.title}` }),
    ).toBeVisible();
    await expect(record.locator("[data-record-brief]")).toContainText(
      words.brief,
    );
    expect
      .soft(
        await overflowsOf(page, {
          "record title": "main h1",
          "record brief": "[data-record-brief]",
        }),
        `the record of the brand, ${label}`,
      )
      .toEqual([]);
  }
  await withdrawOpenEntries([published]);
});
