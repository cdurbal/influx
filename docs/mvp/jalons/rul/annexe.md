# Jalon RUL — annexe

## Tests
`RUL-Tn` : cas propres au jalon. Les identifiants `E..-T..` des fiches restent ceux de leurs jalons ; 05 les relit.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| RUL-T1 | statique | 01 | G-RU : un module par composant ; aucun nom de gauche de `02b` §4 hors de sa cible ; cas négatif |
| RUL-T2 | statique | 01 | Aucune clé de `messages/{fr,en}` sans lecteur ; parité FR/EN ; cas négatif |
| RUL-T3 | visuel | 02 | Couples N1 à N3 de `proto-recherche` (3), `-profil-anonyme` (3), `-selections` (6, sans `cible-equipe`), `-apercu` (4) |
| RUL-T4 | visuel | 03 | Couples de `proto-compte` (`email-codes`, `email-fait`, `donnees`, `supprimer`), `proto-profil` (`modif-1`, `-2`, `-4`, `-5`), `proto-profil-marque` (`modif-1`, `-3`), `proto-entree` (`email-createur`) |
| RUL-T5 | unitaire | 03 | Les 147 états : chacun dans un couple ou dans `NON_RECETTABLE` ; aucune entrée périmée (cas négatif) |
| RUL-T6 | visuel, axe | 04 | axe 0 par état recettable, aux largeurs de l'invariant 9 : passe de chaque couple de `visual/app.spec.ts` (local), sans cas neuf en CI |
| RUL-T7 | e2e, unitaire | 04 | AN-1 (mouvement réduit), AN-2 (table des 33 lignes de `04` §3 vers le cas qui lit durée, courbe, propriété ; cas neufs : lignes 18, 25, 26, 27), AN-4 statique (`tests/motion-acceptance.test.ts`) |
| RUL-T8 | e2e, visuel | 04 | 320 et 1 024 : aucun défilement horizontal de page, sur chaque couple (local) et sur les quatre écrans de `reflow-keyboard.spec.ts` ; clavier : un parcours par espace, focus jamais couvert |
| RUL-T9 | relecture | 05 | Table `CA` → test des 78 écrans : chaque `CA` prouvé nommé ; les autres avec leur raison |

**Planchers** : `app-case-floors.ts` 111 → 111 + couples de 02 et 03 ; `case-floors.ts` relevé pour les specs que 04 étend.
**Budget e2e** (CI, shards « Browser journeys ») : 01 0 s ; 02, 03 0 s (visuel local) ; 04 +20 s au plus ; 05 0 s
(titres seuls). Référence : clôture de RUK, 953 s.

| Commit | Déclaré | Mesuré |
|---|---|---|
| 04 | +20 s | 24 s de cas (7 cas, 2 workers : ≈ +13 s de durée de shard) |

## Critère de fin
Les dix critères de `05` §9, chacun avec sa preuve :
- [ ] 1 Écrans développés : `07` §3, colonne « État » à « fait » partout, ou raison écrite (06).
- [ ] 2 Fidélité : `E2E_VISUAL=app` deux passes vertes (couples de 02 et 03 compris) ; RUL-T5.
- [ ] 3 Responsive : largeurs de `05` §2 dans les couples ; RUL-T8 (320, 1 024).
- [ ] 4 Composants : RUL-T1, `02b` §4 soldé (corps de 01).
- [ ] 5 Interactions et états : tests `E..-T..` existants verts ; RUL-T7 (AN-2).
- [ ] 6 Fonctions métier : `05` §7 ; T1, T2, T9, T14, T15, TM5, TM11, TM12, T16 dans la suite base verte.
- [ ] 7 Tests : `pnpm check`, `pnpm test:e2e` verts ; CI verte sur le dernier push.
- [ ] 8 Accessibilité : RUL-T6 à T8 ; lecteur d'écran (NVDA) **reporté avant production** (F0 q. 3), réserve au §8 de `21`.
- [ ] 9 Écarts : `06b` §7 couvre chaque écart des couples ; `06b` §8 vide.
- [x] 10 Validation : F1 « validé » du fondateur, mot pour mot dans `run.md`.

## Écarts, décisions ouvertes, risques
- **États sans couple (2026-12-18)** : 39. À écrire 27 (02 : 16 ; 03 : 11). Hors lot, non recettables ou accordés 12 :
  `proto-bo-mobile` × 7, `proto-bo-recherche#lot4`, `proto-campagnes-createur#fiche-lot4`, `proto-selections#cible-equipe`
  (Lot 4) ; `proto-bo-admin#desactiver` (Lot 5, RUK) ; `proto-campagnes-createur#fiche-close` (accordé, D98).
- `NON_RECETTABLE` : `sync-failures-list` périmé (servi par RUD, couplé par RUK) : retiré en 03 ; manquent
  `proto-bo-mobile` `files`, `entree`, `prise`, `refuser`, `decide` (D58, Lot 4) et `fiche-close` (D98) : ajoutés en 03.
- **Reliquat porté** : RUB reports (01) ; RUH-V (02) ; RUDS-6 (M) ; RUB questions (F1) ; RUJ I-4 `79b961b7` (R, selon F0).
- **Reliquat non porté** (avant production, hors critères) : RUKT-6 à 8, RUKU-8, 11, RUB U-8 à U-11, RUHS-3, RUJ `E08.1:fil`
  (accordé F2 de RUK).
- Risques : 02 peut révéler des écarts nombreux (RUH : 77 en 8 causes) ; un état dont la donnée n'est pas servie reste
  non recettable (`05` §4) et s'inscrit, jamais un chargement à la main ; base locale polluée (RUKT-8) : remise à zéro
  avant `pnpm check`.
- **F1 (2026-12-19), réserves avant production**, acceptées par le fondateur (« Tout accepter ») : phrase « Pays d'audience … »
  (RULU-5, `expert-matching` + `product-owner`) ; une forme ajoutée à « à compléter » (RULU-13 a) ; dates : erreur si la fin
  précède le début, « À vérifier » si les candidatures ferment après le début, si pas déjà fait (b) ; clic sur la photo =
  ouvrir le profil, à confirmer au rendu (e) ; 217 `CA` sans test nommé (`ca.md`), zoom 200 % et `forced-colors` des quatre
  parcours. Accordés sans suite : les 12 états hors lot, « Lire la suite » (c), halo C68 clos (d). Durée e2e : 947 s (run CI
  50477143082, trois shards) contre 953 s, rien à entériner.

## Revue
(rempli par `/jalon-run` : `RULT-n`, `RULS-n`, `RULU-n`, une ligne chacun)
- RULT-M — RUDS-6 (EC-RUD-S-1) : **report motivé**, non mesuré. Lu : `railway metrics -s api -e staging --memory --since 6h` : 164 MB (2 %), moyenne 164 MB, max 165 MB, limite 8,00 GB, soit un repos à 2 % et une marge de 98 % ; aucune charge entre-temps. Manque : dix recherches identifiées à 20 couvertures exigent une session d agent backoffice (mot de passe + TOTP, code d invitation par e-mail réel) dont aucun identifiant n est disponible à l agent ; créer ou réinitialiser ce compte est une action d identité hors du périmètre de M. À faire par le fondateur ou une session munie du compte d agent de `staging` : lancer les dix recherches, puis relever `railway metrics -s api -e staging --memory --since 30m`. Aucune commande ne nomme `production`.
- RULU-0 — **Limite** : revue **sans navigateur** ; rien n'est vu au rendu, aucune capture. Preuves : code de `apps/web/src`, `app-deviations-rul.ts` (531 entrées : 02 = 364, 03 = 167), maquettes, fiches. Planche 375 et 1 440 à voir à F1 (`05` §8).
- RULU-1 — **JALON** — `E02.1` `resultats`, `chargement`, `vide` à 320 px : page de 343 px (`visual/app.spec.ts` l. 214-217 ; WCAG 1.4.10). Le testeur accuse le tri ; la lecture accuse **« Liée à »** (`CreatorSearchScreen.tsx` l. 513-569) : wrapper `shrink-0` (`member/ui/filter-bar-classes.ts` l. 101) et `select` natif de la largeur de son option la plus longue (ici « Routine éclat d'hiver : sérum à la vitamine C », `support/visual/member-search-answers.ts` l. 47) ; le tri (4 options de 17 caractères au plus) ne déborde pas seul. Scénario : une marque aux titres de campagne longs, sur téléphone : défilement horizontal à **toute** largeur. Correctif dans `creator-search-classes.ts` : `max-w-full min-w-0` sur `SEARCH_INLINE_FIELD_CLASSES`, wrapper `min-w-0 shrink`, `select` `max-w-full overflow-hidden text-ellipsis` ; retirer 3 lignes de `SUBMITTED_REFLOW` ; cas : titre de 120 caractères à 320 et 375, FR et EN (ferme le « texte long » de `05` §5). Cause non vue au rendu.
- RULU-2 — **JALON** — `E15.1:apres` à 320 px : page de 377 px (`app.spec.ts` l. 218). Le testeur parle de pastilles ; la lecture désigne `RevealedMark` (`creator-search/ProfileBody.tsx` l. 157-164) : « Visible uniquement après l'ouverture d'une mise en relation. » sur une ligne (`whitespace-nowrap`, `layer-badge-classes.ts` l. 16), ≈ 361 + 16 = 377. Le repli en icône de `LayerBadge` mesure `parentElement`, ici le `<span self-start>` qui épouse son contenu : il ne joue jamais. 377 ne dépend pas de la fenêtre : **2 px de défilement à 375**, 17 à 360 ; idem chez la marque au Lot 4 (profil révélé). Correctif : `<LayerBadge … wrap />` dans `RevealedMark` (précédents : `BrandRecapValue.tsx` l. 15, `BrandProfileScreen.tsx` l. 705), texte lu en entier (D46). Maquette sans ce badge (`proto-apercu.html`) : cause « elements » déjà soumise, mais les géométries à 375 de `E15.1:apres` changent : à relister ; retirer l'entrée de `SUBMITTED_REFLOW`. Cause non vue au rendu.
- RULU-3 — **Causes légères : accorder** (entrées lues) : `rename` 16 (accordé le 2026-12-10) ; `zones` 33 (la région « Visuel 1 sur 3… » est la piste défilante, `role=region` `tabIndex=0`, `PhotoCard.tsx` l. 184-193, X8 : justifié) ; `nesting` 10 ; `figures` 28 (source et date, RG49, RG50) ; `words` 55 (parité FR/EN par RUL-T2) ; `absent` 14 ; `capture` 27 (dérivée : à juger sur la planche).
- RULU-4 — `icons` 51 : **accorder**, sauf le bouton « Filtres » : entonnoir (`icons.ts` l. 43) où la maquette dessine `sliders-horizontal` ; **corriger avant production**.
- RULU-5 — `reasons` 16 : **accorder**, réserve de texte : « Pays d'audience Belgique : De 50 à 80 % » dit une part d'audience mais se lit comme un score (principe 8, D11) ; **avant production**, `expert-matching` + `product-owner` : « 50 à 80 % de l'audience en Belgique ».
- RULU-6 — **`roles` 57 : accorder.** Échantillon : 10 entrées (E02.1, E09, E15) recoupées au code : `text → group` = vrai `details` (C26) là où la maquette n'a que du texte ; `article → list/listitem/article` = `SEARCH_GRID_CLASSES` ; `img → region` = la piste (RULU-3) ; le reste est un décalage de rang. Aucun nom accessible ne perd de mot. Limite : 10 sur 57, texte des écarts, pas le rendu.
- RULU-7 — **`elements` 58 : accorder.** Échantillon : 12 entrées. Ajouts décidés : options de « Liée à », pages du pager (D103), « Profil vérifié · Compte vérifié — Instagram, le 22 novembre 2026 » (D102), encadré « Ma sélection privée » ; retrait : nombre de la bande au chargement. Le reste décale les rangs. Limite : 12 sur 58 ; les entrées de 03 (E20, E03.8, E10.7, E11.2) n'ont été lues que dans `type` : tirage au rendu à F1.
- RULU-8 — **`twin` 44 : accorder, sauf S02.** Échantillon : 14 entrées, recoupées avec `action-link-classes.ts`, `notice-classes.ts`. Accordables : rembourrage de 8 px de la barre de filtres (C30, place de l'anneau) ; `p → span` ; `gap` des squelettes (porté par l'enfant `[aria-hidden]`, à voir au rendu) ; `E09.3-S08` : le `div` apparié est l'enveloppe, la notice `success` porte le sarcelle. **À corriger : `E02.1-S02`** (« manrope → source sans 3 » ×3, hauteur 44 → 24,8, rayon 0 → 12 à 1 280 et 1 440) : `CreatorSearchScreen.tsx` l. 347 appelle `ActionLink` sans `variant` (`inline` : souligné, Source Sans 3, sans `min-h`) où la maquette (`keo.css` l. 77) et la fiche (« hauteur 44 ») veulent `.go` ; `variant="go"` ajoute un chevron : à trancher à F1. Avant production (zone tactile de 44 px par `TOUCH_ZONE_CLASSES`, 24,8 ≥ 24 de WCAG 2.5.8).
- RULU-9 — **`geometry` 107 : accorder comme conséquence, à juger sur planche.** Échantillon : 12 entrées (E02.1 aux quatre largeurs, E09.1), toutes rattachées à une cause lue : lien de retour (D97, +16 px), barre de filtres (+12 px), S02 (RULU-8), `h1` d'E09.1 pleine largeur à 375. Risque : 107 lignes acceptées sans regard cachent un espacement faux ; seule la planche à 375 et 1 440 le prouve.
- RULU-10 — **`type` 15 : accorder.** Les 15 lues : 6 × `h1` 31 → 26 px (E03.8, E10.7) : `text-title-section` + `leading-snug`, l'application suit `20` §11 l. 718-720 ; 4 × `p` d'en-tête d'E09.1 et E09.2, 14 → 16 : `p` en `text-md`, `span` interne en `text-sm`, texte visible à 14 px, ligne de 3 px plus haute ; `E09.3-S08` : couleur de l'enveloppe, la notice garde sa teinte ; 4 interlignes ou `text-align`. Aucune famille, taille visible ni couleur de texte réellement différente.
- RULU-11 — **États de `05` §5, écrans de RUH** (code et noms de couples, rien vu). Présents : recherche (chargement, sous le seuil, 429, plafond, échec, hors ligne), profil anonyme (chargement, fermé, disparu, 429, échec), aperçu (non publié, sans visuel). **Non vus** : 403 explicite, session expirée, conflit de version, **textes longs** (RULU-1 en est la preuve) ; EN : parité des clés prouvée, longueur non vue. **Avant production** : un cas « textes longs » (bande, carte, aperçu), FR et EN.
- RULU-12 — **Clavier, focus, `forced-colors`, zoom 200 %, mouvement réduit : non vus.** Lu : contours sous `forced-colors` pour l'assistant (AP1) ; AN-1 par RUL-T7. **Avant production** : zoom 200 % et `forced-colors` des quatre parcours (aucun test) ; plusieurs arrêts de tabulation par carte sur 24 cartes, sans saut vers le pager ; à ajouter au NVDA reporté : jusqu'à 24 régions « Visuel 1 sur 3… » par page.
- RULU-13 — **RUB questions, pour F1.** (a) « à compléter » : couleur seule **par segment** (`wizard-classes.ts` l. 43-48, `gap` = `bg-feedback-warning-icon`, 6 px) ; le total garde texte et icône ; ajouter une forme (contour pointillé ou encoche), sans couleur neuve, avant production. (b) dates : **erreur** si la fin précède le début, **« À vérifier »** si la clôture des candidatures suit le début (`product-owner`). (c) « Lire la suite » C40 : **garder** (`ProfileBody.tsx` l. 400-445 : texte entier au premier rendu, coupe mesurée, `aria-expanded`) ; clore. (d) halo C68 : **clos**, accordé le 2026-12-05 (`06b` §7 l. 269) ; retirer de `21` l. 261. (e) clic sur la photo : **ouvrir le profil** (lien de l'alias étiré, `PhotoCard.tsx` l. 134, 243) ; si la piste défilante recouvre le lien, un tap ne fait rien : garder flèches et balayage ; à confirmer au rendu, avant production.
- RULU-14 — **Catalogue d'animations, lignes 26 et 28 : accorder « sans objet ».** `motion-catalogue.ts` l. 165-185 : aucun élément ; le badge de la ligne 26 garde `animate-pop-in` (`network-list-classes.ts` l. 45), `done-flash` n'est plus employé (aucune occurrence dans `apps/web/src`). La ligne 28 dit « gardé en lecture à E02b.1 et E15.1 » : `NetworksSection` (`ProfileBody.tsx` l. 454-549) y dessine une liste toujours ouverte, sans pliant : **phrase inexacte**, à corriger dans `04` l. 28. Jeton `--animate-done-flash` sans lecteur : plus tard.
- RULU-15 — **Pour F1** : accorder en bloc RULU-3, 6, 7, 9, 10 et RULU-8 hors S02 ; décider S02, l'icône « Filtres » et RULU-13 ; corriger `04` l. 28. **`fix-1` (RULU-1) et `fix-2` (RULU-2) sont des défauts, pas des écarts : à corriger avant F1.**
- RUL-R (2026-12-19, `e4d71d9b..ba39b554`, CI 50483628154 verte) — `testeur` : « prêt à livrer » **NON**, RULT-1 seul ouvert, aucun bloquant ; 138 couples rejoués en local, 133 verts. `expert-cybersecurite` : **livraison autorisée**, `79b961b7` (D110, `0350` à `0352`) relu en entier, rien de bloquant, aucun `fix-n`.
- RULT-1 — **JALON** (`fix-5`) — le jeu axe `best-practice` n'est jamais exécuté (`e2e/support/axe.ts` l. 18-21 : tags `wcag*` seuls), contre `05` l. 68 et RUL-T6 : « axe 0 sur 138 couples » ne vaut que pour WCAG (invariant 9, critère 8). Sonde du testeur : 5 états en `landmark-unique` (modérée) : `E02b.1:profil` à 375 (barre mobile et bloc de fin nommés `profile.selection.title`), `E18.1:publiee` à 375 (barre de `CampaignRecord.tsx`), `E21.4:invitations` et `invitation-creee` à 1 280 et 1 440 (section et tableau homonymes), `E21.7:sante` à 1 280 et 1 440 (sections et régions homonymes).
- RULT-2 — **avant production** — `reflow-keyboard.spec.ts` l. 52, 62 : arrêt à la première description répétée, arrêts seulement comptés : un piège clavier passe ; identifier les arrêts par élément, exiger le dernier contrôle de l'écran.
- RULT-3 — **plus tard** (C) — `07` §3 : aucun « fait », « à valider à F1 » subsiste après le « validé » du 2026-12-19 ; C met la colonne à jour (critère 1).
- RULT-4 — **plus tard** (C) — `cloture.md` l. 9, « `submitted` reste » : périmé (écarts `granted`, exigé par `visual-compare.test.ts`) ; instruction retirée.
- RULT-5 — **plus tard** — `packages/test-kit/src/guards.ts` l. 3135, 3209 : RUL-T2 tient pour lue toute clé orpheline finissant par `title`, `label`, `body`, `help`, `lead` ou `action` (444 des 2 815 clés FR) ; restreindre la règle de queue à l'espace de noms du fichier.
- RULT-6 — **plus tard** — `apps/web/tests/catalogue-data.ts` l. 176 : RUL-T1 ne voit que `function X` ; élargir le motif à `const X = () =>`.
- RULT-7 — **plus tard** — fix-3 (Manrope, 44 px) et fix-4 (`sliders-horizontal`) gardés par les seuls couples locaux ; assertion à ajouter dans `brand-creator-search.spec.ts`.
- RULT-8 — **plus tard** — `state-board.spec.ts` (RUB-AN2 02) : ligne 16 de `04` §3, courbe non lue (AN-2) ; lire `animationTimingFunction`.
- RULS-1 — **plus tard** — `packages/contracts/src/creator-projection.ts` l. 58, 90-91, 128-129 : tranches en `z.string()`, le filtre de sortie contrôle la forme, pas les valeurs ; énumérer les codes de tranche (défaut antérieur, carte comprise ; ≈ 1 h).
- RULS-2 — **plus tard** (`testeur`) — `e2e/support/visual/member-creators.ts` l. 477-484 : onglet « après » simulé avec des chiffres exacts sur une ligne `agent_observed`, que l'API ne sert jamais (état inatteignable, aucune exposition) ; `null` ou ligne déclarée, invariant 7 de la fiche précisé (RG104, T14).
- RULS-3 — **plus tard** — `apps/api/db-tests/profiles-creator-bands.test.ts` l. 1471 : cas négatif direct à ajouter, A appelant `creator_line_audiences(B)` obtient `{}` (≈ 15 min).
- **Attestation préparée pour C** (commit à part `docs(mvp): RUL security review`, une fois `fix-5` fait), corps : `security-reviewed: 2026-12-19` puis `security-reviewed: 2026-12-19 covers 79b961b7` ; ensuite `check-security-review.ts <base> HEAD 56b80460…` répond « ok ». Aucun commit de RUL à couvrir.
