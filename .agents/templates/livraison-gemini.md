# Fiche de remise Gemini → Contrôle qualité Claude (`main`)

> **Date :** `<YYYY-MM-DD>` · **Branche Gemini :** `gemini-<chantier>` · **Plage de commits :** `<base>..<head>`
> **Statut :** Prêt pour contrôle par les agents Claude (`architecte`, `testeur`, `expert-cybersecurite`) avant intégration dans `main`
> **Rappel :** Gemini ne réalise jamais de merge dans `main`.

## 1. Objet de la livraison
- **Chantier / Lot :** `<nom>`
- **Jalons clos inclus :** `<IDs>` (`docs/mvp/jalons/<id>-fiche.md`)
- **Résumé fonctionnel (3 à 5 lignes max) :** …

## 2. Vérifications automatiques et CI (sur `origin/gemini-<chantier>`)
- **Run CI GitHub Actions vert :** `#<run-id>` (`<url>`) — jobs `check`, `db-merge`, `e2e-merge`, `relay-node-24` verts
- **`pnpm check` local :** ✅ (`<résumé totaux>`)
- **`pnpm test:e2e` local :** ✅ (`<durée / delta budget e2e>`)
- **Non-régression Claude :** `git diff origin/main..HEAD -- .claude CLAUDE.md` vide ✅

## 3. Revue groupée interne Gemini
- **Revue `testeur` (`<ID>T-*`) :** `<nombre de constats par gravité, tous bloquant/jalon soldés>`
- **Revue `expert-cybersecurite` (`<ID>S-*`) :** `<nombre de constats par gravité, aucun veto ouvert>`
- **Écarts techniques mineurs (`EC-*`) :** `<liste synthétique>`

## 4. Points de réconciliation obligatoires lors de l'intégration dans `main`

| Point | État sur `gemini-<chantier>` | Action attendue côté Claude avant merge |
|---|---|---|
| **Migrations SQL ajoutées** | `<aucune / liste exacte supabase/migrations/NNNN_*.sql>` | Vérifier l'ordre strict par rapport au dernier `NNNN` de `main` (`check-migrations.ts`) et renuméroter si collision |
| **Marqueurs I-4 (`security-reviewed:`)** | `<commits concernés + attestation préparée>` | Contre-revue `expert-cybersecurite` Claude et validation du marqueur I-4 |
| **Décisions proposées (`DG-*`)** | `<aucune / liste dans docs/ai/decisions-gemini.md>` | Attribuer numéros définitifs `D*` dans `docs/mvp/decisions.md` et `CLAUDE.md` §9 |
| **Planchers de tests (`case-floors.ts`)** | `<fichiers touchés et deltas +N>` | Fusionner les planchers sans jamais les baisser |
| **Plan & index (`21` §8, `INDEX.md`)** | `<ligne de clôture proposée>` | Reporter la ligne dans `21` §8 et régénérer `pnpm docs:index` |
| **Variables d'environnement** | `<aucune / nouvelles entrées dans .env.example>` | Poser les valeurs `staging` sur Railway/GitHub après intégration `main` (D70) |

## 5. Checklist de remise
- [ ] Branche préfixée `gemini-*`, aucun commit sur `main`, aucun `merge` exécuté
- [ ] Aucune modification dans `.claude/` ni `CLAUDE.md`
- [ ] Tous les tests exigés par le jalon sont verts (local + CI)
- [ ] Tous les constats `bloquant` et `jalon` de la revue interne Gemini sont soldés
- [ ] Aucun secret dans les commits, logs ou documents
- [ ] Recette fondateur validée sur les points demandés
