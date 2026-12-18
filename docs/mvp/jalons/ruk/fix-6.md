# RUK-fix-6 — `test(web): name the record criteria in their tests`
Grille `dev-react-node`. **Tests seuls : aucun code d'écran.** Après fix-4 et fix-5.
**Constat :** annexe § Revue, RUKT-1 (jalon), part des fiches : E06.1-CA01, CA02, CA05 à CA08, CA10 à CA14, CA17 ;
E06.2-CA01 à CA09.
**Lire :** annexe § Tests ; `E06a` §6 et §7 (l. 118-148), `E06b` §6 et §7 (l. 66-85) ; `PW/account-record.spec.ts`,
`account-creator.spec.ts`, `backoffice.spec.ts` l. 289 ; `PW/visual/app.spec.ts` l. 379-384 ;
`archives/jalons/ruj/fix-4.md` (le modèle).
**Livrer :**
- `CA` déjà prouvé par une assertion de comportement (texte, ordre, attribut, appel) : son identifiant au titre du test ;
- sinon, l'assertion écrite dans le parcours existant de l'écran ; un `CA` vu sur un seul couple reçoit une assertion
  de DOM ;
- `CA` d'axe (E06.1-CA17) : nommé dans le test qui joue axe à 1 440 ; 1 024 reste RUKT-6 ;
- libellés des couples : seuls les `CA` qu'une capture prouve ;
- fin de l'annexe § Tests : `CA` restés sans test, une raison chacun (reprise par C).
**Ne pas toucher :** écrans, API, assertions existantes, planchers, tolérances, sources des maquettes.
**Prouver :** décompte des `CA` des deux fiches avant et après (comportement, visuel seul, nulle part) ; specs touchées
`--reporter=line` vertes ; `pnpm check:fast` ; planchers inchangés ; e2e +2 s au plus.
**Arrêt si :** un `CA` exige un changement d'écran ; un `CA` contredit le code (défaut à signaler).
