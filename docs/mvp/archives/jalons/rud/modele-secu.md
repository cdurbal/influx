# RUD-S — Relecture sécurité du modèle A (`expert-cybersecurite`)
> 2026-11-30 · fiche `rud-fiche.md` · F0 (`run.md`) : « 1 oui, 2a, 3 oui, 4 oui aux deux, 5 oui » · relit `rud/modele-archi.md` (489a941e) · `C/` = `packages/contracts/src/`, `D/` = `apps/api/src/domains/`, `M/` = `supabase/migrations/`, `T/` = `apps/api/db-tests/` · grille `.claude/agents/expert-cybersecurite.md` (bloquant, important, à surveiller).

## 0. Verdict

**Aucun veto.** Toutes les lectures de A sont accordées ; six amendements (S-1 à S-6) et quatre précisions (S-7 à S-10) s'imposent au commit nommé, au même titre que le modèle A, qu'ils amendent. **Volet visuel accordé** : la migration `0335` (03) et `coverVisual` (04) existent ; la numérotation de A §0.5 tient (`0335` 03, `0336` 06, `0337` 07, `0338` 08). Un écart à un amendement S est **bloquant pour `production`** (D71) et relevé à la revue R ; sur `main`, il ne bloque ni build ni `staging`.

## 1. Relecture ligne à ligne

| Ligne de A | Issue | Motif (fichier, ligne) |
|---|---|---|
| §0.1 enum propre aux lectures neuves | accord | Aucun composant touché (invariant 3) ; aucun effet de droit |
| §0.2 champs `nullable()` | accord | Ligne 2 de P5 : le schéma strict filtre ce qui n'est pas déclaré (`03` l. 921) |
| §0.3 route neuve : zod, inventaire, `SET LOCAL ROLE`, 404 identique, `no-store` | accord | Réponse émise après `COMMIT` (`D/identity/backoffice-session.ts:87-96`) ; T14 (`03` l. 1874) ; précision S-10 |
| §0.4 « sans lecture identifiée » | accord, amendé | Le nom commercial est `advertiser_profiles.legal_name` (S-7) ; l'alias sert sans journal **sauf** dans une réponse à une recherche par adresse (S-2) |
| §0.5 numérotation, `REVOKE ALL`, `SECURITY DEFINER`, propriétaire `NOLOGIN` | accord | Volet visuel accordé : `0335` à `0338` |
| §0.6 aucun montant, contact ni adresse | accord | D46, D48, D78 ; tests RUD-T (§5) sur la charge brute |
| E04-Q01 `queues/overview` | accord | `dualControl` nul pour l'agent, sans refus journalisé (`D/backoffice/actions-dual-control-routes.ts:280`, CA63) ; total des seules lignes servies au rôle |
| E04-Q02 `queues/attention` | accord | `label` = alias ou nom commercial, jamais le `@` (`C/verification.ts:1049-1060`) ; 20 par bloc (RG34) ; `claims` de l'appelant seul |
| E04-Q07 `me.displayName` | accord | Donnée propre de la session (`D/identity/repository.ts:410-423`) |
| E04-Q10 `brandName` d'AL21 | accord, S-7 | AL21 aux administrateurs seuls (`D/backoffice/alerts.ts:5`) ; aucune lecture de fiche |
| E16-Q06 `publicName` des lignes | accord, **S-2** | La recherche par adresse exacte est libre et non journalisée (`M/0133:22-24`) |
| E16-Q10 total retiré | accord | RG34, `03` C(17) |
| E06-Q01 `accounts/:id/entries` | accord, S-10 | Mêmes politiques que les listes (`M/0312` pour la file 7) ; 20 au plus |
| E06-Q02 `accounts/:id/campaigns/search` | accord, S-10 | Ni budget ni bloc interne ; curseur ≤ 50 ; compte créateur = 404 de l'inconnu |
| E06-Q03 `actorDisplayName` | accord | Prénom interne ; la page reste journalisée par `read_subject_history` (`M/0132:863-865`) |
| Compléments (secteur, `grantedBy`) | accord | Colonnes déjà lues par l'agent (`M/0221:873`, `:1139`) |
| E05-Q03 `label` de l'entrée suivante | accord | Même règle qu'E04-Q02 ; ouvrir reste le geste journalisé |
| E05-Q08, E05-Q10 retraits | accord | `read_subject_history` refuse `queue_entry` (`M/0132:833-840`) ; aucune porte neuve du registre |
| E06-Q04 identité dans la fiche | accord, **S-8** | F0 4-i ; journal `history.account_read` de la même transaction (`D/backoffice/accounts-routes.ts:349-376`) |
| Invitant (E06b) | accord | Prénom interne ; journal de la fiche |
| RU-42 porte `read_creator_visual_for_agent` | **accordée**, **S-1** | Patron de `queue.portfolio_read` (`M/0244:1738-1770`) ; voir §3 |
| E13-Q01 `headline`, `topics`, `coverVisual` | accord, S-1 | Ligne déjà journalisée nominativement (`M/0328:43-47`) ; voir §3 |
| E13-Q02 `campaigns/linkable/search` | accord, S-9 | `ILIKE` paramétré, `%` et `_` échappés ; la porte reste juge (`M/0328:35-38`) |
| E13-Q03 `GET /v1/bo/agents` | accord | Prénoms d'équipe ; compte de secours et inactifs exclus ; 200 au plus |
| E12-Q1 `missingCount` | accord | Campagnes propres de la marque |
| E17-Q02 échéance, verrou ; logo actif | accord, S-10 | Logo actif = objet public (`03` C(39)) ; lu par l'agent en `aal2` (`M/0204:222`, `:229-232`) ; le logo en revue reste sur la route journalisée de la file 1 |
| E18-Q1 retrait | accord | Aucune colonne |
| E18-Q5 `pausedAt`, `reviews` | accord | Colonnes de la marque sans agent, verrou ni échéance (`M/0307:443-451`) ; états `open`, `published`, `rejected`, `withdrawn` sans valeur interne (`M/0307:159`) |
| E09-Q2 `lastAddedAt`, `visuals` | accord, **S-5** | Un créateur masqué « ni montré ni compté » (`M/0324:417-422`, `:432-433`) |
| E02b-Q2, E14-Q4, E15-Q3 retraits | accord | P5 ; droits `M/0221:1135-1138` |
| E05b-Q1 sans route neuve | accord | Adresse par identifiant de campagne aléatoire (`M/0303:225`) |
| E05b-Q2 porte `read_open_campaigns_of_brand` | accord, **S-3** | Toute issue est rendue et sa ligne validée (`M/0314:52-55`) |
| E05-Q05, E05b-Q7, E05b-Q13 aperçu interne | accord | Jamais le contact ; `queue.entry_opened` ; sans `website` après 07a (`C/campaign-creator-view.ts:101`) |
| E06-Q05 `publicView`, `anonymousView` | accord, **S-6** | `creator_layer_a` est `INVOKER` (`M/0319:151-157`) ; `status` et `lineKey` ne sortent pas d'`apps/api` (`M/0319:251`) |
| E17-Q03 `creatorView` | accord | Instantané déjà servi aux créateurs ; journal `campaign.record_read` |
| E10-Q17 `me/brand-profile/creator-view` | accord | Données propres de la marque |
| RU-25, placement | accord | Calcul sur l'instantané servi et la vitrine propre de l'appelant : aucune donnée d'un tiers |
| E21-Q02 `sync-failures/search` | accord | Codes de cause seuls, jamais le message du fournisseur ni son identifiant de contact (`D/backoffice/accounts/repository.ts:13-14`) |
| E21-Q05, E21b retraits | accord | PD1 ; `last_seen_at` jamais écrite (§6) |
| RU-22 sélection jointe | accord, **S-4** | La porte en vigueur est celle de `0327:960-1050`, pas `0325:294` |

## 2. Amendements

**S-1 — Porte du visuel (03 ; important).** Surface : `profiles.read_creator_visual_for_agent`. Scénario : la route `GET /v1/bo/creators/:id/visuals/:visualId` passe `:visualId` seul à la porte ; le journal prend le compte du visuel, l'URL en nomme un autre, et la ligne `profiles.visual_read` ne correspond plus au compte affiché. Correctif :
1. signature `(p_account_id uuid, p_item_id uuid, p_context text)` ; visuel `approved` **de ce compte**, compte qui n'est pas celui de l'appelant (politique `M/0242:766-771`), sinon 42501, une réponse, aucune ligne écrite (rollback) ; `apps/api` répond le 404 de l'inconnu (T14) ;
2. `p_context = 'identified_search'` : vitrine `published` exigée, la règle de `coverVisual` ; `account_record` : tout visuel approuvé ; autre valeur : 22023. `influx_moderation_definer` lit déjà `status` (`M/0244:104-109`) : **aucun `GRANT` neuf** ;
3. `volatile` ; appelant par `profiles.require_review_agent(false)` (`M/0210:477-504`) ; une ligne `profiles.visual_read` `{context, item_id}` sur le sujet `account` = `p_account_id`, `sensitive`, jamais la clé ni la légende (D60) ; un visuel par appel ;
4. réponse `portfolioImageResponseSchema` (`C/creator-portfolio.ts:216-222`), `no-store`, `nosniff`, aucune clé ni URL de stockage.
Effort : faible (un paramètre, un prédicat).

**S-2 — Nom public des lignes d'inscrits (01 ; important).** Surface : `GET /v1/bo/accounts` et sa recherche. Scénario : la recherche par adresse **exacte** est libre et n'écrit rien (`M/0133:22-24`) ; avec `publicName`, un agent ou une session d'agent volée passe une liste d'adresses connues et obtient, sans trace ni plafond, l'alias anonyme de chacune : la ré-identification qu'A10 doit rendre détectable devient invisible. La recherche partielle est journalisée sans le terme (`M/0133:17-20`) : elle ne dit pas qui a été cherché. Correctif : **`publicName: null` sur chaque ligne d'une réponse filtrée par `email` ou `fragment`** (`D/backoffice/accounts/repository.ts:35-38`), quel que soit le rôle ; servi sinon. L'alias s'obtient alors en ouvrant la fiche, journalisée (RG40). F0 4-ii tenu : nom public ou alias, aucune adresse, jamais l'adresse et l'alias dans une même réponse non journalisée. Effort : une condition.

**S-3 — Page de marque (07 ; important).** Surface : `search.read_open_campaigns_of_brand`. Scénario : A écrit « sinon P0002 » ; une exception annule la transaction, la ligne `refused` n'est jamais validée, et le sondage d'identifiants de campagne par un créateur n'est ni journalisé ni compté, alors que les trois portes de `0314` rendent chaque issue et valident sa ligne (`M/0314:52-55`, `M/0315:343-349`). Correctif :
1. la porte rend `{outcome: served, items, more}`, `{outcome: refused}` ou `{outcome: rate_limited, retryAfterSeconds}`, chaque ligne validée ; `apps/api` répond un refus après `COMMIT`, au corps identique au refus de `GET /v1/open-campaigns/:id` (T14) ;
2. ancrage au prédicat exact de `read_open_campaign` (`M/0315:336-341`) : campagne de `search.visible_campaigns(appelant)`, **ouverte** (`not applications_closed`), `search.brand_public_row` non nul ; la page de marque n'existe jamais là où la fiche de campagne n'existe pas ;
3. le seau par `search.campaign_read_retry_after` avant toute lecture (`M/0315:318-326`), ligne `rate_limited` une fois par fenêtre (L3DS-1) ;
4. corps : `id`, `publishedOn`, `title`, `applicationsCloseOn` ; jamais `advertiser_account_id`, un identifiant de marque, le site web ni un contact.
Effort : faible (patron existant).

**S-4 — Sélection jointe (08 ; important).** Surface : `search.request_team_selection`. Scénario : recréer la porte depuis `0325:294` efface D85 (`lock_timeout` de 1 s, `M/0327:990-995`) et rouvre L3FS-1 et L3FS-3 (`decisions-detail.md` l. 871-881). Correctif :
1. nouvelle signature recréée **depuis `M/0327:960-1050`**, étapes inchangées, l'ancienne supprimée dans la même migration ;
2. le moteur des créateurs joints tourne **hors du verrou consultatif**, relu sous le verrou (D85 (2), `decisions-detail.md` l. 877) ; 55P03 donne 429 ;
3. fin de `0338` : les assertions de `M/0325:1942-1974` rejouées sur la signature à quatre arguments (propriétaire `influx_creator_search_definer`, définisseur, `search_path` vide, `EXECUTE` à `influx_advertiser` seul, ni couche I, ni Storage, ni `leads`, `matching`, `messaging`, `campaigns`) ;
4. table `search.selection_request_creators` : **aucun `GRANT`** à `influx_advertiser` ni `influx_creator` (ligne 1), politique restrictive en plus (ligne 2), ligne de T2 (`T/t2-rls-matrix.test.ts`) ; aucune écriture pour un rôle applicatif ;
5. la réponse à la marque ne nomme aucun créateur joint (ni alias ni nombre) ; `search.selection_requested` porte `{campaign_id, joined_count}`, jamais un identifiant de créateur (D60).
Effort : moyen (recréation sur la bonne base, assertions).

**S-5 — Résumés de liste (06 ; important).** Surface : `search.shortlist_summaries`. Scénario : `lastAddedAt` calculé sur toutes les lignes reste daté d'un ajout dont le créateur a disparu de la liste visible ; la marque déduit qu'un créateur masqué (blocage `matching.party_blocks`, exclusion) y demeure : l'oracle que D85 et `0327` ferment. Correctif :
1. `lastAddedAt` et `visuals` sur les **seules lignes comptées** (créateurs de `visible`, règle de `count`, `M/0324:417-422`), `null` sinon ;
2. `visuals` tirés de la source unique de la couche A (`search.anonymous_card`, `M/0324:355-376`, qui lit les visuels approuvés de `creator_layer_a`, `M/0319:235-241`) : aucune fonction neuve ne nomme `portfolio_items`, la liste blanche de T9 reste égale (`T/t9-evidence-unreachable.test.ts:149-153`) ; **aucun `GRANT` de colonne ajouté** (A §6 : « s'il en manque » devient « aucun ») ;
3. un créateur masqué après son ajout : réponse identique, octet pour octet hors `asOf`, à celle d'une liste où il n'a jamais été ajouté (méthode de T19 d).
Effort : faible.

**S-6 — `creator_layer_a` à l'agent (07 ; important).** Surface : `EXECUTE` sur `profiles.creator_layer_a(uuid)`. Scénario : L3E-T6 fige les appelants à `influx_creator` et au propriétaire (`T/creator-search-door.test.ts:670-676`) ; élargir la liste sans assertion nouvelle laisserait passer un `GRANT` futur au rôle annonceur. Correctif :
1. la liste attendue devient exactement `influx_admin`, `influx_agent`, `influx_creator`, propriétaire ; assertion nouvelle : `has_function_privilege` faux pour `influx_advertiser`, `influx_app`, `influx_worker` ;
2. **aucun `GRANT` de table à l'agent** pour ce besoin : si l'appel lève 42501 faute d'un droit, `ETAT: arret decision` ;
3. le module unique (`D/profiles/creator/public-projection.ts`) retire `status` et `lineKey` (`M/0319:251`) ; un test lit la charge brute.
Effort : faible.

**Précisions (sans gravité propre ; un écart devient important).**
- **S-7 — homonyme.** Le nom commercial est `profiles.advertiser_profiles.legal_name` (`M/0227:550-555`) ; la raison sociale est `profiles.advertiser_internal_details.legal_name` (RG48, RG80), jamais jointe par E04-Q10, E16-Q06, E21-Q02, E13-Q02 ni les labels d'E04-Q02. Test : raison sociale marquée absente de ces réponses.
- **S-8 — identité dans la fiche.** Liste de colonnes explicite, jamais `select *` : l'agent a `SELECT` sur toutes les colonnes de `creator_identities` et `creator_social_accounts`, contact compris (`M/0217:463-476`). Lecture avant `read_subject_history`, dans sa transaction, réponse après `COMMIT` (`D/backoffice/accounts-routes.ts:355-376`, `D/backoffice/account-creator/repository.ts:9-11`) : journal en échec, rien servi. Parts d'audience bornées par le schéma (cinq pays, `M/0217:326-327`).
- **S-9 — copie du prédicat d'admission (E13-Q02).** La porte identifiée refuse une campagne non admise (P0002, `M/0328:35-38`) : une divergence ne peut que refuser, jamais élargir. Test de parité sur les états `draft`, `rejected`, effacée.
- **S-10 — identifiant de compte dans l'URL.** Routes `accounts/:id/*` et `creators/:id/*` : inconnu, interne, autre rôle, compte de l'appelant : même 404, même corps (T14.3, T14.4).

## 3. Parts restantes

**RU-24 — page de marque.** Accordée sous S-3. Pas d'adresse devinable : identifiant de campagne aléatoire (`M/0303:225`), aucun identifiant de marque dans l'URL ni le corps. Pas d'annuaire : toute lecture part d'une campagne visible et ouverte, et rend au plus 10 campagnes de **cette** marque que **ce** créateur voit (`M/0317:292-334` : secteur refusé et blocage silencieux). Chaque lecture, servie ou refusée, est une ligne `brand_page` comptée dans le seau. Aperçus internes en lecture seule, aucun lien du backoffice vers `apps/web` (BO-8, `03` l. 1848).

**RU-42 et E06-Q13 — vignettes au geste.** Accordées sous S-1 (écart accordé par le fondateur, `22-refonte-ux-ui/06b-ecarts-et-anomalies.md` l. 163). La fiche liste `{ id, order, width, height }`, 8 au plus, sans légende ni clé ; les octets ne partent qu'au geste, une ligne `profiles.visual_read` par visuel, lisible dans l'historique du compte (sujet `account`, `M/0132:844-861`). Patron existant : `queue.portfolio_read` (`M/0244:1764-1767`).

**E06-Q04 — nom légal et pseudos sous RG40.** Accordés (F0 4-i) sous S-8 : `15` RG40 (l. 376) et RG42 (l. 395) les placent dans l'en-tête de la fiche créateur, vue interne. Jamais `contact_email`, `contact_phone`, `address_line`, `postal_code`, `city`, `profile_url`. Avis `expert-conformite-rgpd` « avant production », inscrit par 00.

**E13-Q01 — visuels publiés.** Accordés sous S-1 (2), couverture chargée avec la carte : le visuel d'une vitrine publiée est déjà servi aux marques (`M/0327:583-589`), la ligne est journalisée nominativement (une impression par ligne, `M/0328:43-47`), et chaque visuel ajoute sa ligne `profiles.visual_read`. Vitrine non publiée : `coverVisual` nul, photo neutre. Disponibilité : voir EC-RUD-S-1.

**E04-Q10 — nom public avec l'alerte.** Accordé sous S-7 : administrateurs seuls, nom commercial, jamais la raison sociale ni le contact, aucune lecture de fiche.

## 4. Commits I-4 attendus

I-4 (`03` l. 1925) : migration touchant RLS, `GRANT`, audit ou `SECURITY DEFINER` → marqueur `security-reviewed:` exigé avant `production`, couvert par l'attestation de la revue R.

| Commit | Migration | Objets de droit | Inventaire des routes |
|---|---|---|---|
| 03 | `0335` | code `profiles.visual_read` (`audit.event_types`, `sensitive`) ; porte `SECURITY DEFINER` de `influx_moderation_definer`, `EXECUTE` agent, admin (S-1) | +1 (`creators/:id/visuals/:visualId`) |
| 06 | `0336` | `search.shortlist_summaries` recréée par son propriétaire, sans `GRANT` neuf (S-5) | — |
| 07 | `0337` | porte `SECURITY DEFINER` de `influx_campaign_feed_definer`, `EXECUTE` créateur (S-3) ; contraintes de `creator_campaign_reads` ; export E-5 relu ; `EXECUTE` de `creator_layer_a` à agent, admin (S-6) | +2 (`open-campaigns/:id/brand-campaigns`, `me/brand-profile/creator-view`) |
| 08 | `0338` | table, RLS forcée, politique restrictive, `GRANT` agent, admin, suppression par `influx_privacy_definer` ; porte recréée (S-4) | +1 (`sync-failures/search`) |

Sans migration, relus en R sans marqueur exigé : 01 (+2 : `queues/overview`, `queues/attention`), 02 (+2), 04 (+2 : `campaigns/linkable/search`, `agents`), 05 (+1 : `accounts/:id/brand-logo`) ; 07a (retrait de contrat : T1 et TM11 côté créateur).

## 5. Tests d'abus à ajouter (RUD-T)

Chaque test sur la **charge brute** quand il parle d'une donnée (méthode de T1, `03` l. 1861), avec des valeurs marquées (`@pseudo_test`, nom légal, adresse, téléphone, domaine, raison sociale).

- **01** — RUD-T01.1 `overview` : agent, `dualControl` nul et total sans les files `adminOnly` ; admin, présent. RUD-T01.2 `overview`, `attention` sans `aal2` : 403 ; session membre : refus de l'inventaire. RUD-T01.3 `attention.claims` : les verrous de l'agent A absents de la réponse de B ; blocs coupés à 20, `more` à 21. RUD-T01.4 (S-2) liste sans filtre : alias présent ; avec `email` exact ou `fragment` : ni alias ni nom commercial dans la charge ; aucune ligne ne porte d'adresse. RUD-T01.5 AL21 : absente pour l'agent ; raison sociale marquée absente (S-7).
- **02** — RUD-T02.1 `entries`, `campaigns/search` sur un compte inconnu, interne, de l'appelant : même 404 ; `campaigns/search` sur un créateur : même 404. RUD-T02.2 campagnes : aucune clé de budget, de bloc interne ni de montant. RUD-T02.3 entrée de file 7 cachée à son premier examinateur ; compte tenu par l'appelant : `items` vide. RUD-T02.4 `limit` 51 ou curseur forgé : 400 ; aucun total. RUD-T02.5 page d'historique : exactement une `history.account_read`.
- **03** — RUD-T03.1 fiche créateur : une `history.account_read` par appel ; journal en échec simulé : rien servi. RUD-T03.2 contact, adresse et `profile_url` marqués absents (S-8). RUD-T03.3 porte : `has_function_privilege` faux pour `influx_advertiser`, `influx_creator`, `influx_app`, `influx_worker` ; propriétaire `NOLOGIN` sans membre, `search_path` vide. RUD-T03.4 visuel `pending`, `rejected`, retiré, purgé, inconnu, d'un autre compte que `:id`, du compte de l'appelant, sans `aal2` : même 404, aucune ligne. RUD-T03.5 contexte inconnu : 22023 ; `identified_search` sur une vitrine non publiée : refus. RUD-T03.6 servi : une `profiles.visual_read` `{context, item_id}`, ni clé ni légende dans la charge du registre. RUD-T03.7 la clé d'objet absente du corps et des en-têtes. RUD-T03.8 liste de la fiche : 8 au plus, sans légende. RUD-T03.9 `label` de l'entrée suivante : ni `@` ni nom légal.
- **04** — RUD-T04.1 `coverVisual` nul pour une vitrine non publiée ; aucune clé. RUD-T04.2 lecture complémentaire limitée aux comptes rendus par la porte ; page vide : aucune lecture. RUD-T04.3 `linkable` : `%` et `_` cherchés littéralement ; 1 ou 81 caractères : 400 ; campagnes non admises absentes (S-9). RUD-T04.4 `agents` : compte de secours et inactifs absents ; ni adresse, ni rôle, ni état ; session membre refusée. RUD-T04.5 journal de la recherche identifiée inchangé (une `search_queries`, une impression par ligne).
- **05** — RUD-T05.1 `brand-logo` : créateur, inconnu, interne : même 404 ; logo en revue non servi ; `no-store`, `nosniff`. RUD-T05.2 réponse de campagne à la marque : ni agent, ni verrou, ni `sla_due_at`, ni commentaire interne ; `reviews` ≤ 20. RUD-T05.3 campagne d'une autre marque : 404 de l'inconnue.
- **06** — RUD-T06.1 T1 sur les résumés ; `visuals` = `{alias, visualId}` seuls. RUD-T06.2 (S-5) créateur bloqué après son ajout : réponse égale à celle d'une liste sans lui ; `lastAddedAt` inchangé par un masqué. RUD-T06.3 octets d'un visuel de créateur masqué : aucune ligne. RUD-T06.4 T9 : liste blanche égale. RUD-T06.5 liste d'une autre marque : réponse de l'inconnue.
- **07** — RUD-T07.1 porte : `EXECUTE` à `influx_creator` seul. RUD-T07.2 (S-3) ancrage inconnu, grisé, en pause, de secteur refusé, de paire bloquée, de marque non publiée : corps `refused` unique, ligne `brand_page`/`refused` validée, 404 égal à celui de la fiche. RUD-T07.3 campagnes servies : visibles et ouvertes de la même marque seulement, 10 au plus, `more`. RUD-T07.4 aucun identifiant de marque, site, contact (charge brute, TM11). RUD-T07.5 seau plein : `rate_limited`, une ligne par fenêtre. RUD-T07.6 contrainte : ligne `brand_page` sans ancrage, ou avec tri ou page, refusée. RUD-T07.7 (S-6) `EXECUTE` de `creator_layer_a` égal aux quatre rôles ; `anonymousView` sans `status` ni `lineKey`. RUD-T07.8 aperçus (E05-Q05, E06-Q05, E17-Q03) : ni contact ni site. RUD-T07.9 `me/brand-profile/creator-view` sous session créateur : refus de l'inventaire.
- **07a** — RUD-T07a.1 domaine marqué absent de toute réponse créateur portant `campaignBrandViewSchema` (D46, RU-23).
- **08** — RUD-T08.1 `sync-failures` : ni message du fournisseur, ni identifiant de contact, ni adresse ; session membre refusée. RUD-T08.2 (S-4) T2 : aucun droit annonceur ni créateur sur la table ; agent et admin en lecture `aal2` seule ; aucune écriture applicative. RUD-T08.3 liste d'une autre marque : P0002 `shortlist`, rien écrit (ni demande, ni ligne, ni registre). RUD-T08.4 créateur masqué à l'instant : non joint ; zéro visible : `selection_joined` vrai, aucune ligne. RUD-T08.5 ≤ `itemsPerList`, ordre de `position`. RUD-T08.6 rien vers l'outbox, une notification ni `matching.*`. RUD-T08.7 réponse à la marque sans créateur joint ; registre sans identifiant de créateur. RUD-T08.8 effacement du créateur : lignes supprimées ; export de la marque : un nombre. RUD-T08.9 `lock_timeout` de 1 s conservé, plafond prouvé par deux connexions (patron `search-door-concurrency.test.ts`). RUD-T08.10 `joinedSelection` lu sous une seule `queue.entry_opened`.

## 6. Constats

- **EC-RUD-A-2 (à surveiller).** `last_seen_at` jamais écrite : `lastSeenAt` toujours nul ; aucune fuite. Un critère de compte dormant qui s'appuierait dessus (BO-7, revue PD6) serait aveugle : à écrire ou à retirer au Lot 5.
- **EC-RUD-A-3 (à surveiller).** `GET /v1/me/campaigns` non paginée : données propres de la marque, aucune aspiration d'un tiers ; borne à poser au Lot 6 avec L2BS-6.
- **EC-RUD-S-1 (à surveiller).** Couvertures d'E13 chargées avec la carte : jusqu'à 20 relais de 8 Mio au plus chacun par page (`C/creator-portfolio.ts:23`, `identified_view.pageSize` 20, `M/0328:15`), base64 en sus ; mémoire de `api` et `web` à mesurer sur `staging` avec RUK (conséquence de D82). Repli sans contrat neuf : couverture au geste, comme RU-42.
- **EC-RUD-S-2 (à surveiller, avant `production`).** Aucune limite de débit backoffice sur la porte du visuel : un balayage par une session volée est journalisé, pas freiné. Relève de L2BS-6 (Lot 6).
- **EC-RUD-S-3 (avis RGPD, Lot 6).** La sélection jointe n'apparaît pas dans l'export du créateur (RG61.5, CA39.4) ; légalité à confirmer par `expert-conformite-rgpd`.

**Verdict.** Livraison sur `main` autorisée sous conditions : S-1 à S-6 réalisés dans leur commit, S-7 à S-10 tenus, tests RUD-T ajoutés. `production` : revue R et attestation I-4 de `0335` à `0338`.
