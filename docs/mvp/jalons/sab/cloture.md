# Clôture du jalon SAB

Grille `testeur` (`fast`).

## 1. Vérifications préalables
1. Tous les constats **bloquant** et **jalon** de `sab/revue.md` sont soldés (`fix-*` dans `sab/run.md`).
2. `pnpm check:fast` vert en local (Option A : ne jamais lancer `supabase db reset` ni `test:db` sur le port local `54322`).
3. Dernier push sur `origin/gemini-social-apis` : CI GitHub Actions **100 % verte** (`check`, `db` 1/2 & 2/2 & merged, `e2e` 1/3..3/3 & merged, `relay-node-24`), lien/ID du run CI relevé.
4. `sab/annexe.md` mise à jour :
   - cases de `§ Critère de fin` cochées avec leur preuve exacte (run CI, nombres de cas, durées des 2 éclats base) ;
   - constats `SABT-n` et `SABS-n` consignés en `§ Revue` ;
   - section `## Relevé SAB pour la fiche de remise macro SA-1 (en fin de SAC)` listant la plage de commits, la migration `0355`, les SHA `I-4` couverts, les deltas `case-floors.ts` et les fichiers partagés (décision Q4 fondateur : 1 fiche de remise `.agents/templates/livraison-gemini.md` par jalon macro, assemblée à la clôture de `SAC`).

## 2. Commit de clôture et attestation I-4
- Mettre à jour `docs/mvp/jalons/sab-fiche.md` (`Statut : clos`) et `docs/mvp/jalons/sab/run.md` (ligne `C` à `fait`).
- Ne **pas** modifier `docs/mvp/21-plan-de-developpement.md` (protocole anti-collision `gemini-environment.md` §2).
- Créer le commit de clôture sur `gemini-social-apis` :
  ```text
  docs(jalon): close SAB social OAuth, API routes and worker core

  security-reviewed: YYYY-MM-DD
  security-reviewed: YYYY-MM-DD covers <sha-sab-01> <sha-sab-07> [<sha-fix-i4>...]
  ```
- Pousser sur `origin/gemini-social-apis` et confirmer le run CI vert (`check-security-review.ts` vert).

## 3. Suite
Proposer le lancement de `/jalon-prepare sac` (et rappeler que la fiche de remise Claude `SA-1` consolidant `SAA` + `SAB` + `SAC` sera produite à la clôture de `SAC`).
