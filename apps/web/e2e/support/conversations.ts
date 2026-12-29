// What the journeys of L4F read and write in the local stack (docs/mvp/12 RG28, RG35, RG118; 04 §5.7; archives/jalons/l4f/modele.md
// §2): a revealed introduction with its conversation, its three participants and its messages, written by the base as the
// screens of the reveal are the subject of their own journeys (L4D). A message is written in the session of its author
// (the trigger of 0405 judges it), its date set `seconds` from now, the way apps/api's db-tests write them
// (db-tests/l4f-member-conversations.test.ts). `removeConversationsOf` takes everything away, with the introductions.
import { randomInt, randomUUID } from "node:crypto";
import { connectAsLocalSuperuser } from "@influx/test-kit/db";

export type Channel = "common" | "advertiser_private" | "creator_private";
export type Author = "advertiser" | "creator" | "agent";

export type SeededConversation = {
  introductionId: string;
  conversationId: string;
  reference: string;
};

/** One message to write: who, in which channel, how many seconds from now (negative: before). */
export type SeededMessage = {
  author: Author;
  channel: Channel;
  seconds: number;
};

type Parties = { brand: string; creator: string; agent: string };

/** A revealed introduction without campaign, its conversation, and the messages in the order given. */
export async function seedConversation(
  parties: Parties,
  messages: readonly SeededMessage[],
  pitch = "Bonjour, nous aimerions travailler avec vous sur une collaboration durable autour de notre nouvelle gamme, avec un format et un calendrier à définir ensemble, en toute transparence (L4F-05).",
): Promise<SeededConversation> {
  const reference = `MER-2095-${String(randomInt(0, 999_999)).padStart(6, "0")}`;
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    return await sql.begin(async (tx) => {
      const [terms] = await tx<{ id: string }[]>`
        select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
      if (terms === undefined) {
        throw new Error("no CGU version in force");
      }
      const [intro] = await tx<{ id: string }[]>`
        insert into matching.introductions
          (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
           creator_country_at_intro, status, sla_due_at, advertiser_accepted_at, creator_accepted_at,
           advertiser_terms_version_id, creator_terms_version_id, owner_agent_id, decided_at,
           identity_revealed_at)
        values (${reference}, 'brand_contact_request', ${parties.brand}, ${parties.creator}, 'FR', 'FR',
                'approved'::matching.introduction_status, now() + interval '2 hours', now(), now(),
                ${terms.id}::uuid, ${terms.id}::uuid, ${parties.agent}::uuid, now(), now())
        returning id::text`;
      if (intro === undefined) {
        throw new Error("no introduction");
      }
      await tx`
        insert into matching.interest_submissions
          (introduction_id, submitted_by_account_id, submitted_by_role, kind, pitch, terms_version_id)
        values (${intro.id}, ${parties.brand}, 'advertiser', 'brand_contact_request', ${pitch}, ${terms.id}::uuid)`;
      await tx`set local role influx_intro_owner`;
      const [conversation] = await tx<{ id: string }[]>`
        insert into messaging.conversations (kind, introduction_id)
        values ('introduction', ${intro.id}::uuid) returning id::text`;
      if (conversation === undefined) {
        throw new Error("no conversation");
      }
      for (const [account, role] of [
        [parties.brand, "advertiser"],
        [parties.creator, "creator"],
        [parties.agent, "agent"],
      ] as const) {
        await tx`
          insert into messaging.conversation_participants (conversation_id, account_id, participant_role)
          values (${conversation.id}::uuid, ${account}::uuid, ${role})`;
      }
      await tx`reset role`;
      const accountOf: Record<Author, string> = {
        advertiser: parties.brand,
        creator: parties.creator,
        agent: parties.agent,
      };
      for (const message of messages) {
        await writeMessage(tx, conversation.id, accountOf, message);
      }
      return {
        introductionId: intro.id,
        conversationId: conversation.id,
        reference,
      };
    });
  } finally {
    await sql.end({ timeout: 1 });
  }
}

type Tx = (strings: TemplateStringsArray, ...values: unknown[]) => unknown;

async function writeMessage(
  tx: Tx,
  conversation: string,
  accountOf: Record<Author, string>,
  message: SeededMessage,
): Promise<void> {
  const account = accountOf[message.author];
  const aal = message.author === "agent" ? "aal2" : "aal1";
  await tx`select
    pg_catalog.set_config('request.jwt.claims', ${JSON.stringify({ sub: account, role: message.author, aal })}, true),
    pg_catalog.set_config('influx.account', ${account}, true),
    pg_catalog.set_config('influx.role', ${message.author}, true),
    pg_catalog.set_config('influx.aal', ${aal}, true)`;
  await tx`
    insert into messaging.messages
      (conversation_id, channel, kind, sender_account_id, sender_role, body, created_at)
    values (${conversation}::uuid, ${message.channel}::messaging.message_channel, 'member', ${account}::uuid,
            ${message.author}, ${`A message of L4F (${randomUUID().slice(0, 6)})`},
            now() + make_interval(secs => ${message.seconds}::double precision))`;
  await tx`select
    pg_catalog.set_config('request.jwt.claims', '', true),
    pg_catalog.set_config('influx.account', '', true),
    pg_catalog.set_config('influx.role', '', true),
    pg_catalog.set_config('influx.aal', '', true)`;
}

/** The messages of a conversation written after the seed (a later message of the same journey). */
export async function say(
  parties: Parties,
  conversationId: string,
  message: SeededMessage,
): Promise<void> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    await sql.begin((tx) =>
      writeMessage(
        tx,
        conversationId,
        {
          advertiser: parties.brand,
          creator: parties.creator,
          agent: parties.agent,
        },
        message,
      ),
    );
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The conversations of these introductions leave the local stack, before the introductions themselves. */
export async function removeConversationsOf(
  introductions: readonly string[],
): Promise<void> {
  if (introductions.length === 0) {
    return;
  }
  await purgeConversations({ introductions });
}

/**
 * The direct exchanges with INFLUXX of these member accounts leave the local stack (L4J: a direct exchange has no
 * introduction, so `removeConversationsOf` cannot find it): found by their participants, removed the same way.
 */
export async function removeDirectExchangesOf(
  accounts: readonly string[],
): Promise<void> {
  if (accounts.length === 0) {
    return;
  }
  await purgeConversations({ accounts });
}

/** Everything a set of conversations holds, in the foreign keys' order (the triggers are set aside). */
async function purgeConversations(
  from: { introductions: readonly string[] } | { accounts: readonly string[] },
): Promise<void> {
  const introductions = "introductions" in from ? from.introductions : [];
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      const found =
        "introductions" in from
          ? await tx<{ id: string }[]>`
              select id::text from messaging.conversations
               where introduction_id = any(${from.introductions}::uuid[])`
          : await tx<{ id: string }[]>`
              select c.id::text from messaging.conversations c
               where c.kind = 'direct'
                 and exists (select 1 from messaging.conversation_participants p
                              where p.conversation_id = c.id and p.account_id = any(${from.accounts}::uuid[]))`;
      const ids = found.map((row) => row.id);
      // the e-mails the messages queued (identifiers only, 0434) leave with them
      await tx`
      delete from leads.outbox_events
       where event_type in ('message.notification', 'message.private_notification')
         and payload ->> 'conversation_id' = any(${ids}::text[])`;
      // what L4H adds to a thread (reports, party blocks, detections, event alerts, the keys of sending) leaves too
      const reports = await tx<{ id: string }[]>`
      select id::text from messaging.reports where conversation_id = any(${ids}::uuid[])`;
      const blocks = await tx<{ id: string }[]>`
      select b.id::text from matching.party_blocks b
        join matching.introductions i
          on i.advertiser_account_id = b.advertiser_account_id
         and i.creator_account_id = b.creator_account_id
       where i.id = any(${introductions}::uuid[])`;
      const messages = await tx<{ id: string }[]>`
      select id::text from messaging.messages where conversation_id = any(${ids}::uuid[])`;
      // L4I: the documents of the threads (the uploads, the stored documents, the logged downloads) and their alerts
      const documents = await tx<{ id: string }[]>`
      select id::text from messaging.documents where conversation_id = any(${ids}::uuid[])`;
      await tx`
      delete from backoffice.alert_instances
       where subject_id = any(${[...reports, ...blocks, ...messages, ...documents].map((row) => row.id)}::text[])`;
      await tx`delete from messaging.document_downloads where conversation_id = any(${ids}::uuid[])`;
      await tx`delete from messaging.documents where conversation_id = any(${ids}::uuid[])`;
      await tx`delete from messaging.document_uploads where conversation_id = any(${ids}::uuid[])`;
      await tx`delete from messaging.reports where conversation_id = any(${ids}::uuid[])`;
      await tx`delete from matching.party_blocks where id = any(${blocks.map((row) => row.id)}::uuid[])`;
      await tx`
      delete from leads.outbox_events where payload ->> 'conversation_id' = any(${ids}::text[])`;
      // L4J: the recaps and the agreements of the parties
      await tx`
      delete from messaging.recap_agreements
       where recap_id in (select id from messaging.recaps where conversation_id = any(${ids}::uuid[]))`;
      await tx`delete from messaging.recaps where conversation_id = any(${ids}::uuid[])`;
      await tx`delete from messaging.conversation_access_log where conversation_id = any(${ids}::uuid[])`;
      await tx`delete from messaging.message_send_keys where conversation_id = any(${ids}::uuid[])`;
      await tx`
      delete from messaging.contact_detections
       where message_id = any(${messages.map((row) => row.id)}::uuid[])`;
      await tx`delete from messaging.messages where conversation_id = any(${ids}::uuid[])`;
      await tx`delete from messaging.conversation_channel_activity where conversation_id = any(${ids}::uuid[])`;
      await tx`delete from messaging.conversation_reads where conversation_id = any(${ids}::uuid[])`;
      await tx`delete from messaging.conversation_participants where conversation_id = any(${ids}::uuid[])`;
      await tx`delete from messaging.conversations where id = any(${ids}::uuid[])`;
      await tx`
      delete from backoffice.ownership_assignments
       where introduction_id = any(${introductions}::uuid[])`;
    });
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** A message of the system in the common channel, `seconds` from now (L4F-06: the codes of RG14, rendered by the screen). */
export async function saySystem(
  conversationId: string,
  code: string,
  seconds: number,
  params: Record<string, string> = {},
): Promise<void> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    await sql`
      insert into messaging.messages
        (conversation_id, channel, kind, system_event_code, system_params, created_at)
      values (${conversationId}::uuid, 'common', 'system', ${code}, ${JSON.stringify(params)}::text::jsonb,
              now() + make_interval(secs => ${seconds}::double precision))`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The conversation goes to « en pause » (RG123), the way an agent does it: the aparté stays open. */
export async function pauseConversation(
  conversationId: string,
  agentAccountId: string,
): Promise<void> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    await sql`
      update messaging.conversations
         set state = 'paused', pause_reason_code = 'mediation', paused_by_account_id = ${agentAccountId}::uuid
       where id = ${conversationId}::uuid`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The text of a notice of supervision to publish, per language: a heading, then numbered points (as apps/api/legal holds them). */
export type NoticeTexts = Record<"fr" | "en", string>;

/**
 * Puts a supervision notice in force in the local stack, the way the publication of the legal texts does (0109): the
 * version in force is ended, one row per language is inserted. Without one, nothing is due before the first message
 * (EC-L4F-01-2). The returned function takes it away and puts the former one back; the journey calls it in `finally`.
 */
export async function publishSupervisionNotice(
  label: string,
  texts: NoticeTexts,
): Promise<() => Promise<void>> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  const published: string[] = [];
  const ended: string[] = [];
  try {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      const open = await tx<{ id: string }[]>`
        update identity.terms_versions
           set effective_to = greatest(effective_from + interval '1 second', now())
         where document_kind = 'supervision_notice' and effective_to is null
        returning id::text`;
      ended.push(...open.map((row) => row.id));
      for (const locale of ["fr", "en"] as const) {
        const [row] = await tx.unsafe<{ id: string }[]>(
          "insert into identity.terms_versions " +
            "(document_kind, locale, version_label, content_uri, content_hash, requires_acceptance, " +
            " published_at, effective_from, effective_to, content) " +
            "values ('supervision_notice', $1, $2, $3, sha256(convert_to($4, 'UTF8')), false, " +
            "        now() - interval '1 day', now() - interval '1 day', null, $4) returning id::text",
          [
            locale,
            label,
            `legal/supervision_notice/${locale}/${label}.md`,
            texts[locale],
          ],
        );
        if (row === undefined) {
          throw new Error("notice not published");
        }
        published.push(row.id);
      }
    });
  } finally {
    await sql.end({ timeout: 1 });
  }
  return async () => {
    const back = connectAsLocalSuperuser({ max: 1 });
    try {
      await back.begin(async (tx) => {
        await tx`set local session_replication_role = replica`;
        await tx`
          delete from identity.terms_acceptances
           where terms_version_id = any(${published}::uuid[])`;
        await tx`delete from identity.terms_versions where id = any(${published}::uuid[])`;
        await tx`
          update identity.terms_versions set effective_to = null
           where id = any(${ended}::uuid[])`;
      });
    } finally {
      await back.end({ timeout: 1 });
    }
  };
}

/** One e-mail queued for a message of a conversation: what the line holds, and the text of the message it is about. */
export type QueuedNotification = {
  eventType: string;
  recipientAccountId: string;
  channel: string;
  payload: Record<string, unknown>;
  messageBody: string;
};

/** The e-mails the messages of a conversation queued (0434, `message.notification` and `message.private_notification`). */
export async function notificationsOf(
  conversationId: string,
): Promise<QueuedNotification[]> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    const rows = await sql<
      {
        event_type: string;
        payload: Record<string, unknown>;
        body: string;
      }[]
    >`
      select o.event_type, o.payload, m.body
        from leads.outbox_events o
        join messaging.messages m on m.id = (o.payload ->> 'message_id')::uuid
       where o.event_type in ('message.notification', 'message.private_notification')
         and o.payload ->> 'conversation_id' = ${conversationId}
       order by o.id`;
    return rows.map((row) => ({
      eventType: row.event_type,
      recipientAccountId: String(row.payload.recipient_account_id),
      channel: String(row.payload.channel),
      payload: row.payload,
      messageBody: row.body,
    }));
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The text of the messages of one channel, oldest first (what an e-mail or the other party must never carry). */
export async function bodiesOf(
  conversationId: string,
  channel: Channel,
): Promise<string[]> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    const rows = await sql<{ body: string }[]>`
      select body from messaging.messages
       where conversation_id = ${conversationId}::uuid and channel = ${channel}::messaging.message_channel
         and kind = 'member'
       order by created_at`;
    return rows.map((row) => row.body);
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/**
 * Takes note of the supervision notice in force for `accountId`, as the door of « J'ai compris »
 * (messaging.acknowledge_supervision_notice) writes it: the version in force in the member's language (English
 * otherwise), nature acknowledgement, channel supervision_notice_screen, idempotent. A journey that is not about the
 * notice writes without the screen in front of the field. It is written in base, not through the route: the route
 * is bounded per client address (10 a minute), and every journey of the suite shares one address. The CI publishes
 * the texts in force (`db:publish-terms --latest`), so a notice is due there; on a workstation none may be, and
 * nothing is then done. The journey of the notice itself (L4F-S4) does not call it.
 */
export async function takeNoteOfSupervisionNotice(
  accountId: string,
): Promise<void> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    await sql`
      insert into identity.terms_acceptances
        (account_id, terms_version_id, channel, nature, locale)
      select ${accountId}::uuid, v.id, 'supervision_notice_screen', 'acknowledgement', v.locale
        from identity.terms_versions v
        join identity.accounts a on a.id = ${accountId}::uuid
       where v.document_kind = 'supervision_notice'
         and v.locale::text in (coalesce(a.preferred_language::text, 'en'), 'en')
         and v.effective_to is null
         and v.effective_from <= now()
       order by (v.locale::text = coalesce(a.preferred_language::text, 'en')) desc
       limit 1
      on conflict do nothing`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}
