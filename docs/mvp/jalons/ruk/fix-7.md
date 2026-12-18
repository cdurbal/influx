# RUK-fix-7 — `test(web): name the campaign, search and admin criteria in their tests`
Grille `dev-react-node`. **Tests seuls : aucun code d'écran.** Après fix-6, même méthode.
**Constat :** annexe § Revue, RUKT-1 (jalon), le reste : E17.1-CA05, CA07, CA11, CA13, CA15 ; E13.1-CA01, CA03, CA05,
CA09, CA12, CA14 ; E21.1-CA02 ; E21.3-CA02, CA06, CA07 ; E21.7-CA04.
**Lire :** annexe § Tests ; §6 et §7 de `E17` (l. 94-120), `E13` (l. 120-145), `E21a` (l. 93-121), `E21b`
(l. 97-125) ; `PW/campaign-record.spec.ts`, `backoffice-identified-search.spec.ts`, `backoffice.spec.ts` l. 289, 791,
1118 ; `PW/visual/app.spec.ts` l. 360-371, 385-395 ; `ruk/fix-6.md`.
**Livrer :**
- la méthode de fix-6 (titre, sinon assertion de comportement, couples réduits à ce qu'une capture prouve) ;
- `CA` d'axe (E17.1-CA15, E21.3-CA07, E21.7-CA04) nommés dans le test qui joue axe à 1 440 (1 024 : RUKT-6) ;
- E21.3-CA02 (mode dégradé) au comportement : justification exigée, aucun mode dégradé pour la recherche (RUK-T3) ;
- E13.1-CA14 (chargement) par une réponse retardée par `page.route` ;
- liste des `CA` restés sans test complétée en fin d'annexe § Tests, une raison chacun.
**Ne pas toucher :** écrans, API, `DualControlScreens.tsx` (RUKS-2, plus tard), assertions existantes, planchers,
tolérances.
**Prouver :** décompte des `CA` des quatre fiches avant et après ; specs touchées `--reporter=line` vertes ;
`pnpm check:fast` ; planchers inchangés ; e2e +2 s au plus.
**Arrêt si :** un `CA` exige un changement d'écran ou d'API ; un `CA` contredit le code (défaut à signaler).
