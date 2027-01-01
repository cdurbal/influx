# SAH fix-6 — `docs(mvp): SAH closure attests with the plain marker and its covers line` (SAHS-1)
Grille `testeur`. Constat : annexe § Revue, `SAHS-1`. Documentation seule : aucun test.
**Tranches :** `docs/mvp/jalons/sah/annexe.md#Revue` · `docs/mvp/jalons/sah/cloture.md` · `packages/test-kit/scripts/check-security-review.ts:20-50`
**Code :** `sah/cloture.md` seul.
**Livrer :**
- Étape 3 (l. 6) : le corps du commit de clôture porte, chacune en début de ligne, `security-reviewed: 2027-01-01` puis `security-reviewed: 2027-01-01 covers 33e2e3be c072f653 94b1dbaa 962a337f 83a46b9f 48a83b54 71885bfd b806df8e 30fb9e11 a2b31464 4fc2d6ec fada95ff b97d1b48 d021cf67 <SHA du commit F5>` (F1 à F4 déjà listés ; F5 relevé par `git log` à la clôture ; `33e2e3be` et `c072f653` sont I-4).
- Étape 9, avant `git push origin main` : `node packages/test-kit/scripts/check-security-review.ts origin/main HEAD 56b8046083f809ac82399e994f0415d12afc2188` ; aucune ligne « Malformed », ni `33e2e3be` ni `c072f653` signalés (les commits de `SAHS-2` le restent : avant production). Attestation rejetée : corriger le commit de clôture (le sien, `HEAD`) avant le push.
- Étape 2 inchangée : `pnpm check` puis `pnpm test:e2e` complets avant le push (`SAHT-3`).
**Ne pas toucher :** les autres étapes de `cloture.md`, le script, le workflow.
**Prouver :** rien à exécuter (documentation seule).
**Arrêt si :** la date ou la liste des SHA ne peut être établie depuis `git log` : `ETAT: arret decision`.
