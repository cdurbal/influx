# RUD-A — Lectures servies ou retirées (arbitrage `architecte`)
> 2026-11-30 · fiche `rud-fiche.md` · F0 (`run.md`) : « 1 oui, 2a, 3 oui, 4 oui aux deux, 5 oui » · `C/` = `packages/contracts/src/`, `D/` = `apps/api/src/domains/`, `M/` = `supabase/migrations/` · relu par S (`modele-secu.md`), qui peut retirer un volet ; RU-25 : forme par M.

## 0. Règles communes (valent pour chaque ligne)

1. **Route neuve plutôt qu'enum élargi.** `queueCodeSchema` (`C/backoffice-queues.ts:46-52`) type `QUEUE_ADDRESS: Record<QueueCode, string>` d'un composant (`apps/backoffice/src/components/queue-view-model.ts:25`) : l'élargir imposerait une ligne dans `components` (invariant 3). Les lectures neuves sur plusieurs files portent leur propre enum `overviewQueueCodeSchema` (`C/backoffice-queues.ts`), neuf codes dans l'ordre du rail : `profiles_advertiser`, `profiles_creator`, `portfolio_moderation`, `verification_creators`, `verification_brands`, `verification_disputes`, `identity_change_review`, `campaigns`, `team_selection`.
2. **Champ ajouté** = clé nouvelle d'un `strictObject`, `nullable()` si la donnée peut manquer ; `.optional()` seulement à côté d'une clé déjà optionnelle (AL21). Un type lu par un composant reste un sur-ensemble : aucun composant touché.
3. **Route neuve** : schéma zod de réponse dans `C/` ; modèle dans `API_ROUTE_MODELS` (`C/route-models.ts:19`) ; ligne de `apps/api/db-tests/t14-backoffice-route-inventory.test.ts` (backoffice) ou du T14 du domaine (membre) ; lecture par `withBackofficeSession` (`D/identity/backoffice-session.ts`, `SET LOCAL ROLE influx_agent|influx_admin`, `aal2`) ou la session membre ; aucun `BYPASSRLS` ; compte inconnu, interne ou de l'appelant : 404 identique (T14.3, T14.4) ; `Cache-Control: no-store`.
4. **« Sans lecture identifiée »** = codes, identifiants, instants, verrous, prénoms d'équipe, nom commercial d'une marque (servi sans journal par les listes, `C/backoffice-queues.ts:229`) ou alias d'un créateur (couche A). Nom légal, `@`, pseudo ou visuel lus par un agent sont journalisés : dans la transaction de la fiche (`history.account_read`, `M/0132:864`) ou par la porte de visuel (§3).
5. **Numérotation.** La première migration écrite par RUD prend `0335`, chaque suivante le numéro suivant, dans l'ordre des commits 03 (visuels, si S l'accorde), 06, 07, 08 : avec le volet visuel `0335` 03, `0336` 06, `0337` 07, `0338` 08 ; sans lui, un rang plus bas chacune. « `0335` si F0 » (fiche, ligne 08) se lit « la migration de 08 » (EC-RUD-A-1). Chaque migration : SQL relu, `REVOKE ALL` à `public, anon, authenticated, service_role`, `SECURITY DEFINER` à `search_path = ''` et propriétaire `NOLOGIN` sans membre (`03` P7), assertions de fin, toute la suite base, commit signalé I-4.
6. Aucune réponse ne porte montant, taux, net, devise, budget, tarif, e-mail, téléphone ni adresse.

## 1. Commit 01 — E04, E16, `me`

**E04-Q01 — servie.** `GET /v1/bo/queues/overview` (neuve) → `queueOverviewResponseSchema` : `asOf` (instant de la base) ; `queues[]` aux champs de `queueCountersSchema` (`C/backoffice-queues.ts:123-132`) mais `queue: overviewQueueCodeSchema`, les neuf files ; `syncFailures: { brevo, apollo, oldestAt }` (paires en échec, règle d'E21-Q02) ; `dualControl: { pending, oldestRequestedAt } | null`, `null` pour un agent sans refus journalisé (`adminOnly`, `D/backoffice/actions-dual-control-routes.ts:280`, CA63), décompte au prédicat de `pendingDualControlIds` (`:282`) ; `totals: { pending, overdue }`, somme faite dans `apps/api` des seules lignes servies au rôle (E21-Q12), un échec compté par paire, jamais un cas normal (`05` RG100). Sources, RG36 compris, aucune règle neuve : `readCounters` (`D/backoffice/queues/repository.ts:119`), files 2 et 3 (`D/backoffice/creator-queues/lists/repository.ts:120`), files 4 à 6 (`verificationCounters`, `D/backoffice/verification-queues-routes.ts:362`), file 7 (`D/backoffice/campaign-queue/lists/repository.ts:54`), file 9 (`D/backoffice/team-selection-queue/repository.ts:56`). Agent, admin. Sans lecture identifiée (nombres). Onze lignes fixes. `GET /v1/bo/queues/counters` inchangé.

**E04-Q02 — servie.** `GET /v1/bo/queues/attention` (neuve) → `{ asOf, overdue: { items, more }, claims: { items, more } }`, item `{ queue: overviewQueueCodeSchema, entryId, label: string|null, slaDueAt, claimedAt: instant|null }`. `overdue` : entrées ouvertes échues, échéance la plus ancienne d'abord ; `claims` : verrous vivants de l'appelant, `claimedAt` décroissant. Source : la fonction de liste de chaque file, filtre `overdue` puis `holder: me` (mêmes conditions et politiques), 20 par file, fusion triée, **coupe à 20** par bloc, `more` si coupé. `label` = libellé de ligne déjà servi : `brandName` (files 1, 9 : `C/backoffice-queues.ts:229`, `:673`), `alias` (2, 3 : `C/creator-queues.ts:246`, `:286`), `displayName` (4 à 6 : `C/verification.ts:1060`, `:1553`, `:1808`), `title` (7 : `C/campaign-review.ts:274`). Agent, admin. Sans lecture identifiée.

**E04-Q07 — servie en partie.** `backofficeMeResponseSchema` (`C/backoffice-auth.ts:266-277`) : `displayName: z.string().nullable()` = `identity.accounts.display_name` de la session (prénom écrit à l'acceptation, `M/0131:979-980`), lu avec l'adresse par `ownProfile` (`D/identity/repository.ts:410-423`). **Retirée** : l'initiale du nom, aucune colonne de nom (`M/0004:252-281`) ; S04 = « Prénom · rôle », rôle en minuscules. Même règle pour « Prénom N. » d'E16 (`accountOwnerSchema.displayName`, `C/backoffice-accounts.ts:174-177`).

**E04-Q10 — servie.** `alertSchema` (`C/backoffice-actions.ts:662-683`) : `brandName: z.string().nullable().optional()`, présent avec `accountId` sur AL21 seule : `profiles.advertiser_profiles.legal_name` (nom commercial, EC-L2C-3) par jointure gauche dans `creatorSearchVolume` (`D/backoffice/alerts/repository.ts:387-405`). Admin (destinataires d'AL21, `D/backoffice/alerts.ts:5`). Sans lecture identifiée (règle 0.4) ; jamais la raison sociale ni le contact ; ouvrir la fiche reste le lien journalisé (RG40). Plafond : celui des alertes.

**E16-Q06 (F0 4-ii) — servie.** `accountRowSchema` (`C/backoffice-accounts.ts:180-196`) : `publicName: z.string().nullable()` = nom commercial (`advertiser_profiles.legal_name`) ou alias (`creator_public_profiles.alias`), jointures gauches dans `memberAccounts` (`D/backoffice/accounts/repository.ts:210-260`), `null` sans profil ; jamais l'adresse, même masquée, ni le domaine. Agent, admin. Sans lecture identifiée ; la recherche par adresse reste journalisée (RG98). Page de 20 à 50 (`C/backoffice-accounts.ts:33-34`). La fiche hérite du champ (`.extend`, `:486`).

**E16-Q10 — retirée.** Aucun total d'inscrits (RG34, `03` C(17)) ; pied « Page n », rang tenu par l'écran ; le total d'une file reste `pending`.

## 2. Commit 02 — E06 (toute fiche, marque)

**E06-Q01 — servie.** `GET /v1/bo/accounts/:id/entries` (neuve) → `{ asOf, heldByCaller: boolean, items, more }`, item `{ queue: overviewQueueCodeSchema, entryId, createdAt, slaDueAt, overdue, holder: accountOwnerSchema|null, heldByCaller }`. Marque : files 1, 4 (marques), 7, 9 ; créateur : 2, 3, 4 (créateurs), 5, 6 ; entrées ouvertes de ce compte, mêmes tables et politiques que les listes (la file 7 cache à son premier examinateur, `M/0312`). Compte tenu par l'appelant : `heldByCaller: true`, `items` vide (RG36). Sans lecture identifiée. **20 au plus**, échéance la plus ancienne d'abord. Index partiels d'état ouvert existants (ex. `M/0307:271-279`).

**E06-Q02 — servie.** `POST /v1/bo/accounts/:id/campaigns/search` (neuve, lecture seule ; corps `{ cursor?, limit 1-50 = 20 }` : un curseur ne passe pas le relais en requête, `C/backoffice-queues.ts:187-191`) → `{ items, nextCursor }`, item `{ id, title, status, createdAt, updatedAt, submittedAt, firstPublishedAt, applicationsCloseOn, startsOn, endsOn }`, tri `updated_at desc, id`, `erased_at is null`, compte marque (créateur : 404 comme l'inconnu). Colonnes de l'agent (`M/0308:302-313`), jamais budget ni bloc interne. Sans lecture identifiée (titres et états, comme la file 7, `C/campaign-review.ts:269-290`) ; la fiche d'une campagne reste journalisée. Index `campaigns_advertiser_status_idx` (`M/0303:380-381`). **Retirée** : la langue (aucune colonne, `M/0303` `campaigns.campaigns`) ; la fiche porte celle du compte.

**E06-Q03 — servie en partie.** `historyEventSchema` (`C/backoffice-accounts.ts:332-341`) : `actorDisplayName: z.string().nullable()` = `identity.accounts.display_name` de l'acteur `agent` ou `admin`, sinon `null`, dans la transaction qui écrit `history.account_read`. L'objet est déjà dans `details`. **Retirée** : « Consultations : 12 cette semaine, par 3 agents » (l'agent ne lit le registre que par `read_subject_history`, 1 à 200 lignes, `M/0132:837` ; `audit_events` à l'admin seul, `M/0006:586`) ; l'écran regroupe par jour les `history.account_read` de la page servie.

**Compléments `R06b` §5.** Nom public : déjà servi (`account.companyName` = nom commercial, `D/backoffice/accounts/repository.ts:225`, `:230`). Secteur : `accountBrandSchema.profile.primarySector: z.string().nullable()` (`C/backoffice-accounts.ts:426-436`). Auteur d'un badge : `accountBadgeRowSchema.grantedBy: accountOwnerSchema.nullable()` (`C/verification.ts:1456-1478`) depuis `verification.badges.granted_by_account_id` (`M/0221:873`, lu par l'agent `:1139`). Logo : route de 05.

## 3. Commit 03 — E05, E06b, visuels

**E05-Q03 — servie.** `nextEntrySchema` (`C/backoffice-queues.ts:522`) et `nextVerificationEntrySchema` (`C/verification.ts:758-760`) : `label: z.string().nullable()`, libellé de l'entrée suivante (règle d'E04-Q02), dans la transaction de la décision ; les consommateurs `{ entryId } | null` restent valides. Sans lecture identifiée ; l'ouvrir reste le geste journalisé.

**E05-Q08 — retirée en partie.** L'historique sert ce que l'ouverture porte : dépôt, prise vivante, dernière levée forcée, décision (`C/backoffice-queues.ts:400-411`). **Retirées** : prises antérieures et leurs auteurs — les `queue.*` ont pour sujet `queue_entry`, que `read_subject_history` refuse (`M/0132:833-840`), et l'agent n'a aucun droit sur `audit_events` ; une porte neuve du registre pour un élément non bloquant n'est pas accordée.

**E05-Q10 — aucune lecture.** Réseaux et formats en deux propriétés (`lists.networks`, `lists.formats`, `C/backoffice-queues.ts:302-303`), libellés dans `apps/backoffice/src/messages/fr.ts` ; « Instagram : publication » retiré.

**E06-Q04 (F0 4-i) — servie.** `accountCreatorSchema` (`C/backoffice-accounts.ts:469-477`) gagne :
- `identity: { legalFirstName, legalLastName, alias }` (`profiles.creator_identities.legal_first_name`, `legal_last_name` ; `creator_public_profiles.alias`) ;
- `topics: { primary: string|null, secondary: string[] }` (`primary_topic_code`, `profiles.creator_topics`) ;
- `profile: { status, completenessPercent, changedFields, decisions (20 au plus), hasMoreDecisions }` sur le modèle de `accountBrandSchema.profile` (`:426-436`) : statut de la vitrine, `creator_identities.completeness_percent` (valeur de la file 2, `D/backoffice/creator-queues/lists/repository.ts:344`), champs en attente (`profiles.creator_field_revisions`), décisions closes de la file 2 (`profiles.creator_review_entries`, `M/0243`) ;
- par ligne (`accountCreatorNetworkSchema`, `:446-460`) : `handle`, `pseudonym` (`creator_social_accounts`), `audienceShares: [{ dimension: country|age|gender, code, sharePercent }]` (`creator_audience_countries`, `_ages`, `_genders`).

Jamais `contact_email`, `contact_phone`, `address_line`, `postal_code`, `city`, `profile_url`. Droits existants : `SELECT` agent, admin en `aal2` (`M/0217:463-478`, `M/0216:307`). Journal : `history.account_read` de la même transaction, lu avant l'historique (`D/backoffice/account-creator/repository.ts:9-11`) ; avis RGPD « avant production » inscrit par 00. Une fiche.

**Invitant (E06b, `R06b` §5) — servi.** `accountDetailResponseSchema` (`C/backoffice-accounts.ts:485-505`) : `invitation: { invitedBy: accountOwnerSchema.nullable(), invitedAt } | null` par `identity.accounts.signup_invitation_id` → `backoffice.member_invitations.created_by_account_id`, `created_at` (agent, `M/0131:1321-1324`). Journal : la fiche.

**RU-42 (E06-Q13), part technique — servie si S l'accorde.** Migration `0335` : porte `profiles.read_creator_visual_for_agent(p_item_id uuid, p_context text)` → `(object_key, byte_size, width, height)`, `SECURITY DEFINER`, propriétaire `influx_moderation_definer` (lit déjà `object_key`, `M/0244:1738-1770`), `EXECUTE` à `influx_agent`, `influx_admin` ; appelant par `profiles.require_review_agent(false)` ; visuel `approved` d'un compte qui n'est pas celui de l'appelant, sinon 42501 (une réponse) ; `p_context` ∈ {`account_record`, `identified_search`}, sinon 22023 ; une ligne `profiles.visual_read` {context, item_id} sur le sujet `account` (code ajouté à `audit.event_types`, `sensitive`), jamais la clé. Route `GET /v1/bo/creators/:id/visuals/:visualId?context=…` → `portfolioImageResponseSchema` (`C/creator-portfolio.ts:216`), relais comme les images de file. La fiche liste les visuels approuvés sans clé : `portfolio.visuals: [{ id, order, width, height }]` (8 au plus, colonnes de l'agent `M/0242:752-759`) ; octets au geste (RU-42). Un visuel par appel.

## 4. Commit 04 — E13

**E13-Q01 — servie en partie.** `identifiedCreatorRowSchema` (`C/identified-creator-search.ts:140-171`) : `headline: string|null`, `topics: { primary, secondary[] }`, `coverVisual: { id, width, height } | null` (premier visuel `approved` par `display_order` d'une vitrine `published`, sinon photo neutre). Lecture complémentaire dans la transaction de la recherche, sous `influx_agent`, par les comptes de la page (`creator_public_profiles` `M/0216:307`, `creator_topics` `M/0216:348`, `portfolio_items` sans clé `M/0242:752-759`) ; la porte de `0328` est inchangée. Octets : route de 03, `context=identified_search` (un journal par visuel). Pays : déjà servis (`residence.country`, `mainAudience.country`) ; plusieurs pays, ville libre : E13-Q04 (`expert-matching`). Journal : recherche et impressions nominatives (RG78, `M/0328`). Sans le volet visuel de S, `coverVisual` n'existe pas.

**E13-Q02 — servie.** `POST /v1/bo/campaigns/linkable/search` (neuve, lecture seule ; corps `{ brand?: string trim 2-80, cursor?, limit 1-50 = 20 }`) → `{ items: [{ campaignId, title, status, brandName, advertiserAccountId }], nextCursor }` : campagnes admises au sens de `search.is_admitted_campaign` (`pending_review`, `published`, `paused`, `closed`, non effacée, `M/0322:71-76`), prédicat récrit en SQL sous `influx_agent` (colonnes `M/0308:302-313`) ; `brand` filtre le nom commercial (`ILIKE` paramétré, `%` et `_` échappés) ; tri `updated_at desc, id`. Sans lecture identifiée. Index `campaigns_advertiser_status_idx`.

**E13-Q03 — servie.** `GET /v1/bo/agents` (neuve) → `{ agents: [{ accountId, firstName }] }` : comptes internes actifs de rôle `agent` ou `admin`, hors compte de secours (`identity.agent_profiles.is_active`, `is_break_glass`, `first_name`, `M/0004:252-281`), lus par l'agent (`M/0004:492-499`), tri par prénom, **200 au plus** (`INTERNAL_ACCOUNT_LIST_CAP`, `C/backoffice-invitations.ts:177`). Sans lecture identifiée (prénoms d'équipe, déjà servis par `dualControlTargetSchema`). Adresse, rôle, état restent à `/v1/bo/internal-accounts` (admin). « Sans responsable » de G8 : E13-Q04.

## 5. Commit 05 — E12, E17, E18, logo

**E12-Q1 — servie.** `campaignSummarySchema` (`C/campaign.ts:463-475`) : `missingCount: z.number().int().nonnegative().nullable()`, longueur de `missingCampaignFields` (`packages/domain/src/campaign/required.ts:204`, comme `D/campaigns/campaign.ts:103`) pour `draft` et `rejected`, `null` sinon ; seconde lecture des seules campagnes de ces états par la requête de `readOwnCampaign` sans filtre d'identifiant (`D/campaigns/repository.ts:255-295`). Session marque, ses campagnes. Liste inchangée (`:314-339`).

**E17-Q02 — servie en partie.** `campaignEntryHistorySchema` (`C/campaign-review.ts:395-403`) : `slaDueAt`, `overdue` (ouverte et échue), `claim: entryClaimSchema.nullable()` (`null` close) ; colonnes de l'agent (`M/0307:457-459`), politique `M/0312`. Logo : `GET /v1/bo/accounts/:id/brand-logo` (neuve) → `{ logo: brandLogoSchema.nullable() }` (`C/brand-profile.ts:507`), logo **actif** seul (`profiles.brand_logo_objects`, `state = 'active'`, lu par l'agent en `aal2`, `M/0204:222`, `:229-232`), relais comme `D/backoffice/queues-logo-routes.ts` ; sert aussi E06. Sans lecture identifiée : objet public, servi à tout créateur d'une campagne ouverte (`03` C(39)) ; un logo en revue reste lu par la route journalisée de la file 1. **Retirées** : référence `CMP-…` (aucune colonne ; `internalReference` est celle de la marque) et langue de campagne (aucune colonne).

**E18-Q1 — retirée.** Aucune référence `CMP-…` (ni colonne ni règle) ; la date de création et `internalReference` (servie) restent.

**E18-Q5 — servie.** `campaignResponseSchema` (`C/campaign.ts:407-459`, hérité par `submit` et `pause|resume|close`) : `pausedAt`, `pauseOrigin: brand|influx|null`, `campaignClosedAt` (lisibles de la marque, `M/0309:199-200` ; pas `closedAt`, nom d'une colonne `verification.*` que TM11.3 tient hors des réponses membres) ; `reviews: [{ submittedAt, decidedAt: instant|null, state }]` (20 au plus, la plus récente d'abord) depuis `campaigns.campaign_review_entries` (`created_at`, `decided_at`, `state`, colonnes de la marque `M/0307:444-446`) ; la publication est la décision `published` (la marque ne lit pas `first_published_at`). Jamais un agent, un verrou ni une échéance. Session marque.

## 6. Commit 06 — E09, E02b, E14, E15

**E09-Q2 — servie (dernier ajout, vignettes).** Migration (règle 0.5) : `search.shortlist_summaries` (`M/0324:385`, `jsonb`, signature égale) recréée par son propriétaire avec deux clés : `lastAddedAt` (`max(shortlist_items.added_at)`, `null` liste vide ; aucune colonne de modification, `M/0316` `search.shortlists`) et `visuals` (3 au plus : des 3 créateurs visibles ajoutés en dernier, le premier visuel approuvé, `{ alias, visualId }`) ; droits colonne du propriétaire ajoutés nommément s'il en manque, politique bornée aux visuels approuvés des vitrines publiées et cherchables. `shortlistSummarySchema` (`C/shortlists.ts:74-80`) : `lastAddedAt: instant.nullable()`, `visuals` (3 au plus). Octets : route existante `/v1/creator-search/profiles/:alias/visuals/:visualId` (`search.read_creator_visual`, `M/0323:454`). Couche A seule, créateurs déjà servis à la marque (`M/0324`) ; T1 sur la charge brute, TM11. Écran : « dernier ajout », jamais « modifiée ».

**E02b-Q2 — retirée.** S26 retiré, réseau principal nommé : la couche A ne sert l'audience que de la ligne principale (`C/creator-projection.ts:65-68`) ; l'étendre change sa dérivation et l'anonymat (P5).

**E14-Q4 — retirée.** La session du créateur ne lit aucune valeur constatée (`C/creator-projection.ts:110-113`, droits `M/0221:1135-1138`) ; E14.3-S10 montre les chiffres de la ligne et leur source, sans « Déclaré par vous ».

**E15-Q3 — retirée.** Même motif ; la note `preview.observed` reste.

## 7. Commit 07 — RU-24, E05b, E10, RU-25

**E05b-Q1 — aucune route d'API neuve.** `/campagnes/[id]/marque` · `/campaigns/[id]/brand` lit `GET /v1/open-campaigns/:id` (`brand`, `C/open-campaigns.ts:109-115`) et `…/brand-logo` ; garde et refus du créateur inchangés (C(39)). L'adresse de page relève de l'écran.

**E05b-Q2 — servie.** Migration (règle 0.5) : porte `search.read_open_campaigns_of_brand(p_campaign_id uuid)`, `SECURITY DEFINER`, propriétaire `influx_campaign_feed_definer`, `EXECUTE` à `influx_creator` seul ; gardes de `read_open_campaign` (`M/0315:299`) : appelant `creator` actif, campagne d'ancrage visible pour lui (`search.visible_campaigns()`, `M/0317:292`), sinon P0002 (une réponse), même seau ; une ligne `search.creator_campaign_reads` de sorte `brand_page` (contraintes `creator_campaign_reads_kind` et `_coherent` recréées : ancrage non nul, ni tri ni page, issues `served|refused|rate_limited`, `M/0314`) ; rend les campagnes **visibles et ouvertes aux candidatures** de la même marque, ancrage compris, `applications_close_on` croissant, **10 au plus**, jamais un identifiant de marque. L'export E-5 de `creator_campaign_reads` est relu : s'il filtre les sortes, il est recréé avec `brand_page`. Route `GET /v1/open-campaigns/:id/brand-campaigns` → `{ items: [{ id, publishedOn, campaign: { title, applicationsCloseOn } }], more }`. T1, TM11.

**E05-Q05, E05b-Q7, E05b-Q13 — servies (aperçu interne, lecture seule).** `openEntryResponseSchema` (`C/backoffice-queues.ts:417-435`) : `creatorPreview: campaignBrandViewSchema`, construit par `brandPublicViewOf` (`D/profiles/brand-public-view.ts:60`) sur le profil validé où chaque révision en attente remplace sa valeur (fusion de lecture, inverse de `validatedOf`, `D/backoffice/queues-routes.ts:199-221`), badge en vigueur (`verification.badges`), `hasLogo` vrai si un logo actif ou en revue existe ; jamais le contact. E05b.2 se rend de cette réponse, sans autre appel ; le logo en revue passe par la route journalisée existante. Journal : `queue.entry_opened`.

**E06-Q05 — servie.** Marque : `accountBrandSchema.publicView: campaignBrandViewSchema.nullable()` (profil publié seul, `brandPublicViewOf`). Créateur : `accountCreatorSchema.anonymousView: creatorProjectionBeforeSchema.nullable()` (`C/creator-projection.ts:79-104`) par le module unique (`D/profiles/creator/public-projection.ts`) appelé avec le compte de la fiche, `null` pour une vitrine jamais publiée ; la migration de 07 accorde `EXECUTE` sur `profiles.creator_layer_a(uuid)` à `influx_agent`, `influx_admin` (aujourd'hui `influx_creator` et le propriétaire de la recherche, `M/0319:256-257` ; fonction `INVOKER`, les politiques de l'agent s'appliquent). Visuels : identifiants ; octets par la porte de 03 (`account_record`), sans elle aucune image. Journal : `history.account_read`.

**E17-Q03 — servie.** `campaignRecordResponseSchema` (`C/campaign-review.ts:422-432`) : `creatorView: { campaign: campaignCreatorViewSchema, brand: campaignBrandViewSchema.nullable() } | null` = instantané courant (`campaigns.campaign_published_snapshots.payload`, agent, `M/0308:322-336`) et vue publique de la marque ; `null` sans instantané. Journal : `campaign.record_read`.

**E10-Q17 — servie.** `GET /v1/me/brand-profile/creator-view` (neuve) → `{ brand: campaignBrandViewSchema.nullable() }` par `readOwnBrandPublicView` (`D/profiles/brand-public-view.ts:92-97`), `null` tant que non publié. Session marque, données propres ; logo par `/v1/me/brand-profile/logo`.

**RU-25, placement.** `openCampaignRecordResponseSchema` gagne le champ que fixe M, calculé dans `apps/api` par la fonction pure unique sur l'instantané servi et la vitrine propre du créateur, lus dans la même transaction ; E05b et E08.2 le lisent de cette réponse. Aucune autre route.

## 8. Commit 08 — E21, RU-22

**E21-Q02 — servie.** `POST /v1/bo/sync-failures/search` (neuve, lecture seule ; corps `{ destination?, cause?, cursor?, limit 1-50 = 20 }`) → `{ asOf, items, nextCursor, summary }`. Ligne = paire (compte membre, destination) à l'état `failed` de la liste (`D/backoffice/accounts/repository.ts:113-125` : aucune ligne vivante, `contact_sync_states.last_status = 'failed'`) : `{ accountId, role, publicName, destination, cause, attempts, lastAttemptAt }`, `cause` par `D/backoffice/sync-causes.ts`, `attempts` de la dernière ligne `failed` de `leads.outbox_events` ; tri `last_attempt_at` croissant ; filtre `cause` dans les causes d'échec (`C/backoffice-accounts.ts:115-123`). `summary: { failed: { brevo, apollo }, oldestAt, normalCases: { brevo, apollo } }` (cas normaux = `skipped`, à part, RG100). Agent, admin (`03` C(33)). Sans lecture identifiée. Index `contact_sync_states_status_idx` (`M/0101:265`). Rejeu : `POST /v1/bo/leads/replays` inchangé.

**E21-Q05 — retirée.** Aucun alias dans l'objet d'une action (PD1, J8S-2) : « {action} « {badge} » · {réseau} · {rôle}, {pays} » depuis `dualControlTargetSchema` (`C/backoffice-actions.ts:432-445`).

**E21b (`R06b` §5).** Dernière connexion d'un interne : retirée (`identity.accounts.last_seen_at` n'est écrite nulle part, `M/0004:124`, `:171` ; une session n'est lisible que de son titulaire). Adresse masquée des invitations : aucune lecture (masquer à l'API retirerait une valeur, invariant 2 ; RU-30). Désactivation, transfert : Lot 5 (F0 3).

**RU-22, sélection jointe (F0 2a) — servie.** Migration (règle 0.5) :
- table `search.selection_request_creators (request_id → search.selection_requests on delete cascade, creator_account_id → identity.accounts, position smallint ≥ 1, primary key (request_id, creator_account_id))`, index `(creator_account_id)` ; colonne `search.selection_requests.selection_joined boolean not null default false` ;
- RLS forcée, politique restrictive refusant `influx_advertiser` et `influx_creator` (C(40)) ; `SELECT` à `influx_agent`, `influx_admin` en `aal2` ; insertion par le propriétaire de la porte seul ; `influx_privacy_definer` : `delete` quand la marque ou le créateur est effacé, export de la marque = nombre de créateurs joints, jamais un créateur ;
- porte `search.request_team_selection(p_filters, p_campaign_id, p_message, p_shortlist_id uuid default null)` : l'ancienne signature (`M/0325:294-297`) supprimée et recréée par son propriétaire, étapes de `0325` inchangées, puis, si `p_shortlist_id` : liste de l'appelant, sinon P0002 `shortlist` comme l'inconnue, rien écrit (RG61.4, CA39.2) ; profils visibles **à cet instant** par le moteur ancré sur la campagne de la liste, comme `read_shortlist` (RG61.2) ; `selection_limits.itemsPerList` au plus (RG61.3) ; zéro visible (liste vide ou masquée) : acceptée, `selection_joined` vrai, aucune ligne (RG61.4) ; ni nom de liste ni notes ; rien vers un créateur, l'outbox ni `matching.*` (RG61.5, CA39.4) ; `search.selection_requested` porte `joined_count`.

Contrat : `selectionRequestBodySchema` (`C/selection-requests.ts:26-30`) : `shortlistId: z.uuid().nullable().default(null)` (entrée fermée : `aliases` → 400, CA39.5). `teamSelectionRequestSchema` (`C/backoffice-queues.ts:704-726`) : `joinedSelection: { creators: [{ accountId, alias }] } | null` (`itemsPerList` au plus, ordre de `position`), lu à l'ouverture (journal `queue.entry_opened`), alias de `creator_public_profiles` ; un créateur s'ouvre par sa fiche (RG40). Le « Not here » de `M/0330:55` est levé.

## 9. RU-24 et RU-40, récapitulatif

- **RU-24** : page de marque (§7, E05b-Q1, Q2) ; aperçu par la marque (E10-Q17) ; aperçus internes en lecture seule (E05-Q05, E06-Q05, E17-Q03). Aucun lien du backoffice vers `apps/web`.
- **RU-40** : « Mes vérifications » sans route neuve (`GET /v1/me/verification`, `…/disputes`, `/v1/me/creator-profile/networks`, `/v1/me/brand-verification`) ; demande ouverte au clic par `POST /v1/me/verification/requests` (E14-Q2). Échecs : `POST /v1/bo/sync-failures/search` (08), compteurs de `…/queues/overview` (01). « Actions à valider » : `/v1/bo/dual-control`.

## 10. Index des questions

| Question | Issue | Commit | Question | Issue | Commit |
|---|---|---|---|---|---|
| E02b-Q2 | retirée | 06 | E13-Q01 | servie en partie | 04 (+03) |
| E04-Q01 | servie | 01 | E13-Q02 | servie | 04 |
| E04-Q02 | servie | 01 | E13-Q03 | servie | 04 |
| E04-Q07 | servie en partie | 01 | E14-Q4 | retirée | 06 |
| E04-Q10 | servie | 01 | E15-Q3 | retirée | 06 |
| E05-Q03 | servie | 03 | E16-Q06 | servie | 01 |
| E05-Q08 | retirée en partie | 03 | E16-Q10 | retirée | 01 |
| E05-Q10 | aucune lecture | 03 | E17-Q02 | servie en partie | 05 |
| E05b-Q1 | sans route neuve | 07 | E17-Q03 | servie | 07 |
| E05b-Q2 | servie | 07 | E18-Q1 | retirée | 05 |
| E05b-Q13 | servie | 07 | E18-Q5 | servie | 05 |
| E06-Q01 | servie | 02 | E21-Q02 | servie | 08 |
| E06-Q02 | servie | 02 | E21-Q05 | retirée | 08 |
| E06-Q03 | servie en partie | 02 | E10-Q17 | servie | 07 |
| E06-Q04 | servie | 03 | RU-22 | servie | 08 |
| E06-Q05 | servie | 07 | RU-42 | si S | 03 |
| E09-Q2 | servie | 06 | E12-Q1 | servie | 05 |

## 11. Phrases pour `R06a` (retraits)

E02b-Q2 « audience du réseau principal seule » · E04-Q07, E16 « Prénom · rôle, sans initiale » · E05-Q08 « prises antérieures retirées » · E05-Q10 « réseaux et formats en deux propriétés » · E06-Q02, E17-Q02 « langue de campagne retirée » · E06-Q03 « consultations regroupées par jour, sans total » · E14-Q4, E15-Q3 « aucune valeur constatée côté créateur » · E16-Q10 « Page n, sans total » · E17-Q02, E18-Q1 « référence CMP-… retirée » · E21-Q05 « objet sans alias » · E21b « dernière connexion retirée » · E09-Q2 « dernier ajout, jamais modifiée ».

## 12. À relire par S, écarts

- **S** : volet visuel `0335` (RU-42, E13-Q01 ; un journal par visuel, couverture chargée avec la carte) ; logo actif sans journal (05) ; identité créateur dans la fiche (E06-Q04) ; `publicName` des listes (E16-Q06, E21-Q02) et `brandName` d'AL21 ; `EXECUTE` de `creator_layer_a` à l'agent (07) ; porte `read_open_campaigns_of_brand` (07) ; table de RU-22 (08).
- **EC-RUD-A-1** : numérotation des migrations par la règle 0.5, la fiche écrivant `0335` pour 08 seul.
- **EC-RUD-A-2** (constat, non corrigé) : `identity.accounts.last_seen_at` n'est écrite par aucune fonction ; `accountRowSchema.lastSeenAt` (`C/backoffice-accounts.ts:195`) est donc toujours `null`.
- **EC-RUD-A-3** (constat, non corrigé) : `GET /v1/me/campaigns` n'est pas paginée (`D/campaigns/repository.ts:314-339`) ; RUD n'en change pas la borne.
