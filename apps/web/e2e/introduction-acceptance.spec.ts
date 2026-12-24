// L4D-07 (docs/mvp/13 RG61, RG68 to RG70, RG73; 17 §7.2; 18 T18 d; D46, D48, D78; jalons/l4d, commit 07): the
// creator a brand asked to meet opens its invitation at 1 280 px, in French. The banner says who wants what, the points
// of the invitation come in the order of 17 §7.2 (who proposes, the campaign, the remuneration, the other party, the
// brand's own text quoted and attributed, the three outcomes, the box, the CGU, the refusal); « Accepter » stays
// unavailable while the box is not ticked, and says so when pressed. Ticked, the second acceptance reveals: the
// screen turns to the open introduction, names the brand and its contact person's first name, and never shows an
// e-mail, a phone, a contact page nor an amount. The base is read for the rest: both accepted, one conversation.
// The brand, the creator, the agent and the introduction are written by the base (their own screens are not under
// test); the texts are the locale files', never copies.
import { randomInt, randomUUID } from "node:crypto";
import frIntroductions from "@/locales/fr/introductions.json" with { type: "json" };
import { connectAsLocalSuperuser } from "@influx/test-kit/db";
import { seedMember } from "./support/account";
import { retireInternals, seedColleague } from "./support/backoffice";
import { expect, open, test } from "./support/journey";
import { filedFactsOf, removeIntroductionsOf } from "./support/introductions";
import { expectNoPrice } from "./support/no-price";

const accounts: string[] = [];
const introductions: string[] = [];

const T = frIntroductions.acceptance;
const PITCH =
  "Bonjour, notre maison aimerait construire avec vous une série de recettes de saison, " +
  "sur deux réseaux, pour le printemps (L4D-07).";
const CONTACT_FIRST_NAME = "Solange";

/** What the reveal wrote beside the introduction (its conversation and its e-mails) leaves before the rest. */
async function removeRevealOf(ids: readonly string[]) {
  if (ids.length === 0) {
    return;
  }
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      const found = await tx<{ id: string }[]>`
        select id::text from messaging.conversations where introduction_id = any(${ids}::uuid[])`;
      const conversations = found.map((row) => row.id);
      await tx`delete from messaging.messages where conversation_id = any(${conversations}::uuid[])`;
      await tx`
        delete from messaging.conversation_channel_activity
         where conversation_id = any(${conversations}::uuid[])`;
      await tx`delete from messaging.conversation_reads where conversation_id = any(${conversations}::uuid[])`;
      await tx`
        delete from messaging.conversation_participants
         where conversation_id = any(${conversations}::uuid[])`;
      await tx`delete from messaging.conversations where id = any(${conversations}::uuid[])`;
      await tx`
        delete from backoffice.ownership_assignments
         where introduction_id = any(${ids}::uuid[])
            or deal_id in (select id from billing.deals where introduction_id = any(${ids}::uuid[]))`;
      await tx`delete from billing.deals where introduction_id = any(${ids}::uuid[])`;
      const outbox = await tx<{ id: string }[]>`
        select outbox_event_id::text as id from matching.introduction_emails
         where introduction_id = any(${ids}::uuid[]) and outbox_event_id is not null`;
      await tx`delete from matching.introduction_emails where introduction_id = any(${ids}::uuid[])`;
      await tx`delete from leads.outbox_events where id = any(${outbox.map((row) => row.id)}::bigint[])`;
      await tx`delete from profiles.advertiser_contact_details where account_id = any(${accounts}::uuid[])`;
    });
  } finally {
    await sql.end({ timeout: 1 });
  }
}

test.afterAll(async () => {
  await removeRevealOf(introductions);
  await removeIntroductionsOf(accounts);
  await retireInternals();
});

/** A brand's contact request with no campaign, approved by the agent, which the brand accepted when filing it. */
async function seedInvitation(
  brand: string,
  creator: string,
  agent: string,
): Promise<{ id: string; reference: string; secrets: string[] }> {
  const tag = randomUUID().slice(0, 8);
  const contactEmail = `l4d-07-contact-${tag}@example.test`;
  const contactPhone = `+3362${String(randomInt(1_000_000, 9_999_999))}`;
  const contactPage = `https://www.example.test/l4d-07-${tag}`;
  const reference = `MER-2093-${String(randomInt(0, 999_999)).padStart(6, "0")}`;
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    const id = await sql.begin(async (tx) => {
      const [terms] = await tx<{ id: string }[]>`
        select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
      if (terms === undefined) {
        throw new Error("no CGU version in force");
      }
      await tx`
        insert into profiles.advertiser_contact_details
          (account_id, contact_first_name, contact_email, contact_phone, contact_url)
        values (${brand}, ${CONTACT_FIRST_NAME}, ${contactEmail}, ${contactPhone}, ${contactPage})`;
      const [row] = await tx<{ id: string }[]>`
        insert into matching.introductions
          (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
           creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
           advertiser_terms_version_id, owner_agent_id, decided_at)
        values (${reference}, 'brand_contact_request', ${brand}, ${creator}, 'FR', 'FR',
                'approved'::matching.introduction_status, now() + interval '2 hours', now(),
                ${terms.id}::uuid, ${agent}::uuid, now())
        returning id::text`;
      if (row === undefined) {
        throw new Error("no introduction");
      }
      await tx`
        insert into matching.interest_submissions
          (introduction_id, submitted_by_account_id, submitted_by_role, kind, pitch, terms_version_id)
        values (${row.id}, ${brand}, 'advertiser', 'brand_contact_request', ${PITCH}, ${terms.id}::uuid)`;
      return row.id;
    });
    introductions.push(id);
    return {
      id,
      reference,
      secrets: [contactEmail, contactPhone, contactPage],
    };
  } finally {
    await sql.end({ timeout: 1 });
  }
}

test("L4D-07: the creator reads its invitation in the order of 17 §7.2, cannot accept before ticking the box, and its acceptance reveals the brand with no contact detail nor amount (13 RG69, RG73; 18 T18 d; D46, D48)", async ({
  page,
  browser,
}) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const brandContext = await browser.newContext();
  try {
    const brand = await seedMember(await brandContext.newPage(), {
      role: "advertiser",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(brand.accountId);
    const creator = await seedMember(page, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(creator.accountId);
    const agent = await seedColleague("agent", "Lina");
    const { id, reference, secrets } = await seedInvitation(
      brand.accountId,
      creator.accountId,
      agent.accountId,
    );

    await open(page, `/fr/mises-en-relation/invitations/${id}`);
    const main = page.locator("[data-acceptance-page]");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      reference,
    );
    await expect(main.locator("[data-acceptance-banner]")).toHaveText(
      T.banner.creatorContactNoCampaign,
    );
    // 17 §7.2: the points after the reference (the title), in the order of the screen
    const points = await main
      .locator("[data-invitation-point]")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-invitation-point")),
      );
    expect(points).toEqual([
      "proposer",
      "campaign",
      "remuneration",
      "otherParty",
      "reason",
      "ifAccept",
      "ifDecline",
      "ifSilent",
      "consent",
      "terms",
      "refuse",
    ]);
    // L4DU-2: an invited creator has no application, the back link leads to « Mes relations »
    await expect(
      page.getByRole("link", { name: /Retour à Mes relations/ }),
    ).toHaveAttribute("href", "/fr/mises-en-relation/invitations");
    // line F, option b: the brand's own text, quoted
    await expect(
      main.locator('blockquote[data-invitation-point="reason"]'),
    ).toHaveText(PITCH);

    // the box not ticked: « Accepter » says why, and the focus goes to the box
    const consent = main.locator("[data-acceptance-consent]");
    const accept = main.locator("[data-acceptance-accept]");
    await expect(consent).not.toBeChecked();
    await expect(accept).toHaveAttribute("aria-disabled", "true");
    await expect(main.getByText(T.consentRequired)).toBeVisible();
    // unavailable means aria-disabled, never disabled: the button stays focusable and answers the keyboard
    await accept.focus();
    await page.keyboard.press("Enter");
    await expect(main.getByText(T.consentError)).toBeVisible();
    await expect(consent).toBeFocused();
    expect((await filedFactsOf(id)).accepted).toBe("brand");

    // L4DU-1 (WCAG 2.4.3), nothing sent: the form takes the focus when it opens, « Refuser » gets it back on « Annuler »
    const decline = main.locator("[data-acceptance-decline]");
    await decline.focus();
    await page.keyboard.press("Enter");
    const form = main.locator("[data-acceptance-decline-form]");
    await expect(form).toBeVisible();
    await expect(form.getByRole("heading", { level: 2 })).toBeFocused();
    await form.getByRole("button").last().focus();
    await page.keyboard.press("Enter");
    await expect(form).toHaveCount(0);
    await expect(decline).toBeFocused();
    expect((await filedFactsOf(id)).accepted).toBe("brand");

    // ticked: the second acceptance reveals
    await consent.check();
    await expect(accept).not.toHaveAttribute("aria-disabled", "true");
    await accept.click();
    await expect(
      main.locator('[data-acceptance-stage="revealed"]'),
    ).toBeVisible();
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText(T.revealed.title);
    await expect(title).toBeFocused();
    await expect(main.locator("[data-revealed-name]")).toHaveText("Maison E2E");
    await expect(main.locator("[data-revealed-interlocutor]")).toContainText(
      CONTACT_FIRST_NAME,
    );
    const text = await main.innerText();
    expectNoPrice(text, "the revealed introduction");
    for (const secret of [...secrets, brand.email]) {
      expect(text, "D46").not.toContain(secret);
    }
    expect(text).not.toContain("@");

    const facts = await filedFactsOf(id);
    expect(facts.accepted).toBe("both");
    // the queue's status stays `approved`; the reveal is its conversation (the card reads « open »)
    expect(facts.status).toBe("approved");
    expect(facts.conversations).toBe(1);
  } finally {
    await brandContext.close();
  }
});
