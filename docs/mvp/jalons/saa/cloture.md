# Clôture du jalon SAA

Grille `testeur` (`fast`).

## 1. Vérifications préalables
1. Tous les constats **bloquant** et **jalon** de `saa/revue.md` sont soldés (`fix-*` dans `saa/run.md`).
2. `pnpm check:fast` vert en local (Option A : ne jamais lancer `supabase db reset` ni `test:db` sur le port local `54322`).
3. Dernier push sur `origin/gemini-social-apis` : CI GitHub Actions **100 % verte** (`check`, `db` x2, `e2e` x3, `relay-node-24`), lien/ID du run CI relevé.
4. `saa/annexe.md` mise à jour :
   - cases de `§ Critère de fin` cochées avec leur preuve exacte (run CI, nombres de cas, durées des 2 éclats base) ;
   - constats `SAAT-n` et `SAAS-n` consignés en `§ Revue` ;
   - liste exacte des migrations (`0353`, `0354`), deltas de planchers `case-floors.ts` et SHA des commits `I-4` prêts pour la **fiche de remise macro `SA-1`** (produite en fin de `SAC`, décision Q4 du fondateur).

## 2. Commit de clôture et attestation I-4
- Mettre à jour `docs/mvp/jalons/saa-fiche.md` (`Statut : clos`) et `docs/mvp/jalons/saa/run.md` (ligne `C` à `fait`).
- Ne **pas** modifier `docs/mvp/21-plan-de-developpement.md` (protocole anti-collision `gemini-environment.md` §2).
- Créer le commit de clôture sur `gemini-social-apis` :
  ```text
  docs(jalon): close SAA social APIs core foundation

  security-reviewed: YYYY-MM-DD
  security-reviewed: YYYY-MM-DD covers <sha-saa-01> <sha-saa-02> [<sha-fix-i4>...]
  ```
- Pousser sur `origin/gemini-social-apis` et confirmer le run CI vert (`check-security-review.ts` vert).

## 3. Suite
Proposer le lancement de `/jalon-prepare SAB` (et rappeler que la fiche de remise Claude `SA-1` sera assemblée à la clôture de `SAC`).
