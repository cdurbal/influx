---
trigger: always_on
description: Règles d'exécution, isolation Git worktree (branches gemini-*), modèles Gemini 4, sous-agents, skills et méthodologie D77 de l'environnement Antigravity / Gemini pour INFLUXX.
---

# Environnement Gemini (Google Antigravity) — Delta opérationnel INFLUXX

> Ces règles complètent `GEMINI.md` / `CLAUDE.md` et **priment** sur toute mention de « commit direct sur `main` », `git push origin main` ou `.claude/` présente dans `CLAUDE.md` ou dans les skills métier mutualisées.

## 1. Organisation Git et isolation Worktree — NON NÉGOCIABLE

- **Branche dédiée par chantier** : les agents Gemini travaillent **exclusivement** sur une branche dédiée préfixée **`gemini-*`** (ex. `gemini-social-apis`), dans un **Git Worktree dédié**.
- **Une autre instance (Claude Code)** travaille en parallèle sur `main` dans le worktree principal (`Workspaces/influx`).
- **Interdictions absolues (verrouillées matériellement par `.agents/hooks/guard-git.mjs`)** :
  1. Ne **jamais** basculer sur `main`, `production` ou `demo` (`git checkout` / `git switch`).
  2. Ne **jamais** modifier `main`, ni réaliser aucun `git merge`, ni pousser sur `main` ou `production`.
  3. Ne **jamais** pousser avec `--force` / `-f`.
  4. Ne **jamais** modifier `CLAUDE.md` ni aucun fichier sous `.claude/`.
  5. Ne **jamais** toucher au worktree principal (`Workspaces/influx`), ni lire `.env`, `.env.trial*` ou `.operator-secrets/**`.
  6. Ne **jamais** exécuter `supabase db push` ni aucune commande Railway sur `production` (`-e production`, `railway up`, `railway run`, `railway shell`, `railway link`, `railway environment`).
- **Livraison et contrôle qualité** :
  - Les commits sont poussés uniquement sur la branche courante `origin/gemini-*` (par lot de 3 à 4 commits hors `docs`/`test`, en fin de jalon ou avant revue — D76). La CI GitHub Actions tourne dès le push (`check`, `db`, `e2e`, `relay-node-24`), sans jamais déclencher `migrate-staging` (verrouillé sur `main`).
  - L'intégration dans `main` est **toujours** contrôlée et réalisée par les agents Claude après remise d'une fiche de livraison / PR documentée (`.agents/templates/livraison-gemini.md`).

## 2. Protocole anti-collisions avec `main` (Claude)

Pour éviter les conflits lors de l'intégration de `gemini-*` dans `main` :
- **Identifiants de jalons** : utiliser un préfixe dédié au chantier (ex. `G1A`, `SA-A`…) distinct des jalons `main` (`L*`, `RU*`, `R2*`).
- **Décisions structurantes proposées** : ne pas réécrire `docs/mvp/decisions.md` en concurrence directe avec `main` ; inscrire les décisions proposées avec un identifiant provisoire **`DG-<n>`** dans `docs/ai/decisions-gemini.md` (ou l'annexe du jalon). Les agents Claude attribuent les numéros définitifs `D*` à l'intégration.
- **Journal de développement** : suivre l'avancement dans `docs/mvp/jalons/<id>/run.md` (notes ≤ 160 caractères) ; ne modifier `docs/mvp/21-plan-de-developpement.md` §0/§8 que si le jalon porte explicitement sur le plan MVP, sinon consigner la ligne de clôture dans la fiche de remise pour réconciliation par Claude.
- **Migrations SQL (`supabase/migrations/`)** : respecter `NNNN_snake_case.sql` et `check-migrations.ts`, et **lister explicitement toute migration créée** dans la fiche de remise pour renumérotation éventuelle par Claude si `main` a avancé entre-temps.
- **Planchers de tests (`case-floors.ts`)** : relever les planchers comme sur `main`, jamais les baisser ; signaler les deltas dans la fiche de remise.

## 3. Correspondance des modèles (Google Antigravity — abonnement Google)

| Profil méthodologique D77 | Équivalent Claude | Modèle Antigravity cible | Paramètre `Model` (`invoke_subagent`) | Usage |
|---|---|---|---|---|
| **`pro-deep`** | `opus · xhigh` | **Gemini 4 Neon (Extra / High)** | `pro` | `/lot-decoupe`, `/jalon-prepare`, arbitrages architecture/sécurité, SQL/RLS sensible (D45/D46), revue `expert-cybersecurite`, RGPD, finance, matching, intégrations |
| **`pro`** | `opus · high` | **Gemini 4 Neon (High)** ou **Gemini 4 Carbon** | `pro` | Migrations/RLS, anonymisation, passe-plat, refactors structurants, dev sensible, UX, marketing |
| **`standard`** | `sonnet · high` | **Gemini 4 Neon (Medium)** ou **Gemini 4 Hydrogen** | `inherit` ou `flash` | Routes, écrans, tests standards, arbitrages produit/UX, revue `testeur`, `integrateur`, correctifs CI |
| **`fast`** | `sonnet · medium` | **Gemini 4 Hydrogen** | `flash` | Documentation, amendements specs, clôture, correctifs simples |

## 4. Correspondance des outils, sous-agents et skills

- **Outils natifs** : `Read` → `read_file` · `Write` → `write_file` · `Edit` → `edit_file` · `Bash`/`PowerShell` → `run_command` · `WebSearch`/`WebFetch` → `search_web` · `Grep`/`Glob` → `read_file` / recherche ciblée via `run_command` (PowerShell `Select-String` / `Get-ChildItem`, sans jamais dumper un doc `docs/mvp/` > 30 Ko — le hook `guard-read.mjs` veille).
- **14 sous-agents spécialisés** : définis dans `.agents/agents/<nom>.md`, invoqués via `invoke_subagent(TypeName: "<nom>", Role: "...", Prompt: "...", Model: "pro"|"flash"|"inherit")`. Ne pas réinventer d'agent si un des 14 existe.
- **Skills métier mutualisées** : chargées directement depuis `.claude/skills/` via `.agents/skills.json` (zéro duplication) ; `contract-commission` est exclue tant que le MVP est en vigueur. `railway-deploy` s'utilise en lecture/diagnostic `staging` uniquement (jamais de déploiement depuis `gemini-*`).
- **Chaîne méthodologique obligatoire (7 étapes, D77)** :
  1. Spécifications fonctionnelles (`@chef-de-projet` → `@product-owner` + skill `feature-spec`)
  2. Lotissement (`/lot-decoupe`)
  3. Découpage en jalons (`/jalon-prepare`)
  4. Planification des commits (`/jalon-prepare` → `NN.md` ≤ 2 Ko + `run.md`)
  5. Réalisation progressive (`/jalon-run` → 1 sous-agent neuf par commit via `/jalon-commit`)
  6. Tests, vérifications (`pnpm check`, `pnpm test:e2e`) et revue groupée (`@testeur` + `@expert-cybersecurite` en parallèle)
  7. Livraison documentée sur `origin/gemini-*` + fiche de remise pour revue Claude avant intégration dans `main`.
