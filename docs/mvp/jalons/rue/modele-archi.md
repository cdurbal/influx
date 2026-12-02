# RUE-A — Arbitrage `architecte` : architecture
> 2026-12-02 · fiche `../rue-fiche.md` · `modele-po.md` lu, aucune contradiction · consommateurs : B, S, X1, 02 à 09.

**Bornes.** Ni route, ni contrat, ni migration, ni token ; `apps/backoffice/src` et jumeaux livrés intacts (invariant 2).

## 1. Lien interne (RUBT-7) et porte (E11-Q14)
- **Écarté** : `LinkComponent` et `Link` de next-intl changent le texte de jumeaux livrés (`Button`, `ActionLink`,
  `RowList`, `PageHeader`, `SegmentedControl`, `PhotoCard` ; G8, G8b), donc le BO.
- **Décision : un délégué.** Les modules de `U` gardent leur `<a href>`. `W/member/client-links.ts` (pur) :
  `clientNavigationOf(click: LinkClick, anchor: LinkAnchor | null, current: URL, locales: readonly string[]): string | null`,
  `LinkClick = { button, metaKey, ctrlKey, shiftKey, altKey, defaultPrevented }`, `LinkAnchor = { href, target, download }`
  (`href` absolu de l'élément). Rend `pathname + search + hash` ; `null` (natif) si bouton ≠ 0, touche de modification,
  `defaultPrevented` (`Link` de next-intl, `Button` indisponible), `target` hors `""`/`_self`, `download`, autre origine
  ou schéma, même chemin et requête avec ancre, chemin sans préfixe `/<langue>/` de `locales`.
- `W/member/ClientLinks.tsx` (`"use client"`, rend `null`), monté une fois par `app/[locale]/(member)/layout.tsx` (parcours,
  espaces, planche) : écouteur `click` sur `window` en bouillonnement (après React), `closest("a[href]")`, puis
  `preventDefault()` et `router.push` de `next/navigation` (la cible porte son préfixe ; next-intl en ajouterait un).
  Défilement et focus du `h1` inchangés ; aucun préchargement.
- **Adresses** : `U` reçoit `memberPagePath(page, locale, segment?)` ; `Link` et `useRouter` de `@/i18n/navigation`
  gardent `memberPageHref`. `?step=` (C41) : même page, état client gardé (RUF, RUG).
- **Gardes (X1).** G1 : table de `clientNavigationOf`, un cas par motif de `null` et la poussée avec requête gardée.
  G2 (`guards.test.ts`) : aucun module de `U` n'importe `next/link`, `next/navigation`, `next-intl`, `@/i18n/navigation`
  (N : un import ajouté). G3 : hors production, un chemin interne non préfixé cliqué écrit `console.error("[influx:link] …")`,
  que le `page` de `journey.ts` compte en constat A-7 (+0 s ; N : unitaire).
- **X1 touche** : crée `client-links.ts`, `ClientLinks.tsx`, `tests/client-links.test.ts` ; modifie `(member)/layout.tsx`,
  `W/member/AccountStateLines.tsx` (la copie rend `ActionLink variant="go" dense`, qui quitte `UNCALLED_MODULES`),
  `AccountStateBlock`, `CreatorAccountStateBlock` (`memberPagePath`), `guards.test.ts`, `journey.ts`, `state-board.spec.ts`
  (index → famille, dans un cas existant : adresse changée, marqueur `window` et `lang` gardés ; +0 s). Ni `U` ni
  écran : aucun écran ne passe d'`href` à `U`, les autres `<a>` nus sont des ancres ou `_blank`. RUBS-2 (jumeau BO) : « plus tard ». `error.tsx`,
  `global-error.tsx` : hors groupe, rechargement accepté.
- **E11-Q14 : bouton aux deux moments.** Choisir une porte change d'étape, pas de page (`chooseDoor` : `replaceState`,
  brouillon, acquisition et code d'invitation lus puis retirés de l'adresse, E11a §1) ; un lien remonterait `AuthFlow` et
  perdrait l'invitation. Carte : variante de `Card` (non partagé) ou `card-classes.ts`, au choix de 02, sans `<a>` ;
  description par `aria-describedby`. « Déjà inscrit ? », « Pas encore de compte ? » : liens.

## 2. Enregistrement au fil (E20-Q3)
- `PATCH /v1/me` inchangé : un `lead.updated` par appel qui change ; borner la rafale, c'est borner les appels.
- Champs : pays, langue, statut (créateur) ; `companyName` sort de `DetailsDraft` et de `changedFieldsOf` (E20-Q1).
- Déclencheur : un minuteur de formulaire, relancé à chaque changement, au délai du dernier champ changé : langue (C22) et
  statut (C21) 600 ms (`SAVE_DELAY_MS` des profils) ; pays (`select` natif, que chaque flèche change) 1 500 ms,
  ou sa sortie de champ. Envoi anticipé à `visibilitychange` caché et au démontage.
- Regroupement : un appel porte tout ce qui diffère du dernier `me` servi ; un seul en vol ; à la réponse, `me` adopté,
  puis nouveau calcul ; retour à la valeur servie : aucun appel.
- Échec : 400 `unavailable` sur le pays → pays servi rétabli, `countryUnavailable` en C19, le reste au terme suivant ;
  autre refus, panne, hors ligne → saisie gardée, C25 `failed` + « Réessayer » (un appel), aucune tentative automatique.
- Où : pur dans `account-view.ts` ; minuteur et file dans `account/use-details-save.ts`.
- Preuve (07, `PATCH` comptés) : 5 pays en 1 s → 1 ; langue puis statut en 600 ms → 1, deux champs ; aller-retour → 0 ;
  panne → 0 en 5 s, « Réessayer » → 1 ; jamais `companyName`.

## 3. Données jointes et appels par écran
- **E01.1** : coquille `GET /v1/me`, `/v1/me/brand-profile` (résumé du contexte, jamais relu par l'accueil) ; hors
  `suspended` `GET /v1/me/campaigns` ; publié `GET /v1/me/shortlists`, `/v1/me/brand-verification` ; geste `POST
  /v1/me/campaigns` (D86, bouton occupé). Première visite 3 appels, vue active 5. Titre d'une sélection : la liste des
  campagnes déjà lue (non paginée) par `campaignId` ; `title` nul : `list.untitled` ; absent : sans « rattachée à ».
- **E01.2** : coquille 2 ; hors `suspended` `GET /v1/open-campaigns?sort=recent&page=1`, 3 premières cartes sans
  `applicationsClosed` dans l'ordre servi, jamais la page 2 ; un `…/:id/brand-logo` par carte montrée à `hasLogo`, en
  parallèle, 3 au plus ; échec ou `null` : `LogoPlate` sans logo, ni erreur ni reprise ; publié `GET /v1/me/verification`,
  `/v1/me/creator-profile/networks`. Première visite ≤ 6, vue active ≤ 8, `suspended` 2.
- **Date des chiffres (EC-RUE-A-2)** : `/v1/me/creator-profile` ne sert pas les lignes (E01b §8 à lire ainsi) ;
  `figuresMeasuredAt` et `isPrimary` viennent de `…/networks`. `creatorSummaryOf` n'est pas étendu (relu à chaque page).
  Jointure par `networkCode` avec `/v1/me/verification`, péremption par `areFiguresStale`, dans `creator-home-view.ts`
  (pur). Tout est servi.
- **E11, E20** : inchangés, plus le §2 et `POST /v1/auth/logout` (E11.7, `member-auth.ts`).

## 4. Retraits
Règle : un module, une clé ou une constante d'`auth-classes.ts` part avec son dernier appelant ; chaque commit retire de
`UNCALLED_MODULES` ce qu'il câble et de `TRANSITIONAL_COPIES` les entrées de ses fichiers migrés.

| Élément | Commit | Remplacement ; specs |
|---|---|---|
| `signup.success` | 04 | `router.replace` vers l'accueil du rôle ; focus du `h1` par `W/member/arrival.ts` (indicateur en mémoire, à usage unique), lu par `MemberShell` ; idem E11.7 ; `signUpAsCreator` finit sur ce `h1` |
| `auth.goToSpace` | 04 | Clé supprimée si `textes.md` en donne une à E11.7 ; `signup-nominal.spec.ts:51,111`, `account.spec.ts:206` |
| `account.homeLink` | 05, 06 | Le commit de l'accueil ouvert adapte `charter-rendering.spec.ts:220`, `member-shell.spec.ts:796` (poids 600 d'un lien resté), `account.spec.ts:207` ; clé en 06 |
| `MemberHome` | 06 | Les pages importent `BrandHome` ou `CreatorHome` ; 05 garde l'aiguillage |
| `AccountStateBlock` | aucun | Évolue : X1, 05 (E01-Q4) ; la carte d'état au téléphone part en 05 |
| `ScoreGauge` (`meter`) | 06 | Barre décorative de C43, valeur écrite ; module gardé pour RUF |
| `ErrorNotice` sous un champ | 04 | `SignupDetailsStep` (seul fichier RUE de la règle) → C19 |
| `TermsDialog` sur C27 | 04 | Module gardé, rend `Dialog` (`Échap`, voile : sans toucher cases ni saisie) |

## 5. Modules → commits
| Commit | Crée | Modifie | Supprime |
|---|---|---|---|
| X1 | §1 | §1 | — |
| 02 | `U/AuthLayout.tsx` + classes (C50) | `AuthScreen` (appelant de C50 : langue, `useOnline`, `AnnouncerProvider` du parcours), `DoorStep`, `EmailStep`, `AuthFlow` l. 60-220, `icons.ts` (`sparkles`) | — |
| 03 | — | `CodeStep`, `CodeNotReceived` (C49, C51), `journey.ts` si sa structure change | — |
| 04 | `arrival.ts` | `SignupDetailsStep`, `TermsDialog`, `AuthFlow`, `MemberShell`, `journey.ts` | écran `signedUp` |
| 05 | `U/ActivationChecklist.tsx` (C43), `brand-home-view.ts` | `BrandHome`, `AccountStateBlock`, `icons.ts` (`circle`, `hourglass`, `search`) | cartes de `BrandHome` |
| 06 | `CreatorHome.tsx`, `creator-home-view.ts` | pages d'accueil | `MemberHome`, `CreatorHomeCard` |
| 07 | `U/CheckLists.tsx` (C65, EC-RUE-A-1), `use-details-save.ts` | écrans E20.1, .2, .4, .5, `account-view.ts`, `icons.ts` (`monitor`, `smartphone`) | — |
| 08 | — | `EmailChange`, `FreshCode` | — |
| 09 | — | `DataScreen`, `TermsGate`, `error.tsx`, `global-error.tsx`, `icons.ts` (`list-checks`) | orphelins |

EC-RUE-A-1 : C65 naît en 07 (E20.4-S08, premier appelant ; `R08` §1, 3 ; invariant 8), la fiche le place en 09 (E20.7).

## 6. RUBS-4, RUBS-5
- RUBS-4 : aucun C24 en RUE. Au premier champ : RUF (E03.1, E10.3), puis RUG (E07.1, E07.4, E18.1), BO (E05.3, E17.1) :
  filtre de sortie ou RLS et test serveur dans le commit qui le câble.
- RUBS-5 : aucun `href` ni `src` servi en RUE (logos en base64, `data:` fait par le front ; chemins faits par le front).
  Au premier écran qui en rend : RUF-04 (`profileUrl`), RUF-08 (`website`), RUJ. Avant de durcir un schéma de réponse,
  données stockées vérifiées (`expert-database`), sinon lecture en 500 ; route : `test:db`, I-4. X1 : rien.

## 7. RUAT-3
- Local seul confirmé (grille `integrateur`) : CI 0 couple, +0 s, `ci.yml` intact.
- Mesure (clôture RUB) : 6 couples `app` en 1,1 min, ≈ 11 s le couple ; un couple en CI = 55 % des +20 s du jalon, dans un
  éclat plafonné à 5 min, sans projet `visual` en CI. RUE : 24 états ≈ 4,4 min en local.
- Par commit : 02 4 couples (≈ 45 s), 03 4, 04 3, 05 2, 06 2, 07 4, 08 3, 09 2 ; C rejoue tout. 05 : la zone « contenu »
  entre dans N3 (exclue avant RUE).
- Rouvert à RUL-02 (piste : job à part, à la main).
