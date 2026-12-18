# RUK-A — architecture (`architecte`), 2026-12-16
> Arbre `9213e14b` · `B/` = `apps/backoffice/src/components/`, `C/` = `packages/contracts/src/`, `D/` =
> `apps/api/src/domains/backoffice/`, `T/` = `apps/backoffice/tests/` · aucune route, aucun champ, aucune migration,
> sauf la question `FA` (§1).

## 1. E21.1, échecs de synchronisation (06)
- **Page.** `src/app/(app)/files/echecs-synchronisation/page.tsx` (`<Suspense>`), `B/SyncFailuresScreen.tsx`,
  `B/sync-failures-view.ts` (pur) ; `syncFailures.href` (`B/bo-nav.ts:133-139`) prend cette adresse.
- **Adresse.** `?vue=cas-normaux`, sinon À traiter ; À traiter seule : `destination`, `cause` (codes du contrat,
  autre valeur écartée) ; pages par `pagingOf`, `addressOf` (C32, sans total).
- **Lectures.** À traiter : `POST /v1/bo/sync-failures/search` (`C/backoffice-actions.ts:146-191`), une par état,
  réponse dépassée jetée ; en-tête et nombres des deux vues par son `summary`, échecs et cas normaux jamais additionnés
  (RG100). Cas normaux : `POST /v1/bo/accounts/search` `{ syncState: "skipped" }` (sans journal), une
  ligne par destination `skipped`, raison par `syncOf` (`B/accounts-view.ts:184-202`), sans pastille (E21.1-S04).
- **Une somme.** `pairCountOf({ brevo, apollo })` dans `bo-nav.ts` : `railCountersOf` (`:362-365`), en-tête, vues ;
  `B/AccountsScreen.tsx:241-244` lit `railCountersOf(overview)`.
- **Sélection.** Clé `{accountId}:{destination}`, indexée par vue et filtres, jamais par page : gardée de page en page,
  vidée au changement de vue ou de filtre et à la fermeture du compte rendu ; 200 au plus (`REPLAY_CAP`). `ReplayPanel`
  sous la barre, appel inchangé ; après `onDone` : relecture et `refresh()` du Shell.
- **Redirection.** `src/app/(app)/inscrits/page.tsx` devient serveur : `syncState=failed` →
  `redirect(hrefOfSection("syncFailures"))` (précédent `apps/web/…/auth/AuthPage.tsx:10`), sans filtre
  reporté ; ni `next.config.ts` (`T/guards.test.ts:545` fige `headers()`), ni `src/proxy.ts`.
- **Retraits.** `AccountsScreen.tsx:88-114`, `:150-156`, `:240`, `:265`, `:362`, `:468` ; `accounts-view.ts:26-28`,
  `:74-91`, `:110-135` (`causeWords` passe à `sync-failures-view.ts`) ; `replayPairs` (`B/view-model.ts:137-150`) ;
  « Ouvrir la file », `B/HomeDay.tsx:87` par `hrefOfSection`. Shell : requête d'`activePlaceOf` (`bo-nav.ts:212-249`),
  `search` de `crumbsOf` (`:392-414`), `useSearchParams` de `Frame` (`B/Shell.tsx:340`, `:416`, `:450`).
- **Réglage nommé : `FA`.** RG160 point 4 : la cause d'un incident nomme le réglage ; `syncFailureRowSchema`
  (`C/backoffice-actions.ts:160-170`) ne le sert pas et l'écran ne peut le déduire (deux réglages par destination, `D/sync-causes.ts:35-53`).
  Un champ est exigé : ligne `fondateur` `FA` (`ruk/FA.md`).

## 2. Fiches de compte (01 à 03)
- **Lectures, un seul appelant** : `B/use-account-record.ts` (neuf, sans JSX). Ouverture : `GET /v1/bo/accounts/:id`
  (RG40) ; la fiche servie, en parallèle et sans journal : `…/entries`, `…/badges`, `…/verification-requests`, et pour
  une marque `POST …/campaigns/search`, `GET …/brand-logo` ; fiche refusée : rien d'autre. Relue à « Voir plus »
  (`historyBefore`) et après une écriture qui la change (correction `changed`, rejeu unitaire), comme
  `B/AccountScreen.tsx:154-162`, `:206-214`, `:657-671` ; un bloc ou un repli n'appelle jamais. Badges, demandes,
  campagnes : relus après leur seul geste (`AccountBadgesBlock.tsx:231-241`, `AccountOpeningBlock.tsx:430`). Heure de
  lecture non servie (`0132` l. 863-865) : B.
- **01.** `AccountScreen` = crochet + `RecordLayout` (`B/ui/RecordLayout.tsx:45-84`), deux rôles. Main : `AccountTodo.tsx`
  (neuf, `entryHrefOf`, `heldByCaller` RG36), Profil, Campagnes (liste lue + brouillon actuel), Badges (badges et
  demandes en un tableau, `account-badges-view.ts` ; formulaires dessous), `AccountActivity.tsx` et
  `account-activity-view.ts` (jours, codes fermés) ; créateur : `AccountCreatorBlocks` tel quel. Colonne : Compte,
  Synchronisation (`ReplayPanel` sous la ligne), Interlocuteur (C62), Gestes rares (`AccountRareGestures.tsx` : les
  formulaires de `AccountScreen.tsx:168-576` déplacés tels quels). Titre, méta, fil, suspendu ou supprimé :
  `account-record-view.ts` (pur).
- **02.** Replis C26 : `AccountRareGestures`, retrait et lancement des badges, brouillon ; règles dans
  `account-record-forms.ts` ; compte supprimé : lecture seule.
- **03.** Réseaux et audience, Portfolio ; identité en C62 (RUCS-5) ; `B/use-creator-visuals.ts` : un
  `GET /v1/bo/creators/:id/visuals/:visualId?context=account_record` par geste et par visuel, jamais en double (en vol
  ou chargé), 8 URL `blob:` au plus, révoquées au démontage.

## 3. Aperçus (E06-Q05, E17-Q03)
- **Comme E05b.2** (`(app)/files/profils-marque/[id]/page.tsx:11-27`) : avec le paramètre, la page monte
  l'aperçu seul ; ni fiche, ni journal, aucun appel hors `me` et `overview` du Shell.
- **Adresses.** `/inscrits/{id}?apercu=page-publique` (`brand.publicView`, 01), `?apercu=profil-anonyme`
  (`creator.anonymousView`, 03), `/inscrits/campagnes/{id}?apercu=vue-createur` (`creatorView`, 04) ; lien
  `target="_blank" rel="noopener"`, posé avec son aperçu, seulement si la vue est servie.
- **Canal.** `src/lib/brand-preview-channel.ts` → `src/lib/preview-channel.ts` (01), seul lecteur de `BroadcastChannel`
  (`T/guards.test.ts:591`) ; un nom par sorte, celui de E05b.2 gardé ; réponse vérifiée en entier (clés exactes,
  schéma zod de la vue servie). Images : `Blob` `image/*`
  déjà tenus par l'onglet de l'objet (logo actif ; vignettes et photos ouvertes au geste), sinon emplacement neutre ;
  sans réponse en 2 s : état de E05b.2 (`B/use-brand-preview.ts:16`).
- **Rendu.** Marque : corps de `BrandSubmittedPage` partagé, sans domaine. Profil anonyme, vue créateur : vues pures
  dans l'ordre de `apps/web/src/components/creator-profile/creator-preview-view.ts` et `campaign/campaign-read-view.ts`,
  sans import d'`apps/web` ; jumeau manquant copié (G8, `SHARED_CATALOGUE`).

## 4. E13 (05) et E17 (04)
- **Recherche.** `POST /v1/bo/creator-search` une par état, pré-remplissage une fois (`IdentifiedSearchScreen.tsx:81-154`) ;
  `GET /v1/bo/agents` à la première ouverture du dialogue, gardée ; `POST /v1/bo/campaigns/linkable/search` à
  l'ouverture de « Liée à » et par recherche envoyée, jamais à la frappe ; le choix mène à `?campagne={id}`.
- **Cartes.** `cardViewOf(row)` remplace le tableau de `rowViewOf` (`identified-search-view.ts:751-811`) ;
  `IdentifiedResults` grille C31, `IdentifiedFacets` barre C30 et dialogue C28.
- **Couverture au geste.** `B/use-identified-covers.ts` : un `GET …/visuals/:id?context=identified_search` par geste,
  jamais en double ; URL des 20 cartes de la page au plus, révoquées au changement d'état. RUDS-6 : un relais par geste
  (repli de EC-RUD-S-1), mesuré à F1, soldé là. R4 (`StateCell`) : soldée par RUJ.
- **Créateurs compatibles.** `isCompatibleOffered` (`:52-56`) : `pending_review`, `published`, `paused` (E17-Q05),
  sous-ensemble testé de `CREATOR_SEARCH_ORIGIN_CAMPAIGN_STATUSES` ; « Liée à » montre ce que sert l'API (00).
- **E17.** `GET /v1/bo/campaigns/:id` une par ouverture, relue après un acte (`CampaignRecordScreen.tsx:68-89`, `:139`) ;
  `GET /v1/bo/accounts/{brand.accountId}/brand-logo` à l'ouverture ; photos au geste.

## 5. Administration (07 à 10)
- **E21-Q12.** Rail inchangé (RUJ-A §1) : `totals` servis, échecs par `pairCountOf`, rien pour l'agent.
- **Double validation (07).** Gardés : les composants de `DualControlScreens.tsx:72-621` (liste, action,
  `useCountdown`, `useTeamNames`, `ActionTarget`), routes `/double-validation[/id]`.
  Appels identiques (RUK-T3), aucun `refresh()`. Neuf `dual-control-view.ts` : « Vous », « Refuser » ou « Abandonner »
  par `next.kind` (`await_peer`, `confirm_degraded` : demandeur, `D/dual-control.ts:533-559`) ; `me` sans
  identifiant (`C/backoffice-auth.ts:266-283`).
- **Identité.** `ActionFeedback`, `useAction` constants : R (mot de passe et code, B-5) paraît sur 403 et l'appel
  repart tel quel ; aucun `reauthenticate` anticipé, quelle que soit sa place (B, S).
- **E21-Q19 (09).** `GET /v1/bo/dual-control` une fois à l'ouverture d'Apollo et des réglages de recherche, filtré
  par `pendingRequestsOf` (`dual-control-view.ts`) ; demandes inchangées (`ApolloSettingsScreen.tsx:139-160`).
- **E21-Q21 (10).** Quatre lignes `OPS_PROBE_TARGETS` (`C/backoffice-ops.ts:16-21`), `health.targets`, colonne Durée.
- **08.** Lien affiché une fois, en mémoire seule ; « Réinviter » sans appel.

## 6. `TRANSITIONAL_COPIES` (01, `T/catalogue-data.ts:134`) et retraits
K1 `import { … SECTION_CLASSES … } from "./bo-classes"` ; K2 `… TITLE_CLASSES … from "./auth-classes"` ; K3
`… TABLE_CLASSES … from "./bo-classes"` ; K4 `\buseSyncFailures\b`.

| Commit | Retire |
|---|---|
| 01 | K1, K2 `AccountScreen` ; K1 `AccountBrandBlocks` ; K3 `AccountBadgesBlock`, `AccountOpeningBlock` |
| 02 | K1 `AccountRareGestures` (listé à 01), `AccountBadgesBlock`, `AccountOpeningBlock`, `AccountCampaignsBlock` |
| 03 | K1, K3 `AccountCreatorBlocks` |
| 04 | K1, K2 `CampaignRecordScreen` ; K1 `CampaignRecordBlocks`, `…Actions`, `…Panels` |
| 05 | K2 `IdentifiedSearchScreen` |
| 06 | K1 `ReplayPanel` ; K4 et `accounts-failures.tsx` |
| 07 | K1, K2, K3 `DualControlScreens` |
| 08 | K1, K2, K3 `InternalAccountsScreen`, `MemberInvitationsScreen` |
| 09 | K1, K2, K3 `RegistrySourcesScreen`, `SearchSettingsScreen` ; K1, K3 `RegistrySource{Adder,Editor}` ; K1, K2 `ApolloSettingsScreen` |
| 10 | K1 `HealthParts` ; K2 `HealthScreen` ; K3 `Health{Errors,Processes,Status,Traffic}` |

Restent hors RUK : K1 `CampaignReviewBlocks`, `ReviewBanners`, `CampaignPhotosBlock` (partagés) ;
K2 `ClaimedEntryFrame` ; K3 `PortfolioReviewBlocks`, `VerificationDossierBlocks`, `VerificationRecordBlock`.
