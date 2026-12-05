# RUI-A — Arbitrage `architecte` : architecture
> 2026-12-04 · fiche `../rui-fiche.md` · `modele-po.md` lu, aucune contradiction · consommateurs : B, S, 00, 02 à 06.

**Bornes.** Ni route d'API, ni champ de contrat, ni migration, ni token : aucune ligne `fondateur`. Seule exception à
l'invariant 2 : le cas `test:db` du §6. `W` = `apps/web/src/components`, `V` = `W/verification`, `U` = `W/member/ui`.

## 1. Routes web
- **E14.1** (02) : `accountVerifications` = `compte/verifications` · `account/verifications` (`lib/member-paths.ts:35`).
  Hors `ACCOUNT_PAGES` (communes, `:143`) : `accountPagesOf(role?)` (`:232`) rend au créateur `[profil, vérifications,
  ...ACCOUNT_PAGES]`, sans rôle ou à la marque l'actuel ; `AccountSubPage` l'inclut ; `AccountHub.tsx:53` passe
  `me.role`. `activePlaceOf` (`member-nav.ts:114`) lit les pages de tout rôle. Garde :
  `notFound()` hors créateur dans l'écran (`OwnershipScreen.tsx:75-79`) ; ni `PAGE_SPACES`, ni `TERMS_EXEMPT_PAGES`.
  Titre : `PAGE_TITLES` (`AuthPage.tsx:20`), clé de 01.
- **Parents.** `activePlaceOf` ne remonte qu'un niveau (`member-nav.ts:109`). `PARENT_PAGES` (`:166`) : propriété →
  `accountVerifications` en 02, audience en 03, contestation en 04, chacun avec son retour (jamais un écran à moitié
  ancien) ; aperçu et « Marque vérifiée » restent sous le profil. `member-nav.test.ts:417-420, 475-490` : remplacés, listés.
- **E05b.1** (05) : `creatorBrandPage` = `campagnes/[id]/marque` · `campaigns/[id]/brand` (`[id]` reconnu au milieu,
  `:301-316` ; lien de langue, `:344`). `PAGE_SPACES` : `creator` (marque renvoyée à son accueil, `MemberShell.tsx:144`)
  et `notFound()` hors créateur dans l'écran (`CampaignPreviewScreen.tsx:49-51`). Parent : `CAMPAIGNS_PAGE` directement
  (`advertiserCampaign` n'est pas une entrée). Pages `(space)/campagnes/[id]/marque/page.tsx`, `campaigns/[id]/brand/
  page.tsx` : `memberPageLocale(locale, "creatorBrandPage", slug, id)` (id malformé : 404, `AuthPage.tsx:64`), puis
  l'écran client ; aucun appel d'API côté serveur. Rendu dynamique hérité (`app/[locale]/layout.tsx:16`).
- **Réponse unique** : fiche ou `brand-campaigns` refusée (`not_found`, `validation_failed`) = phase `gone`, toute la
  page en `record.gone.*` (`CampaignRecordScreen.tsx:116-128`).

## 2. Lectures composées
- **Hub** (`V/use-verification-hub.ts`) : `useCreatorVerification` inchangé (`GET /v1/me/verification` et `…/disputes`,
  `use-creator-verification.ts:47-74`) plus `readCreatorNetworks` (`creator-profile-api.ts:49`), au montage, une fois.
  Prêt : lignes et réseaux lus. Échec de l'un à la première lecture : `unavailable`, « Réessayer » relit tout ; ensuite
  l'écran reste. `disputes` en échec : `null`, ni « Contester » ni décision au bandeau. `unauthenticated` : `signedOut`.
- **Gestes du hub** : `openVerificationRequest` (`verification-api.ts:37`) par `useGestureRunner`, dont `run` rend
  `Promise<boolean>` (vrai si `ok` ; appels `void run` inchangés) ; vrai : `router.push` du parcours ; refus : `failureOf`
  sous le bouton de sa ligne (geste nommé `réseau/niveau`). Reprendre, voir, code expiré, contester : liens (E14-Q2).
- **Page de marque** (`W/campaign/use-brand-page.ts`) : compose `useOpenCampaignRecord`, non modifié (fiche une fois,
  logo une fois si `hasLogo`, hors seau, `use-open-campaign-record.ts:81-102`), puis `readOpenCampaignBrandCampaigns`
  (à ajouter à `open-campaigns-api.ts`, schéma `C/open-campaigns.ts:194`) **une fois**, fiche prête : fiche refusée,
  aucune lecture `brand_page`. Garde `useRef` par `id` (double effet du mode strict en `next dev`) ; aucun écouteur
  `focus` ni `visibilitychange`, aucun cache. `gone` si l'une est refusée ; `failed` (429 et `Retry-After`, `forbidden`,
  autre : `feedFailureOf`) ; prête quand les deux ont répondu ; « Réessayer » (nouvel affichage) relit les deux. Fiche et
  page puisent au seau du compte (`0337` l. 126-134) : 2 unités par affichage ; la e2e compte un seul `brand-campaigns`.

## 3. Vues pures hors composant
- `verification-view.ts` (917 l.) **non découpé** : sections cohérentes, un fichier de tests ; découper déplacerait des
  imports sans règle neuve. Il suit les règles amendées : propriété 3 → 2 étapes (`:331-377`, 02), numéro d'audience
  retiré (`:537-551`, 03) ; cas de `tests/verification-view.test.ts:500-502, 721-766` remplacés, listés.
- **Hub** : `V/verification-hub-view.ts` (pur) : `hubOf(réseaux, lignes, disputes | null)` → sections par réseau (hôte
  `hostLineIdsOf` `:438`, pseudo, `missingIdentifierOf` `:456`), lignes par niveau (`levelRowOf`, `ownershipActionOf`
  `:407`, `audienceActionOf` `:561`, `contestablesOfRow` `dispute-view.ts:49`), action typée `open | link | identify`,
  bandeau des actions dues (E14.1-CA02 de P). Tests `tests/verification-hub-view.test.ts` (E14.1-T02, annexe l. 9).
- **Page de marque** : `W/campaign/brand-page-view.ts` (pur ; `tests/brand-page-view.test.ts`, E05b.1-T02, T04) : fiche,
  `brand-campaigns` et `PreviewLabels` → en-tête, encadré (3 cases), faits de `comparedFacts.brand` (libellés seuls),
  campagnes dans l'ordre servi, `count` et `more`, « Ce qu'elle recherche », « Façon de travailler ». `optionText`,
  `optionList` (`campaign-preview-view.ts:162-177`) exportés, jamais copiés. Ligne S17 sans réseau, format ni pays
  (EC-RUI-P-1) ; aucune lecture par campagne.

## 4. C52, C64, retraits
- **C52** `U/CodeBox.tsx` + `code-box-classes.ts` (02) : props `R02c` et libellé d'échec de copie ; ni `next-intl` ni
  domaine (garde G2 de RUE). L'écran garde libellé et validité (`data-code-validity`) et passe `data-ownership-code` à la
  racine (`pass-through.ts`) ; la valeur porte `data-code-box-value`. Le `toHaveText` exact vise `[data-ownership-code]
  [data-code-box-value]` : `verification-creator.spec.ts:165, 355`, `verification-lifecycle.spec.ts:249` (02),
  `verification-brand.spec.ts:96, 226` (06) ; sélecteurs remplacés, listés.
- **C64** `U/FileUploadList.tsx` + classes (03) : `name` = libellé donné par l'écran (F0 Q4, S), jamais `File.name` ;
  `data-pieces` à la racine, `data-piece` et `data-attempt` sur leur ligne (`AudienceScreen.tsx:533-662`), par EC-RUI-A-1.
- **Retraits** (un module part avec son dernier appelant) :

| Module | Appelants | Sort |
|---|---|---|
| `V/CodeBox.tsx` | Ownership, BrandVerification | supprimé en 06 |
| `JourneyParts.tsx` | 4 écrans | gardé (`FailureNotice`, `useNetworkName`) ; `BackToProfile` part au plus tard en 06 |
| `RequestState`, `BadgeLine`, `DisputeNotice` | écrans et `VerificationLineState` | gardés (RUF) ; les écrans refondus peuvent s'en passer |
| `BrandRequestState`, `BrandBadgeLine` | écran et `BrandVerificationBlock` | gardés (RUF) |

- `tests/catalogue-data.ts` : chaque commit retire de `TRANSITIONAL_COPIES` (l. 107-143) l'entrée d'un fichier sans
  `role="status"` ni `aria-live` (02 Ownership, 03 Audience, 04 Appeal, 06 BrandVerification et `V/CodeBox`) et de
  `UNCALLED_MODULES` (l. 75-97) ce qu'il câble (attendus : 04 `PropertyList` ; 05 `BrandHero`, `KeyFigures`,
  `ReasonList`, `StickyAside`, `ReadingLayout`). Fichier neuf : `Announcer`, jamais `role="status"`.

## 5. F0 Q5 : le lien
`CampaignReadBody` (`:27-41`) gagne `brandPageHref: string | null`, **obligatoire** : `CampaignRecordScreen.tsx:151`
passe `memberPageHref("creatorBrandPage", locale, id)`, `CampaignPreviewScreen.tsx:132` `null`. Après les lignes de la
marque (`:109`), marque servie : `Link` texte (`TEXT_LINK_CLASSES`), `data-brand-page-link`, clé de 01 ; ni contact
(`:7` reste vrai). Naît avec sa route en 05 (`R08` l. 33-34).

## 6. RUDT-6, page de marque : accordé en 05
La porte trie par `applications_close_on, campaign_id` (`0337` l. 168). Un cas dans `apps/api/db-tests/
rud-brand-page-door.test.ts` (bloc RUD-T07.3, l. 379 ; `closeIn`, l. 190) : deux campagnes de même échéance, par
identifiant croissant, identiques sur deux lectures ; plancher `db-tests/case-floors.ts:73` 8 → 9 ; `test:db --
rud-brand-page-door rud-brand-page-route`. Aucun code d'`apps/api` ; `sync-failures` et liste jointe restent au reliquat.

## 7. `ErrorNotice` sous un champ (`21` l. 260) : soldé pour RUI
- Champs du jalon déjà en C19 par C18 : `AppealScreen.tsx:313, 329`, `BrandVerificationScreen.tsx:542-562`.
- Les trois `announce={false}` restants (`RequestState.tsx:72`, `DisputeNotice.tsx:121`, `BrandRequestState.tsx:37` ;
  `catalogue-data.ts:154-164`) disent un refus ou un retrait dans un bloc d'état, pas sous un champ, et vivent par
  `VerificationLineState` et `BrandVerificationBlock` : RUF. Écrans refondus : refus et retrait selon B, jamais ce motif.
- Erreur d'une action : `ErrorNotice` reste (`02b` §4) : `FailureNotice` (`JourneyParts.tsx:14`), `appeal.failure.*`
  (`AppealScreen.tsx:197, 290`). Échec d'une pièce (`AudienceScreen.tsx:672`) : ligne `failed` de C64 et son `detail`.

## 8. Modules par commit
| Commit | Crée | Modifie | Supprime |
|---|---|---|---|
| 02 | pages E14.1, `VerificationHubScreen`, `use-verification-hub`, `verification-hub-view`, C52 | `member-paths`, `member-nav`, `AccountHub`, `AuthPage`, `use-gesture-runner`, `OwnershipScreen`, `verification-view` | — |
| 03 | C64 | `AudienceScreen`, `use-audience-journey`, `verification-view`, `member-paths` | — |
| 04 | — | `AppealScreen`, `member-paths` | — |
| 05 | pages E05b.1, `BrandPageScreen`, `use-brand-page`, `brand-page-view` | `member-paths`, `AuthPage`, `open-campaigns-api`, `campaign-preview-view`, `CampaignReadBody`, `CampaignRecordScreen`, `CampaignPreviewScreen`, cas et plancher du §6 | — |
| 06 | — | `BrandVerificationScreen`, `JourneyParts` | `V/CodeBox` |

EC-RUI-A-1 : chaque élément de `files` de C64 prend `id`, `data-*`, `aria-*` (contrat de `pass-through.ts`, hors
`R02c`) : seul moyen de garder les attributs de E14 §7 sur leur ligne (invariant 13).
