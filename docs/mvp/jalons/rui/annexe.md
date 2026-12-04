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
- [ ] Les 5 écrans et le parcours « Marque vérifiée » refondus en entier, FR et EN : table écran → commit → spec.
- [ ] « Mes vérifications » (propriété, audience, contestation) et la page de marque parcourues sur `staging` par
  le fondateur, FR et EN (F1).
- [ ] Chaque `CA` de E14 et de E05b.1 couvert par un test nommé (identifiant `Tn` et `CA` dans le titre) ; liste
  `playwright test --list` et `vitest list`.
- [ ] N1 à N3 : 0 écart non accordé ; écarts accordés à F1 écrits en `R06b` §7.
- [ ] axe 0 (RUI-AX) ; `pnpm check` vert ; `pnpm test:e2e` vert ; budget mesuré par spec en CI.
- [ ] Invariants 2 et 3 : `git diff <ouverture>..HEAD --stat` des chemins interdits vide (sauf exceptions de A et de l'invariant 2) ;
  RUI-T1 vert.
- [ ] Anciens composants sans appelant supprimés (liste de A) ; `VerificationLineState`, `BrandVerificationBlock`
  intacts pour RUF.
- [ ] Revue groupée soldée ; I-4 attesté au commit de clôture si S l'exige.

## Écarts, décisions ouvertes, risques
- Soldées avant le code (D95, `rui/modele-*.md`). Ouverte : E14-Q7 (`expert-marketing`, 01).
- À soumettre en F1, puis `06b` §7 si accordés : lignes « F1 » de `modele-po.md` et `modele-ux.md` ; repli maquetté de
  E14.3 (CA02) devenu section ouverte (`modele-secu.md` §2 ; `verif.advertiser.disclaimer` gelée telle quelle).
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
  à la maquette : à trancher en F1 avec RUI-02-D1..D20 (`e2e/visual/app-deviations.ts`, dont icône info de C17).
- EC-RUI-02-6 : budget e2e +5 s non mesurable avant la CI ; estimation locale à 1 worker : environ +7 s
  (`verification-hub` 4,2 s, ajouts de `verification-lifecycle`) : à confronter à la CI, accord du fondateur si dépassé.
- EC-RUI-05-1 : « En bref » sur C35 `figures` tel que livré, mis en grille par `BRAND_PAGE_GLANCE_CLASSES` ; une
  variante `glance` romprait le jumeau du backoffice (invariant 2) ; terme « Contrôle INFLUX » visible (RUI-05-D5).
- EC-RUI-05-2 : recette E05b.1 sans badge de marque ni fait comparé (créateur nu) : S04, S08 à S12 hors matrice du
  couple ; recherches et façon de travailler semées en SQL (`loadCreatorSpace`, `brandPage`) ; RUI-05-D3, D4.

- EC-RUI-06-1 : « Marque vérifiée » garde visible le `h2` « Ce que ce badge affirme » (S n'admet le titre hors écran
  que pour la propriété) ; « Votre code » écrit au-dessus de C52.
- EC-RUI-06-2 : lignes d'un refus de marque (`BrandRefusalLines`) partagées par le bloc 4 (erreur, inchangé) et le
  parcours (C17 `warning`).
- EC-RUI-fix-3-1 : à deux décisions, les deux liens ont le même nom accessible (aucune clé neuve admise) ; seuls leur
  place, sous le retrait ou près des gestes, et l'échéance les distinguent ; rendu à deux liens non vu à l'écran.

## Revue
(rempli par `/jalon-run` : `RUIT-n`, `RUIS-n`, une ligne chacun)
