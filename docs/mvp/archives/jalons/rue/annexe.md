# Jalon RUE — annexe

## Tests
Identifiants des fiches (`E11.1-T01`… `E20.7-T01`, §7 de chaque fiche) ; ce tableau en donne le niveau et le
commit. `RUE-Tn` : cas propres au jalon.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| E11.1-T01 à E11.3-T02 | e2e, visuel, axe | 02 | Porte, e-mail, connexion ; erreur effacée à la frappe (U25) ; langue sans perte (D66) |
| E11.4-T01 à T05 | e2e, unitaire | 03 | Phrase, champ unique, collage, compte à rebours (RG50), canal de secours (RG65) |
| E11.5-T01 à E11.7-T02 | e2e, unitaire | 04 | Manques et focus (C20), CGU et consentement non pré-cochés (RG23, RG24), RG67, session fermée (E11-Q22) |
| E01.1-T01 à T05 | e2e, unitaire | 05 | Tâches, compteur, verrous (`member-home-view`), brouillon avant publication (D86), chargement, erreur |
| E01.2-T01 à T05 | e2e, unitaire | 06 | Accueil créateur, manques par rubrique, liens, sans « € » |
| E20.1-T01 à E20.5-T02 | e2e, unitaire | 07 | Menu, une seule `nav`, enregistrement au fil (selon A), RG34, RG95, RG143, RG144 |
| E20.3-T01 à T03 | e2e, unitaire | 08 | Adresse avant code frais, RG57, RG58, U33 |
| E20.6-T01 à E20.7-T01 | e2e, unitaire | 09 | Export, téléchargement, suppression dans le repli (D72, E20-Q16) |
| RUE-T1 | unitaire | 02 à 09 | Clés réglementaires (invariant 4) : valeurs FR et EN égales à celles d'avant le jalon (instantané lu par test) |
| RUE-T2 | e2e | 04 | Envoi marque : corps de requête strictement égal à `advertiserSignupBodySchema` (E11-Q15) |
| RUE-T3 | visuel | 02 à 09 | Couples N1 à N3 de chaque état de maquette, `E2E_VISUAL=app`, 4 largeurs de `R05` §2 |
| RUE-T4 | e2e | 09 | Écrans sans maquette : 404, erreur, compte interne, suspendu, déconnecté, supprimé, CGU bloquantes |
| RUE-AX | axe | 02 à 09 | 0 règle à 375 et 1 440 sur chaque écran, en FR et en EN |

Planchers : `e2e/case-floors.ts`, `e2e/visual/app-case-floors.ts`, `artifact-floors.ts` relevés au commit.
Budget e2e (CI) : 02 +3 s, 03 +3 s, 04 +4 s, 05 +2 s, 06 +2 s, 07 +3 s, 08 +1 s, 09 +2 s = **+20 s** ; un
dépassement est un arrêt (le fondateur accorde ou on regroupe les cas). Visuel : local seul (+0 s CI) sauf A.

## Critère de fin
Preuves de la clôture (2026-12-03, sur `3a61fcb3`, arbre propre hors documentation) ; tableaux dans `run.md` § Mesures de clôture.
- [x] Les 16 écrans refondus en entier, FR et EN : table écran → commit → spec dans `run.md` (§ Écrans, commits, specs) ; les 16 écrans de l'entrée, des accueils et du compte livrés par X1, 02 à 09, FR et EN dans le même commit.
- [x] Inscription marque et créateur jusqu'à l'accueil, FR et EN, validée sur `staging` par le fondateur (F1) : « je valide la recette » (2026-12-03), `run.md` ligne F1. Réserves acceptées : 7 couples N1 à N3 sans état dessiné (RUET-7) ; « account manager » EN non décidé, rien changé (3 clés gelées de `auth.json`).
- [x] Chaque `CA` des six fiches couvert par un test nommé : 113 sur 117 trouvés par `playwright test --list` et `vitest list` (fix-3, `dbabd65d`) ; les 4 sans test (E01.1-CA11, E11.2-CA03, E11.2-CA05, E20.3-CA08) et les 6 preuves partielles sont au reliquat (RUET-15, RUET-16), accord du fondateur 2026-12-03 (« chix 1 pour fix 3 »). **Réserve écrite.**
- [x] N1 à N3 : 0 écart non accordé ; 168 identifiants accordés à F1 et écrits en `R06b` §7 (fix-3, `dbabd65d`) ; `E2E_VISUAL=app pnpm --filter @influx/web exec playwright test --reporter=line` : 23 passed (3,2 min), 21 cas d'état de RUE (N1 à N3 à 375, 768, 1 280 et 1 440) et les deux témoins (différence voulue, requête hors du front).
- [x] axe 0 (RUE-AX, 375 et 1 440, FR et EN, fix-2 `ac6c952e`) ; `pnpm check` vert (en trois temps, voir `run.md`) ; `pnpm test:e2e` vert : 343 passed (9,0 min en local) ; budget mesuré par spec en CI (fix-4, `3a61fcb3`) : +13 parcours, somme des éclats +8 s puis −2 s contre RUD, aucun arrêt, bruit de CI supérieur au budget. **Le +20 s ne se prouve pas à la seconde** (réserve écrite, `run.md`).
- [x] Invariants 2 à 4 : `git diff 78d36cc6..HEAD --stat` de `apps/api`, `supabase`, `packages/contracts`, `packages/domain`, `apps/backoffice/src`, `packages/ui`, `*vitrine*` : vide ; RUE-T1 (`tests/frozen-keys.test.ts`) vert dans `pnpm check` (apps/web 1 226 tests).
- [x] Reliquat RUBT-7 (soldé par X1, `ddf20eb4`), RUBS-4 et RUBS-5 (reportés à RUF par écrit, A, `modele-archi.md` §6), L2AT-2 et L2AT-3 (soldés par 09, `57ef5eba`) ; anciens composants sans appelant supprimés : `components/auth/MemberHome.tsx` et `components/creator-profile/CreatorHomeCard.tsx` (`209bda3b`), liste dans `run.md`.
- [x] Revue groupée soldée (R : 0 bloquant ; six `jalon` du testeur et un de la sécurité devenus fix-1 à fix-4, tous faits) ; I-4 attesté au commit de clôture (§ Attestation), `check-security-review.ts` sur `53fd6a37..HEAD` : aucun commit sans marqueur une fois l'attestation posée.

## Écarts, décisions ouvertes, risques
- Ouvertes avant le code : **aucune** (soldées le 2026-12-02 par F0 et RUE-P, A, B, S ; `RUE-00`, D94). Restent hors code :
  relecture des textes anglais (RU-14) à F1 ; avis RGPD et juriste avant `production` (RU-30, RU-02, D34, D63) ; accord du
  fondateur à F1 sur les écarts E01-Q20 et E11-Q15 (`06b` §7).
- Déjà tranchées : RU-17 (`h1` 20 px du compte, D88) ; RU-27 (états non dessinés, D88) ; RU-30 principe (D87) ;
  RU-38 et RU-29 écarts accordés (D87).
- Risques : premier câblage des composants RUB (liens, RUBT-7) ; enregistrement au fil et rafale `lead.updated`
  (E20-Q3) ; nombreuses specs e2e réécrites (`member-shell`, `brand-profile`, `account`) : perte d'assertion ;
  budget e2e serré ; recette d'inscription sur `staging` = envois réels (D70).
- Micro-écarts `EC-RUE-*` : inscrits ici en fin de commit, au choix le plus sûr.

## Revue
Plage `53fd6a37..e8529dcb` (ouverture `78d36cc6` à F1), 2026-12-03 ; `testeur` et `expert-cybersecurite`.
Décompte : testeur 0 bloquant, 6 jalon (RUET-1 à 6), 4 avant production (RUET-7 à 10), 4 plus tard (RUET-11 à 14) ;
sécurité 0 bloquant, 1 jalon (RUES-1), 1 avant production (RUES-2), 2 plus tard (RUES-3, RUES-4). Chaque « jalon »
devient une ligne `fix-n` de `run.md`, à valider par le fondateur.

### À corriger dans le jalon
- **RUES-1 · jalon · `fix-1`.** `apps/web/src/components/member/client-links.ts:95` (`decisionOf`), écrit par
  `ClientLinks.tsx:51-54` ; attente figée par `apps/web/tests/client-links.test.ts:199-201` (`"/marque?a=1#b"`).
  Scénario : un lien interne sans préfixe de langue, cliqué dans une build hors production, écrit dans la console le
  rapport G3 avec sa requête et son ancre (`pathname + search + hash`), qui peuvent porter une donnée personnelle
  (D60). Correctif : G3 ne porte que `destination.pathname` ; le test attend `"/marque"`, plus un cas avec requête et
  ancre. I-4 (délégué de clic).
- **RUET-6 · jalon · `fix-1`.** `apps/web/e2e/signup-nominal.spec.ts:172, 299, 341` (`expectArrivalAt`,
  `e2e/support/journey.ts:320`). Scénario : sur la pile locale, `/v1/me/brand-profile` et `/v1/me/creator-profile`
  répondent avant la lecture du focus ; le `h1` focalisé à l'arrivée (E11.5-CA10, E11.7-CA02, RUE-A §4) n'est pas
  prouvé après un chargement réel. Correctif : un `page.route` retarde ces deux lectures de 500 ms dans les cas
  d'arrivée ; même assertion.
- **RUET-3 · jalon · `fix-2`.** `apps/web/src/components/brand-profile/BrandHome.tsx:95-110`,
  `creator-profile/CreatorHome.tsx`. Scénario : les états chargement et erreur « Réessayer » des deux accueils
  (E01a, E01b §7) n'ont aucun e2e. Correctif : abattement de `/v1/me/brand-profile` et `/v1/me/creator-profile` par
  `page.route`, chargement puis erreur, « Réessayer » rend l'accueil.
- **RUET-4 · jalon · `fix-2`.** `app/[locale]/(member)/not-found.tsx`, `error.tsx` ; `e2e/journey-screens.spec.ts`,
  `account-screens.spec.ts` (boucles axe). Scénario : la 404 membre et l'erreur membre rendues par Next n'ont aucun
  e2e ; RUE-AX manque `locale × [375, 1440]` sur E11.4 avec panneau d'aide, E11.5, E11.6, E11.7, E20.5 en EN et les
  écrans C50 sans maquette. Correctif : ces cas e2e et axe ; budget +2 à +3 s, dit dans le commit.
- **RUET-1 · jalon · `fix-3`.** Specs et tests du jalon. Scénario : les titres ne portent pas tous leurs
  identifiants `Tn` et `CA` ; la table `CA` → test du critère de fin (case 3) n'est pas faisable par `Grep`.
  Correctif : nommer chaque test existant avec ses identifiants `Tn` et `CA` dans son titre.
- **RUET-2 · jalon · `fix-3`.** `apps/web/e2e/visual/app-deviations.ts` (120 lignes `status: "submitted"`, 168
  identifiants distincts à l'exécution) ; `apps/web/tests/visual-compare.test.ts:690`. Scénario : les 120 écarts N1 à
  N3 accordés à F1 (Q2) restent `submitted`, absents de `R06b` §7, et le garde accepte une branche `submitted`
  (invariant 13, case 4). Correctif : `granted` ; une ligne de `R06b` §7 par plage, chaque identifiant au format
  `(RUE-0n-Dm)` exigé par le garde, accord du fondateur cité mot pour mot (« je valide la recette », 2026-12-03,
  `run.md` ligne F1) ; `expect(deviation.status).toBe("granted")` rétabli à la place de la branche `submitted`.
- **RUET-5 · jalon · `fix-4`.** Invariant 15, critère de fin case 5. Scénario : budget e2e non mesuré par commit ni
  par spec. Correctif : mesurer `pnpm test:e2e` par spec contre la clôture de RUD (330 parcours, 6,7 min) ; arrêt si le
  total passe +20 s, un éclat 7 min 30 ou le job 8 min ; tableau dans `run.md` § Mesures de clôture.

### Reliquat pour la clôture
Avant production :
- RUES-2 : `apps/web/src/components/account/TermsGate.tsx:123-124`, résultat de `await signOut()` ignoré, `onRefused`
  dit « déconnecté » même si la déconnexion échoue ; antérieur à RUE (J7) ; schéma de `RoleMismatchStep`
  (`AuthFlow.tsx:418-432`) et e2e avec `logout` en 500 ; ~30 min, +1 s e2e.
- RUET-7 : 7 états sans couple N1 à N3 (E01.1 actif, E01.2 deux états, E20.3 deux états avec demande ouverte, E20.6,
  E20.7) ; loaders des EC-RUE-06-1, EC-08-1, EC-09-1 ; relever `app-case-floors.ts`.
- RUET-8 : CGU indisponibles + « Réessayer » et version périmée (RG25) sans test ; `termsOutdated` jamais remis à faux
  (`SignupDetailsStep.tsx:145, 250, 276`).
- RUET-9 : envoi anticipé de la sauvegarde au fil à `visibilitychange` caché et au démontage
  (`use-details-save.ts:196-215`), et retour du pays refusé (`:134-142`), sans e2e.
- RUET-10 : indicateur G3 `linkReportConfig` allumé si `INFLUX_ENV` absent au build ; prouver sur l'artefact de
  production avec `expert-cybersecurite` et `integrateur`.
- RUET-15 : CA sans aucun test, aucun titre ne le porte (fix-3) ; accord du fondateur 2026-12-03 (« chix 1 pour fix 3 »), aucun test ajouté au jalon :
  - E01.1-CA11 (rattaché à RUET-7) : « Rechercher » et « Demander une sélection » de l'accueil actif, sans e2e ni couple N1 à N3 de l'état actif.
  - E11.2-CA03 : `type`, `inputmode`, `autocomplete`, `spellcheck` du champ e-mail, lus par aucun test.
  - E11.2-CA05 : double envoi sans effet et réponse identique pour toute adresse, sans test web.
  - E20.3-CA08 : fin du changement d'adresse (la colonne montre la nouvelle adresse), l'e2e s'arrête avant le second code.
- RUET-16 : preuves partielles (fix-3), mêmes accords : E11.2-CA04 (effacement à la frappe, E11.2-T03 absent), E20.3-CA07 (annonce
  d'annulation), E11.2-CA02 et E11.4-CA02 (geste non cliqué), E01.1-CA07 (double clic), E20.2-CA05 (flèches).

Plus tard :
- RUET-11 : `account-data.spec.ts:267`, remettre `toBeVisible` du lien « accueil » ; plancher `e2e/case-floors.ts:8` à 1
  pour 2 cas ; `charter-rendering.spec.ts:413` `.last()` fragile ; clic « Accéder à mon espace » d'E11.7 non testé.
- RUET-12 : 4 correctifs de CI après les commits 02, 03 à 06, 07 et 09 ; ajouter `charter-headings`,
  `charter-rendering` et `keo-tokens` aux tests avant commit d'un écran, de RUF à RUI.
- RUET-13 : `--color-border-selected` justifié non lu (le brancher à RUF ou le supprimer) ; `TRANSITIONAL_COPIES`
  liste encore `auth/AuthFlow` et `SignupDetailsStep` pour la région live C29.
- RUET-14 : `arrival.ts` sans test unitaire.
- RUES-3 : `apps/web/src/config/link-report.ts:19`, rapport allumé sauf `INFLUX_ENV=production` au build.
- RUES-4 : code frais vérifié puis abandonné par la fermeture du repli, valide 300 s (RG57), inscrit en S §3.
- Hors jalon : `apps/api/db-tests/campaign-feed-route.test.ts` CA4 et CA10 intermittents (`not.toContain("173")`
  contre des UUID aléatoires), hors périmètre RUE, à corriger plus tard.

### Attestation I-4 (commit de clôture)
`security-reviewed: 2026-12-03 covers` : `1f7179d7dc6f03f5ca17edc06e9dfcae03f208ba` (03),
`22b65424cca0b3dc1e0911160f67d800c2d3c109` (04), `4931e61ace56781f649643b93b00eff99d05a802` (07),
`cb817dd33023e3a45106dad954f6f7caa22febb2` (08), `57ef5eba11d4fbb350d1358bfce3258c7077fca8` (09),
`ddf20eb4ab65fb84703fd5a75c27181001efd7fb` (X1), `bc12bc530d40d3ad3e569afdd0109d7b2425f7e6` (G3, préfixe nu), et le
sha complet de `fix-1` (`git log --format=%H` de sa ligne de `run.md`), ajouté par la clôture.
