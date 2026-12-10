# Jalon RUI — annexe

## Tests
Identifiants des fiches (`E14.1-T01`… `E14.4-T03` : `E14` §7 l. 133-148 ; `E05b.1-T01`… `T07` : `E05b` §7
l. 170-182) ; ce tableau en donne le niveau et le commit. `RUI-Tn` : cas propres au jalon.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| E14.1-T01 à T03 | e2e, unitaire, axe | 02 | Page par le sous-menu (nouveau `e2e/verification-hub.spec.ts`), bandeau et actions par état (`tests/verification-view.test.ts` ou vue de A), refus et contestation vus du hub |
| E14.2-T01, T02 | e2e, axe | 02 | Affirme / n'affirme pas avant le code, copie, envoi au geste, reprise à la bonne étape, `heading-order` |
| E14.3-T01 à T03 | e2e | 03 | Consignes, PDF refusé, envoi, octroi, refus et redépôt ; verrou sans propriété |
| E14.4-T01 à T03 | e2e, unitaire | 04 | Formulaire, règles (`tests/dispute-view.test.ts`), suivi, quatre issues et « sans objet » |
| E05b.1-T01 à T06 | e2e, unitaire, visuel, axe | 05 | Page depuis la fiche, retour, « Lire la suite », vue pure (`brand-page-view.test.ts`), faits sans score, 375 |
| E05b.1-T07 | base | 05 (relu) | Livré par RUD-07 (T1, TM11) : `website` absent, 404 unique ; rejoué, non réécrit |
| RUI-T1 | unitaire | 02 à 06 | Clés réglementaires de S : valeurs FR et EN égales à celles d'avant le jalon (`tests/frozen-keys.test.ts`, instantané `fixtures/frozen-keys-rui.json`) |
| RUI-T2 | e2e | 03 | Le dépôt d'une pièce n'envoie aucun nom de fichier (requête interceptée) ; le DOM l'affiche selon S |
| RUI-T3 | e2e | 05 | Page de marque : ni `website`, ni contact, ni identifiant de marque dans l'URL, le DOM et les réponses lues ; un seul appel `brand-campaigns` par affichage |
| RUI-T4 | visuel | 02 à 05 | Couples N1 à N3 des 13 états de maquette, `E2E_VISUAL=app`, 4 largeurs de `R05` §2 |
| RUI-T5 | e2e | 02 à 06 | États sans maquette : `E14` §5 (l. 86-100), `E05b` §5 (l. 128-140), parcours « Marque vérifiée » selon B |
| RUI-AX | axe | 02 à 06 | 0 règle à 375 et 1 440 sur chaque écran, FR et EN |

Planchers : `e2e/case-floors.ts`, `e2e/visual/app-case-floors.ts`, `tests/case-floors.ts` relevés au commit.
Budget e2e (CI) : 02 +5 s, 03 +4 s, 04 +3 s, 05 +5 s, 06 +3 s = **+20 s**, mesuré par spec contre la clôture de RUE
(run 47144145346) ; un dépassement est un arrêt (le fondateur accorde ou on regroupe les cas). Visuel : local (+0 s CI).

## Critère de fin
- [x] Les 5 écrans et le parcours « Marque vérifiée » refondus en entier, FR et EN : `run.md` § Mesures de clôture, table
  écran → commit → spec (`9bc11785`, `7722e6cd`, `fc6d75f3`, `b02d8850`, `4147566e`).
- [x] Parcours sur `staging` par le fondateur, FR et EN : F1 « les quatre points sont acceptés » (2026-12-05).
- [x] Chaque `CA` de E14 et de E05b.1 nommé par un test : `run.md` § Table CA → test (`46c12868`) ; preuves partielles
  ou locales notées au § Revue (RUIT-2).
- [x] N1 à N3 : écarts accordés à F1 écrits en `R06b` §7 (`171d6c40`) ; passage `E2E_VISUAL=app` de clôture et réserve
  EC-RUI-fix-4-1 : `run.md` § Mesures de clôture.
- [x] axe 0 (RUI-AX) ; `pnpm check` vert ; `pnpm test:e2e` vert (346, au second passage ; RUI-C-1) ; budget en CI : `run.md` § Mesures de clôture.
- [x] Invariants 2 et 3 : `git diff fe1cfe8e~1..HEAD --stat` des chemins interdits = `db-tests` (RUDT-6, deux fichiers) et
  `route-models.ts` seuls ; `vitrine-*.json` intacts ; RUI-T1 vert (`tests/frozen-keys.test.ts`, dans `pnpm check`).
- [x] Anciens composants sans appelant supprimés (`run.md`) ; `VerificationLineState`, `BrandVerificationBlock` présents.
- [x] Revue groupée soldée (RUIT-1 à 5, RUIS-1 : `171d6c40`, `703645ba`, `1510e459`, `46c12868`) ; I-4 au commit de
  clôture ; `check-security-review.ts fe1cfe8e~1 HEAD` : « security review markers: ok ».

## Écarts, décisions ouvertes, risques
- Soldées avant le code (D95, `rui/modele-*.md`). Ouverte : E14-Q7 (`expert-marketing`, 01).
- Lignes « F1 » de `modele-po.md` et `modele-ux.md`, repli maquetté de E14.3 (CA02) devenu section ouverte
  (`modele-secu.md` §2 ; `verif.advertiser.disclaimer` gelée telle quelle) : accordés à F1 (2026-12-05), inscrits en
  `R06b` §7 (fix-4).
- Déjà tranchées : E14-Q4 retirée (D93 : aucune valeur constatée côté créateur) ; E14-Q8, Q9 (RU-27, D88 ; Q9 relève
  de E03.3, RUF) ; E05b-Q1, Q2, Q3, Q7, Q12, Q13 (D93) ; RU-23, RU-24, RU-37 (D87) ; RU-30 principe (D87).
- Avis à venir : juriste (D34, libellés), RGPD (Lot 6) ; aucun ne bloque `main`.
- Reliquat repris : `ErrorNotice` sous un champ (reports de RUB, `21` l. 260) dans les écrans du jalon ; RUDT-6, part
  page de marque (ordre à échéance égale, `21` l. 265) : cas `test:db` en 05 si A l'accorde.
- Risques : seau `brand_page` consommé par un double rendu (mode strict, retour arrière) puis 429 ; assertions
  perdues dans `verification-creator.spec.ts` (657 l.) et `verification-lifecycle.spec.ts` (254 l.) ; demande ouverte
  au clic (E14-Q2) qui change les parcours e2e ; nom de fichier ; page de marque sans lien (F0 Q5) ; budget e2e.
- Micro-écarts `EC-RUI-*` : inscrits ici en fin de commit, au choix le plus sûr.
- EC-RUI-02-1 : sur « Mes vérifications », les gestes d'audience sont des liens jusqu'à 03 (ouvrir la demande ici
  mènerait à l'ancien E14.3 sans la mention RG96 avant dépôt) ; 03 passe `start`, `restart`, `refresh` en `open` (`hubOf`).
- EC-RUI-02-2 : `verif.expiry.removed` sans état observable (un badge retiré n'est plus servi) : non affichée.
- EC-RUI-02-3 : C52 au plus simple : `once` ne pose que `data-once` ; pas d'entrée `SHARED_CATALOGUE`.
- EC-RUI-02-4 : ligne d'audience omise quand l'identifiant manque (maquette) ; demande d'audience expirée dite avec
  la phrase du code expiré, comme avant ; libellé de niveau en paragraphe, pas en titre (TK3.1, maquette `span`).
- EC-RUI-02-5 : colonne des niveaux à `--size-property-label-reading-compact` (B) ; `--grid-verification-row` collerait
  à la maquette ; avec RUI-02-D1..D20 (`e2e/visual/app-deviations.ts`, dont icône info de C17) : accordés à F1
  (2026-12-05), inscrits en `R06b` §7 (fix-4).
- EC-RUI-02-6 : budget e2e +5 s non mesurable avant la CI ; estimation locale à 1 worker : environ +7 s
  (`verification-hub` 4,2 s, ajouts de `verification-lifecycle`) : à confronter à la CI, accord du fondateur si dépassé.
- EC-RUI-05-1 : « En bref » sur C35 `figures` tel que livré, mis en grille par `BRAND_PAGE_GLANCE_CLASSES` ; une
  variante `glance` romprait le jumeau du backoffice (invariant 2) ; terme « Contrôle INFLUXX » visible (RUI-05-D5).
- EC-RUI-05-2 : recette E05b.1 sans badge de marque ni fait comparé (créateur nu) : S04, S08 à S12 hors matrice du
  couple ; recherches et façon de travailler semées en SQL (`loadCreatorSpace`, `brandPage`) ; RUI-05-D3, D4.

- EC-RUI-06-1 : « Marque vérifiée » garde visible le `h2` « Ce que ce badge affirme » (S n'admet le titre hors écran
  que pour la propriété) ; « Votre code » écrit au-dessus de C52.
- EC-RUI-06-2 : lignes d'un refus de marque (`BrandRefusalLines`) partagées par le bloc 4 (erreur, inchangé) et le
  parcours (C17 `warning`).
- EC-RUI-fix-3-1 : à deux décisions, les deux liens ont le même nom accessible (aucune clé neuve admise) ; seuls leur
  place, sous le retrait ou près des gestes, et l'échéance les distinguent ; rendu à deux liens non vu à l'écran.
- EC-RUI-fix-4-1 : visuel local du 2026-12-05 : 11 couples RUI exacts ; `E14.1:hub` (S05, S07, S09) et
  `E14.3:audience-accordee` (S09) rouges d'au plus 1,2 px sur des largeurs relevées le 2026-12-04 (dates semées au jour
  réel, cause probable) ; mêmes éléments, `lines` intactes. `E14.3:audience` : un décalage de 4,8 px à 1 440 vu une
  fois, puis 3 passages exacts sur 3. À solder à la clôture : un visuel qui ne dépende pas du jour.

## Revue
Plage `c16c58b9..9f9ea812` (ouverture `fe1cfe8e` à fix-3 ; F1 sans commit), 2026-12-05 ; `testeur` et
`expert-cybersecurite`. Décompte : testeur 0 bloquant, 5 jalon (RUIT-1 à 5), 2 avant production (RUIT-6, 7), 4 plus
tard (RUIT-8 à 11) ; sécurité 0 bloquant, 1 jalon (RUIS-1), 3 plus tard (RUIS-2 à 4) ; aucun veto. Chaque « jalon »
devient une ligne `fix-n` de `run.md` (fix-4 à fix-7, dans cet ordre), à valider par le fondateur.

### À corriger dans le jalon
- **RUIT-1 · jalon · `fix-4`.** Écarts N1 à N3 accordés à F1 (« les quatre points sont acceptés », 2026-12-05), absents
  de `R06b` §7 ; `e2e/visual/app-deviations.ts:713, 776, 831, 894` rendent `submitted` (125 identifiants à l'exécution) ;
  `tests/visual-compare.test.ts:735-760` admet `submitted` pour E14 et E05b.1. Correctif (modèle `dbabd65d`) : `granted`,
  `R06b` §7 avec les lignes « F1 » de `modele-po.md`, `modele-ux.md` (et le repli de E14.3-CA02), garde `granted`.
- **RUIT-3 · jalon · `fix-5`.** Page de marque jamais rendue avec un badge ni des faits : `e2e/creator-campaigns.spec.ts:713,
  716` (`badge: null`, `comparedFacts` vides), `:812` lit le fichier de langue, pas l'écran (`BrandPageScreen.tsx:294-367`).
  Correctif : RUI-T5 sert au premier affichage un badge, les deux faits et `more: true`, textes rendus assertés, l. 812
  remplacée.
- **RUIS-1 · jalon · `fix-5`.** `creator-campaigns.spec.ts:752-755` : fiche jamais refusée (S §4 : aucun appel
  `brand-campaigns`) ; `tests/member-nav.test.ts:279-295` sans `spaceOf("creatorBrandPage")` ni
  `spaceRedirectOf("creatorBrandPage", "advertiser")`. Correctif : phase 404 dans RUI-T5 (« n'est plus ouverte », 0 appel)
  et les deux assertions. Corrigé ou arbitré, conditionne `production`.
- **RUIT-5 · jalon · `fix-5` (marque), `fix-6` (vérifications).** RUI-AX incomplet : audience en examen, refusée, accordée
  sans passage ; dépôt FR à 375 seul (`verification-creator.spec.ts:718`) ; propriété envoyée à 1 440 FR seul (`:264`) ;
  page de marque FR 375 (`creator-campaigns.spec.ts:643`) et EN 1 440 (`:792`) seuls. Correctif : les `expectAxe`
  manquants. Relevé à la rédaction, hors correctif : étape verrouillée (`verification-creator.spec.ts:529-545`) et étape 1
  EN (`:812`) sans passage ; audience refusée et accordée jamais atteintes en anglais.
- **RUIT-4 · jalon · `fix-6`.** Refus d'audience non prouvé en CI : lien « Contester » et échéance du refus sur E14.3
  (CA06, `AudienceScreen.tsx:639-664`), `RefreshNotice` de fix-2 (`:317-320`) sans test d'écran ; « Redéposer » vu, jamais
  cliqué (E14.3-T03, `verification-creator.spec.ts:740-759`). Correctif : lien et échéance assertés sur E14.3 ; dans
  `verification-lifecycle.spec.ts`, sur une ligne dédiée, un renouvellement refusé : badge au-dessus, « Redéposer » jusqu'au
  dépôt.
- **RUIT-2 · jalon · `fix-7` (après fix-4 à fix-6).** Critère de fin case 3 : E14.3-CA01 à CA07 et T03, E14.4-CA01 à CA03,
  T01, T03, E05b.1-CA02, 03, 04, 06, 08, 09, 11, 12, 14, 16 et T05 sans titre (`verification-creator.spec.ts:499, 782`,
  `verification-lifecycle.spec.ts:51`, `creator-campaigns.spec.ts:529, 720`, `tests/brand-page-view.test.ts`,
  `e2e/visual/app.spec.ts:253` : `CASES_OF_COUPLE` sans `E05b.1:createur`, titre vide). Correctif : Tn et CA nommés là où
  le test les prouve ; preuves partielles ou locales (CA11 collage, CA12 barre de 57 px) notées ici.

  Titres posés (`fix-7`) : aucun CA de E14 ni de E05b.1 sans titre. Sans preuve complète en CI :
  - E14.2-CA04 : à l'écran, la consigne d'Instagram seule ; les autres `ownership.code.where.*` sans test.
  - E14.2-CA05 : « jamais votre mot de passe » asserté aux étapes 1 et 2, pas sur la demande envoyée.
  - E14.4-CA04 : explication du créateur assertée ; sa raison vue au seul couple visuel (local).
  - E14.4-CA05 : à l'écran, « maintenue » et « infirmée » ; autres issues et « sans objet » en vue pure et clés.
  - E05b.1-CA04 : données servies prouvées ; mise en page (3 cases au plus, `R06b` §7) mesurée en local seul.
  - E05b.1-CA07 : coupe et bouton prouvés ; « pas de bouton si elle tient » sans test.
  - E05b.1-CA08, CA09 : codes vers libellés en vue pure (libellés factices) ; FR à l'écran en local seul, EN non lu.
  - E05b.1-CA11 : sur la page, local seul (une action principale) ; collage à 32 px prouvé en CI sur C39 partagé
    (`tests/member-reading.test.ts`, `state-board.spec.ts` RUB-AN2, sans ce titre), pas sur la page.
  - E05b.1-CA12 : local seul ; la barre mesure 60,4 px et non 57 (RUI-05-D9, accordé à F1) ; « ne masque pas la fin
    de la page » sans test.
  - E05b.1-CA16 : textes FR et EN comparés aux fichiers de langue ; « aucun en dur » sans test propre.
- **EC-RUI-fix-7-1** : retirés faute de preuve : E14.2-CA01, E14.3-CA01 et CA05, E14.4-CA02 de leurs couples
  visuels ; E14.4-CA04 du bloc de suivi de `dispute-view.test.ts`. Chacun reste nommé par un autre test.

### Reliquat pour la clôture
Avant production :
- RUIT-6 : sans e2e : échec de copie du code, « Réessayer » et « Retirer » une pièce, annulation d'une demande.
- RUIT-7 : clé gelée `audience.sent.private` (`AudienceScreen.tsx:1036, 1042`) sans `toBeVisible`.

Plus tard :
- RUIT-8 : câblage à l'écran de fix-1 et fix-3 prouvé par vues pures seulement.
- RUIT-9 : `apps/api/db-tests/rud-brand-page-door.test.ts:478` (RUDT-6) : départage détecté une fois sur deux.
- RUIT-10 : garde de rôle front de E05b.1 et 0 lecture si fiche refusée ; en partie couvert par RUIS-1 (fix-5).
- RUIT-11 : `BackToVerifications` écrit trois fois (`AppealScreen.tsx:248`, `AudienceScreen.tsx:1079`,
  `OwnershipScreen.tsx:638`).
- RUIS-2 : `appealHref` (`lib/member-paths.ts:241`) met `?request=` ou `?badge=` dans l'URL, antérieur au jalon ; S §6
  restreint à la clôture, état de page au Lot 6bis.
- RUIS-3 : deux gardes d'affichage sans test.
- RUIS-4 : `verification-brand.spec.ts:100-104` : ni rechargement ni double clic.

### I-4
Ligne du commit de clôture : `security-reviewed: 2026-12-05 covers 9bc11785 7722e6cd b02d8850 4147566e d1272e63 9f9ea812`
(02, 03, 05, 06, fix-2, fix-3). fix-4 à fix-7 : tests et documents, aucune surface de S ; un correctif qui en toucherait
une y serait ajouté.
