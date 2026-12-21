# Audit et préparation de la duplication de l'environnement agentique Claude Code vers Gemini CLI — INFLUXX

> **Date :** 2026-12-16 · **Branche / Worktree d'audit :** `gemini-social-apis` (`c:\Users\cdurb\Documents\Workspaces\influxx-social-apis`) · **Statut :** **Validé et arbitré par le fondateur le 2026-12-16 (cible : Google Antigravity `agy` CLI + App/IDE, `.agents/` + `GEMINI.md`, branches `gemini-*`, CI dès le push)**
> **Périmètre :** Environnement agentique complet du dépôt INFLUXX (`CLAUDE.md`, `.claude/`, `.githooks/`, `.github/workflows/`, `docs/mvp/`, scripts de contrôle et outillage local).

---

## Addendum — Arbitrages du fondateur et ajustement cible (2026-12-16)

Suite à la vérification préalable au Jalon `G0A`, le fondateur a validé les quatre arbitrages suivants :

1. **Convention de branches** : une branche dédiée par chantier préfixée **`gemini-*`** (ex. `gemini-social-apis`), exécutée dans un Git Worktree dédié, sans jamais modifier `main` ni réaliser de merge.
2. **Runtime cible sans frais supplémentaires** : **Google Antigravity (`agy` CLI + App + IDE)** plutôt que `@google/gemini-cli` autonome.
   - *Motif factuel vérifié* : Google a supprimé la connexion OAuth pour comptes personnels et abonnements **Google AI Pro / Google AI Ultra** sur `@google/gemini-cli` autonome (réservé désormais aux licences entreprise Gemini Code Assist, Vertex AI ou clé API AI Studio plafonnée/payante).
   - **Google Antigravity** inclut l'abonnement Google existant **sans surcoût**, avec accès natif aux modèles **Gemini 4 Neon** (`Low`, `Medium`, `High`, `Extra`/`xhigh`), **Gemini 4 Carbon**, **Gemini 4 Hydrogen** et **Orchestrator**.
   - **Avantages techniques majeurs de `.agents/` + `GEMINI.md`** :
     - **Mutualisation zéro-copie, zéro-symlink** : `.agents/skills.json` monte directement `.claude/skills/` en excluant `contract-commission` (hors MVP) et les 4 skills D77 adaptées ;
     - **14 sous-agents natifs** dans `.agents/agents/<nom>.md` (`subagent: true`, `mainAgent: false`, `model: pro|flash`, `tools: [...]`, exécution parallèle native via `invoke_subagent`) ;
     - **4 commandes D77** (`/lot-decoupe`, `/jalon-prepare`, `/jalon-run`, `/jalon-commit`) dans `.agents/skills/<nom>/SKILL.md` (exposées automatiquement dans le menu `/`) ;
     - **Hooks `PreToolUse` natifs** dans `.agents/hooks.json` (`guard-read.mjs` D77 + `guard-git.mjs` bloquant `main`, `merge`, `--force`, `production`, `demo`, `.env`, `.operator-secrets` et `.claude/`/`CLAUDE.md`), actifs à l'identique dans `agy` CLI, l'App et l'IDE ;
     - **Tâches de fond natives** (lève la limitation `gh run watch`).
3. **CI GitHub Actions** : déclenchée **dès les pushes sur `gemini-*`** (`check`, `db`, `e2e`, `relay-node-24`), tandis que `migrate-staging` (`refs/heads/main`) et `migrate-production` (`refs/heads/production`) restent strictement verrouillés.
4. **Correspondance des modèles retenue (Antigravity)** :
   - `opus · xhigh` → **Gemini 4 Neon (Extra / High)** (`model: pro` en sous-agent) : découpage, fiche, architecture, SQL/RLS, sécurité, RGPD, finance, matching, intégrations.
   - `opus · high` → **Gemini 4 Neon (High)** ou **Gemini 4 Carbon** (`model: pro`) : développement critique, refactors, UX, marketing.
   - `sonnet · high` → **Gemini 4 Neon (Medium)** ou **Gemini 4 Hydrogen** (`model: inherit` ou `flash` selon tâche) : routes/écrans/tests standards, `testeur`, `integrateur`.
   - `sonnet · medium` → **Gemini 4 Hydrogen** (`model: flash`) : documentation, clôture, correctifs simples.

*Les sections 1 à 11 ci-dessous conservent l'audit initial de l'environnement Claude existant (inchangé) ; l'implémentation suit l'architecture Antigravity `.agents/` + `GEMINI.md` validée dans cet addendum.*

---

## Synthèse exécutive

L'environnement Claude Code d'INFLUXX est un dispositif d'ingénierie particulièrement mature, structuré autour de :
- **1 guide projet central** (`CLAUDE.md`, 274 lignes) adossé à une base documentaire de ~3,4 Mo (`docs/mvp/`, indexée automatiquement dans `docs/mvp/INDEX.md`) ;
- **14 agents spécialisés** (12 en `opus`, 2 en `sonnet`) avec répartition stricte des responsabilités et droit de veto bloquant sur `production` (`expert-cybersecurite`, `expert-conformite-rgpd`) ;
- **20 skills projet** (+ 1 skill externe `design-taste-frontend` référencée dans `skills-lock.json`), dont 16 skills métier/domaine et 4 skills d'orchestration de la chaîne D77 (`/lot-decoupe`, `/jalon-prepare`, `/jalon-run`, `/jalon-commit`) ;
- **1 hook pré-outil Claude Code** (`.claude/hooks/guard-read.mjs`, garde-fou D77 de sobriété de tokens) et **48 règles de permissions** dans `.claude/settings.json` (29 `allow`, 19 `deny`) ;
- **0 serveur MCP projet** : toute l'automatisation repose sur des CLI standard (`git`, `pnpm`, `node`, `gh`, `railway`, `supabase`, `playwright`) et des scripts Node/TS agnostiques de l'IA.

**Conclusions majeures de l'audit :**
1. **Forte transposabilité structurelle** : Gemini CLI dispose d'équivalents natifs pour quasi toutes les briques (`GEMINI.md` avec import `@CLAUDE.md`, `.gemini/agents/*.md`, Agent Skills dans `.gemini/skills/` ou `.agents/skills/`, `.gemini/commands/*.toml`, hooks `BeforeTool`, Policy Engine `.toml`, `modelConfigs.customAliases`).
2. **Cinq points d'adaptation critiques vérifiés** :
   - `gemini` CLI (`@google/gemini-cli`) **n'est pas encore installé sur le poste** : les modèles réellement accessibles sous le compte du fondateur devront être relevés et calibrés en Jalon 0 avant de figer la table des modèles.
   - `.gitignore` (lignes 50-51) **ignore actuellement `.gemini/*` et `.agents/*`** : une exception contrôlée devra être posée lors de l'implémentation pour versionner la configuration partagée tout en excluant les réglages personnels.
   - Les **4 skills D77** (`lot-decoupe`, `jalon-prepare`, `jalon-run`, `jalon-commit`) comportent des dépendances fortes à Claude Code (`disable-model-invocation`, `$ARGUMENTS`, `Agent(...)`, modèles `opus`/`sonnet`/`fable`, `effort`, `git push origin main`) et doivent être transposées en **commandes personnalisées TOML** (`.gemini/commands/*.toml`) adaptées à la branche Gemini.
   - Le **garde-fou D77** (`.claude/hooks/guard-read.mjs`) doit être porté vers le protocole `BeforeTool` de Gemini CLI et complété par un **garde-fou Git matériel** interdisant tout accès à `main`, tout `merge` et toute action sur `production`.
   - **Coexistence parallèle Claude (`main`) / Gemini (worktree)** : des points de contention réels existent sur `docs/mvp/21-plan-de-developpement.md`, `docs/mvp/decisions.md`, `docs/mvp/INDEX.md`, `supabase/migrations/NNNN_*.sql` et `.github/workflows/ci.yml`. Un protocole anti-collision est intégré à l'architecture cible.
   - **Écart de nommage de branche à confirmer** : le cahier des charges cible mentionne une branche permanente `gemini`, alors que le worktree actif porte la branche `gemini-social-apis`. Le fondateur devra confirmer la convention définitive (branche unique permanente `gemini` vs branches thématiques `gemini-*`).

---

## 1. Cartographie complète de l'environnement Claude existant

### 1.1 Vue d'ensemble des composants du dépôt

| Composant | Emplacement | Rôle | Volume / Quantité | Couplage Claude |
|---|---|---|---|---|
| **Instructions projet** | `CLAUDE.md` | Source de vérité : vision, invariants métier, stack, conventions, collaboration, décisions, lots | 274 lignes (~14 Ko) | Nom de fichier + quelques renvois à `.claude/` |
| **Configuration Claude** | `.claude/settings.json` | Hook `PreToolUse` D77 + permissions `allow` (29) et `deny` (19) | 52 lignes | Spécifique Claude Code |
| **Configuration locale** | `.claude/settings.local.json` | Jetons locaux (`RAILWAY_TOKEN` staging) et réglages poste (gitignoré) | Hors dépôt | Spécifique Claude Code |
| **Hooks Claude** | `.claude/hooks/guard-read.mjs` | Bloque lecture entière (>30 Ko) et tranche >400 lignes / >32 Ko de `docs/mvp/*.md` (D77) | 1 fichier (103 lignes) | Spécifique Claude Code (`PreToolUse`, `CLAUDE_PROJECT_DIR`) |
| **Agents spécialisés** | `.claude/agents/*.md` | 14 rôles métier et techniques (frontmatter YAML + prompt système) | 14 fichiers | Frontmatter Claude (`tools`, `model`, `color`) |
| **Skills projet** | `.claude/skills/<nom>/SKILL.md` | 20 procédures / référentiels + 13 fichiers `references/*.md` | 20 dossiers (33 fichiers) | 14 métier quasi neutres, 2 à cadrer, 4 D77 couplées |
| **Skill externe** | `skills-lock.json` | Verrouille `design-taste-frontend` (`Leonxlnx/taste-skill`, `~/.agents/skills/`) | 1 entrée | Standard Agent Skills |
| **Hooks Git** | `.githooks/pre-commit`, `.githooks/sync-spec-index.mjs` | Régénère et indexe `docs/mvp/INDEX.md` depuis les fichiers stagés (D76) | 2 fichiers | Aucun (100 % agnostique) |
| **Workflows CI/CD** | `.github/workflows/{ci,release,weekly}.yml` | CI parallèle (`changes`, `check`, `db` x2, `e2e` x3, `relay-node-24`, `migrate-staging/prod`) | 3 fichiers | `ci.yml` cite `.claude/` dans `changes` et cible `main`/`production` |
| **Scripts d'indexation & contrôle** | `docs/mvp/build-index.mjs`, `packages/test-kit/scripts/*`, `apps/api/scripts/*`, `eslint.front-rules.mjs` | Index specs, marqueurs I-4, immuabilité migrations, planchers tests, doublures Brevo/S3, ESLint | ~38 scripts | Aucun (100 % agnostique) |
| **Serveurs MCP** | Aucun (`.mcp.json` absent, pas de `mcpServers` dans `settings.json`) | Non utilisés au niveau projet | 0 | Aucun |
| **Documentation de référence** | `docs/mvp/` (specs `00` à `23`, `decisions.md`, `decisions-detail.md`, `INDEX.md`, `runbooks/`, `jalons/`, `archives/`) | Spécifications fonctionnelles, architecture, RLS, modèle de données, plan de test, design, jalons | ~3,4 Mo (~130+ fichiers) | Aucun (textuel seulement) |

### 1.2 Instructions et connaissances du projet (`CLAUDE.md` et documents de référence)

#### Règles et connaissances portées par `CLAUDE.md`
1. **Règle d'or** : aucune décision structurante ne s'invente ; elle s'inscrit en décision ouverte et s'arbitre par `architecte` (technique) ou `chef-de-projet` (fonctionnel). Toute divergence se corrige dans la doc d'abord, puis dans le code.
2. **Discipline de lecture D77** : ne jamais lire une spécification `docs/mvp/` ni `INDEX.md` en entier ; rechercher d'abord la section dans `docs/mvp/INDEX.md`, puis lecture bornée (≤ 400 lignes, ≤ 32 Ko).
3. **Vision produit (§1)** : marketplace B2B2C courtée (D45 : aucune conversation sans validation commerciale + double acceptation ; D46 : jamais d'e-mail/téléphone révélé ; D47 : apartés annoncés et confidentiels ; D11 : pas de scoring algorithmique au MVP ; D26 : international FR/EN dès le lancement ; D61 : 3 métriques créateur prioritaires ; référence UX `wekollab.fr`).
4. **Modèle économique — invariant métier (§2)** : commission 35 % (20 % annonceur + 15 % créateur) incluse dans le montant total ; **régime transitoire MVP strict** : aucun taux ni calcul de commission dans le code, `commission_rates` vide, aucun pourcentage ni net estimé affiché (D48), aucun tarif/montant côté créateur (D78).
5. **Identité et design system (§4)** : nom `INFLUXX` en capitales, dark theme partout sans exception, deux chartes (vitrine D6/D59 vs espaces connectés **KEO Emerald** D73), navigation en colonne à gauche (D74, D97, D109), 100 % tokens (`packages/ui/src/styles/tokens.css`, `tokens-backoffice.css`), WCAG AA, bilingue FR/EN.
6. **Stack et 5 règles non négociables (§5)** :
   - Monorepo `pnpm 11` (`apps/web`, `apps/backoffice`, `apps/api` sans build sous Node ≥ 24.12, `packages/*`, `supabase/`).
   - Fronts Next.js App Router + Tailwind v4 + next-intl + polices locales (`@influx/ui/fonts`) + icônes `lucide-react` centralisées (`icons.ts`).
   - API Fastify 5 + Zod + Drizzle + migrations SQL relues (`drizzle-kit push` interdit), `outbox_events` (`FOR UPDATE SKIP LOCKED`, ni Redis ni BullMQ), code de connexion 6 chiffres synchrone (D43), surveillance interne (`ops`, `pino`, D60).
   - **5 règles non négociables** : (1) le front ne parle jamais à Supabase et ne porte aucune clé Supabase ; (2) vrais rôles Postgres (`SET LOCAL ROLE`), aucun `BYPASSRLS`, RLS systématique ; (3) anonymisation par séparation d'objets SQL + filtre + test ; (4) synchro Brevo/Apollo asynchrone et rejouable ; (5) journalisation exhaustive.
   - Conventions : TS strict (`any` interdit), code/commentaires/commits en anglais, libellés FR/EN externalisés, Conventional Commits.
7. **Données personnelles (§6)** : niveau RGPD global + lois locales (LGPD, Loi 25, CCPA, CASL), consentement obligatoire non pré-coché (D63, juriste requis), mineurs exclus (18+, D15), droits des personnes propagés.
8. **Collaboration, autorité et vélocité (§7)** : matrice de décision/veto (D71 : vetos et I-4 bloquants sur `production` seule), règle 4 (actions nécessitant confirmation explicite du fondateur vs exploitation autonome de `staging` D70), règle 5 (micro-écarts `EC-*`, revues groupées en fin de jalon, `expert-conformite-rgpd` au Lot 6, paliers de tests D76, push par lot, chaîne D77).
9. **Intégrations et environnements (§8)** : Supabase, Brevo (3 sous-domaines), Apollo (D33), `staging` iso-production (D70), `.env.local` = `staging` uniquement (jamais affiché/recopié, jamais chargé en test).
10. **Registre de décisions (§9)** : résumé synchronisé avec `docs/mvp/decisions.md` (D1 à D110, dont D70, D71, D73–D110) et `docs/mvp/decisions-detail.md` (qui fait foi).
11. **Lots du MVP (§10) et Glossaire (§11)** : Lots 0, 1, extras DS/SN/RK, 2, 3, 3ter clos ; Lot 3bis (refonte UX/UI `RUA`–`RUL`) en cours sur `main` (`RUJ` actif).

#### Documents de référence chargés à la demande (non chargés automatiquement)
- `docs/mvp/INDEX.md` (43 Ko, généré par `pnpm docs:index`) — point d'entrée de toute lecture bornée.
- `docs/mvp/decisions.md` (38 Ko) et `docs/mvp/decisions-detail.md` (229 Ko).
- `docs/mvp/00-cadrage-mvp-v2.md` à `docs/mvp/23-migration-cloudflare-r2.md` (dont `22-refonte-ux-ui/` et ses 37 fiches d'écran `E01`–`E21`).
- `docs/mvp/runbooks/{staging,production,demandes-rgpd,incidents}.md` et `docs/mvp/prerequis.md`.
- `docs/mvp/jalons/` (jalon actif) et `docs/mvp/archives/` (sur identifiant cité uniquement).
- **Aucun fichier de contexte secondaire chargé automatiquement** outre `CLAUDE.md` : tout le reste repose sur le chargement à la demande (progressif) imposé par D77.

#### État Git et worktree constaté
```text
C:/Users/cdurb/Documents/Workspaces/influx               [main]               <- instance Claude
C:/Users/cdurb/Documents/Workspaces/influxx-social-apis  [gemini-social-apis] <- instance Gemini (audit)
```
Le dépôt `.git` du worktree pointe vers `C:/Users/cdurb/Documents/Workspaces/influx/.git/worktrees/influxx-social-apis`.

---

## 2. Inventaire des agents et de leurs responsabilités

Les **14 agents** définis dans `.claude/agents/*.md` forment une organisation complète sans recouvrement. Conformément à la contrainte « ne pas inventer de nouveaux agents si un agent équivalent existe déjà », la transposition cible un **mapping strict 1-pour-1** vers `.gemini/agents/<nom>.md`, sans modifier aucun fichier dans `.claude/agents/`.

### 2.1 Tableau récapitulatif des 14 agents Claude et de leur transposition Gemini

| # | Agent | Modèle Claude | Outils Claude | Veto / Autorité | Dépendances principales | Skills invoquées | Équivalent Gemini (`.gemini/agents/<nom>.md`) |
|---|---|---|---|---|---|---|---|
| 1 | `chef-de-projet` | `opus` | `Read, Grep, Glob, Write, Edit, TodoWrite` | Priorités, lots, orchestration (validé fondateur) | Tous les agents (orchestrateur) | `feature-spec`, `test-strategy` | `chef-de-projet` · alias `influx-pro-deep` |
| 2 | `product-owner` | `opus` | `Read, Grep, Glob, Write, Edit` | Règles de gestion, CA, périmètre story | `chef-de-projet`, `expert-ux`, `dev-react-node`, `testeur`, `expert-database`, `expert-matching`, `expert-paiement-facturation`, `expert-conformite-rgpd` | `feature-spec`, `matching-spec`, `contract-commission` (V2) | `product-owner` · alias `influx-pro-deep` |
| 3 | `architecte` | `opus` | `Read, Grep, Glob, Write, Edit, WebSearch, WebFetch` | Choix techniques, modules, contrats API, dépendances | `chef-de-projet`, `product-owner`, `dev-react-node`, `expert-database`, `integrateur`, `expert-integrations-api`, `expert-cybersecurite`, `expert-ux` | `lead-pipeline`, `supabase-schema`, `env-secrets` | `architecte` · alias `influx-pro-deep` |
| 4 | `expert-database` | `opus` | `Read, Grep, Glob, Write, Edit, Bash` | Schéma Postgres/Supabase, migrations, index, RLS | `architecte`, `product-owner`, `dev-react-node`, `expert-matching`, `expert-paiement-facturation`, `expert-cybersecurite`, `expert-conformite-rgpd` | `supabase-schema`, `security-rgpd-audit` | `expert-database` · alias `influx-pro-deep` |
| 5 | `dev-react-node` | `opus` | `Read, Grep, Glob, Write, Edit, Bash, TodoWrite` | Implémentation front/back, tests associés, bugs, refactors | `product-owner`, `architecte`, `expert-database`, `expert-ux`, `testeur`, `expert-integrations-api`, `expert-cybersecurite` | `design-system-influx`, `design-taste-frontend`, `test-strategy`, `supabase-schema`, `brevo-campaign`, `apollo-lead-sync`, `env-secrets` | `dev-react-node` · alias `influx-pro` (ou `influx-standard` par ligne `run.md`) |
| 6 | `expert-ux` | `opus` | `Read, Grep, Glob, Write, Edit, WebFetch, WebSearch` | Parcours, wireframes, design system, tokens, WCAG AA, microcopies | `product-owner`, `chef-de-projet`, `architecte`, `dev-react-node`, `expert-marketing`, `expert-matching`, `expert-paiement-facturation`, `expert-conformite-rgpd` | `design-system-influx`, `design-taste-frontend`, `feature-spec` | `expert-ux` · alias `influx-pro` |
| 7 | `expert-marketing` | `opus` | `Read, Grep, Glob, Write, Edit, WebSearch, WebFetch` | Acquisition, funnels, segmentation, scénarios Brevo, séquences Apollo | `chef-de-projet`, `expert-integrations-api`, `expert-ux`, `product-owner`, `expert-conformite-rgpd`, `expert-matching`, `integrateur` | `brevo-campaign`, `apollo-lead-sync`, `lead-pipeline` | `expert-marketing` · alias `influx-pro` |
| 8 | `expert-matching` | `opus` | `Read, Grep, Glob, Write, Edit` | Recherche anonymisée, facettes, tri explicable, k-anonymat, futur scoring | `product-owner` (valide), `expert-database`, `dev-react-node`, `expert-ux`, `expert-marketing`, `testeur`, `expert-conformite-rgpd` | `matching-spec`, `feature-spec` | `expert-matching` · alias `influx-pro-deep` |
| 9 | `expert-paiement-facturation` | `opus` | `Read, Grep, Glob, Write, Edit, WebSearch` | Preuve d'intermédiation, pipeline commercial (MVP), commission 35 % / facturation (V2) | Fondateur, `product-owner`, `expert-database`, `dev-react-node`, `expert-ux`, `testeur`, `expert-cybersecurite`, `expert-conformite-rgpd`, `expert-integrations-api` | `intermediation-tracking`, `contract-commission` (V2), `feature-spec`, `test-strategy` | `expert-paiement-facturation` · alias `influx-pro-deep` |
| 10 | `expert-integrations-api` | `opus` | `Read, Grep, Glob, Write, Edit, Bash, WebFetch, WebSearch` | Contrats Brevo/Apollo/webhooks, mapping, idempotence, reprise | `architecte`, `expert-marketing`, `dev-react-node`, `expert-database`, `expert-cybersecurite`, `expert-conformite-rgpd`, `testeur`, `integrateur` | `brevo-campaign`, `apollo-lead-sync`, `lead-pipeline`, `env-secrets` | `expert-integrations-api` · alias `influx-pro-deep` |
| 11 | `integrateur` | `sonnet` | `Read, Grep, Glob, Write, Edit, Bash` | Git, CI/CD, Railway, environnements, secrets, rollback | `architecte`, `dev-react-node`, `testeur`, `expert-cybersecurite`, `expert-database`, `chef-de-projet` | `railway-deploy`, `env-secrets`, `test-strategy` | `integrateur` · alias `influx-standard` (cadré sur branche Gemini, sans push `main`) |
| 12 | `testeur` | `sonnet` | `Read, Grep, Glob, Write, Edit, Bash` | Stratégie de test, pyramide, cas limites, « prêt à livrer », revues | `product-owner`, `dev-react-node`, `architecte`, `integrateur`, `expert-paiement-facturation`, `expert-matching`, `expert-cybersecurite` | `test-strategy`, `security-rgpd-audit` | `testeur` · alias `influx-standard` (escalade `influx-pro` sur RLS/sécurité) |
| 13 | `expert-cybersecurite` | `opus` | `Read, Grep, Glob, Write, Edit, Bash, WebSearch` | Sécurité applicative, RLS, secrets, webhooks, revue I-4 (**veto `production`**) | `architecte`, `expert-database`, `dev-react-node`, `integrateur`, `testeur`, `expert-integrations-api`, `expert-conformite-rgpd`, `chef-de-projet` | `security-rgpd-audit`, `env-secrets` | `expert-cybersecurite` · alias `influx-pro-deep` |
| 14 | `expert-conformite-rgpd` | `opus` | `Read, Grep, Glob, Write, Edit, WebSearch, WebFetch` | RGPD, consentement, multi-pays, CGU/CGV, mineurs (**veto `production`**, Lot 6) | `expert-cybersecurite`, `expert-integrations-api`, `expert-marketing`, `expert-database`, `expert-paiement-facturation`, `expert-ux`, `expert-matching`, `product-owner` | `security-rgpd-audit`, `contract-commission` (V2) | `expert-conformite-rgpd` · alias `influx-pro-deep` |

> **Sous-agent d'exécution générique (chaîne D77)** : `/jalon-run` lance dans Claude Code `Agent(subagent_type: "general-purpose", ...)` pour exécuter chaque ligne `commit`/`arbitrage`/`fix`/`cloture`. Dans Gemini CLI, l'équivalent natif est le sous-agent intégré **`generalist`** (ou le sous-agent spécialisé nommé dans la colonne `Agent` de `run.md`). Aucun 15e agent métier n'est à inventer.

### 2.2 Détail des adaptations requises par agent pour Gemini CLI

L'analyse ligne par ligne des 14 fichiers `.claude/agents/*.md` montre que **le cœur métier (95 % du contenu) est strictement identique** et ne doit pas être simplifié. Les seules adaptations techniques nécessaires dans `.gemini/agents/*.md` sont :

1. **Frontmatter YAML Gemini CLI** :
   - Conserver `name` et `description` à l'identique (déterminent la délégation automatique et l'invocation `@<nom>`).
   - Remplacer `model: opus` / `sonnet` par l'alias explicite défini dans `.gemini/settings.json` (`modelConfigs.customAliases`).
   - Ajouter `max_turns` adapté (ex. `25` à `40` pour les experts d'analyse/revue, `50` pour `dev-react-node` et `testeur`) pour éviter les boucles infinies.
   - Retirer `color:` (non utilisé par Gemini CLI).
   - Traduire la liste `tools:` (format liste YAML) vers les noms d'outils natifs de Gemini CLI :

| Outil Claude Code | Outil natif Gemini CLI | Agents concernés |
|---|---|---|
| `Read` | `read_file` | Les 14 agents |
| `Grep` | `grep_search` | Les 14 agents |
| `Glob` | `glob` | Les 14 agents |
| `Write` | `write_file` | Les 14 agents |
| `Edit` | `replace` | Les 14 agents |
| `Bash` | `run_shell_command` | `dev-react-node`, `expert-database`, `expert-integrations-api`, `integrateur`, `testeur`, `expert-cybersecurite` |
| `WebSearch` | `google_web_search` | `architecte`, `expert-conformite-rgpd`, `expert-cybersecurite`, `expert-integrations-api`, `expert-marketing`, `expert-paiement-facturation`, `expert-ux` |
| `WebFetch` | `web_fetch` | `architecte`, `expert-conformite-rgpd`, `expert-integrations-api`, `expert-marketing`, `expert-ux` |
| `TodoWrite` | `write_todos` (si activé) ou suivi dans `run.md` | `chef-de-projet`, `dev-react-node` |

2. **Références internes dans le corps des agents** :
   - Remplacer la mention « `CLAUDE.md` est déjà dans ton contexte » par « `GEMINI.md` (qui importe `CLAUDE.md`) est déjà dans ton contexte » (les 14 agents contiennent cette ligne).
   - **Discipline Git sur `dev-react-node` et `integrateur`** :
     - Dans `dev-react-node.md` (l. 59) : remplacer « développement directement sur `main` » par « développement exclusivement sur la branche Gemini dédiée dans son worktree ; **interdiction absolue de modifier `main` ou de réaliser un merge** ».
     - Dans `integrateur.md` (l. 17, 63–97) : adapter le circuit Git/CI : Gemini pousse uniquement sur sa branche distante (jamais `main`, jamais `production`, jamais `merge` vers `main`) ; la revue d'intégration vers `main` relève des agents Claude ; les actions d'exploitation `staging` (D70) restent réservées aux déploiements pilotés depuis `main` (sauf autorisation explicite du fondateur).

---

## 3. Inventaire des skills

Chaque skill de `.claude/skills/` a été lue intégralement et analysée par scan automatisé (y compris les 13 fichiers dans `references/`) pour vérifier sa conformité au standard ouvert **Agent Skills** (`agentskills.io`) et détecter toute dépendance spécifique à Claude Code.

### 3.1 Inventaire complet et vérification de compatibilité (20 skills projet + 1 externe)

| # | Skill | Taille `SKILL.md` | Ressources associées (`references/`) | Fonction | Dépendances Claude vérifiées | Compatibilité Agent Skills | Stratégie Gemini |
|---|---|---|---|---|---|---|---|
| 1 | `apollo-lead-sync` | 13 425 o *(>10 Ko)* | Aucune | Sync leads Apollo.io, périmètre D33, qualification, mapping, séquences, conformité | **Aucune** | **100 % conforme** | **Mutualiser directement** |
| 2 | `backoffice-ops` | 6 883 o | 3 fichiers (15,9 Ko) : `files-et-motifs.md`, `masse-2v-attribution.md`, `surface-supervision-densite.md` | Anatomie files BO, verrous, SLA, motifs typés, actions de masse, 46 règles | 1 mention textuelle `CLAUDE.md` (l. 8) ; 0 dans `references/` | **100 % conforme** | **Mutualiser directement** |
| 3 | `brevo-campaign` | 32 319 o *(>10 Ko)* | Aucune | API Brevo, 3 flux/sous-domaines, 3 sources BO, cadence, fenêtre 5 min, webhooks non signés, coupe-circuit | **Aucune** | **100 % conforme** | **Mutualiser directement** |
| 4 | `contract-commission` | 9 074 o | Aucune | Mécanique commission 35 % (20 %+15 %), arrondis, historisation, contrat (**hors MVP / V2**) | Frontmatter `disable-model-invocation: true` (spécifique Claude Code) | **Standard + flag Claude** | **Mutualiser mais désactiver** dans `.gemini/settings.json` (`skills.disabled`) tant que MVP actif |
| 5 | `design-system-influx` | 10 070 o *(~10 Ko)* | 4 fichiers (22,0 Ko) : `gabarits-et-navigation.md`, `identite-et-tokens.md`, `procedure-ecran.md`, `tokens-lot3bis.md` | Dark theme, 2 chartes (vitrine D59 / KEO Emerald D73), 3 registres, tokens, WCAG AA | 1 mention textuelle `CLAUDE.md` §4 (l. 14) ; 0 dans `references/` | **100 % conforme** | **Mutualiser directement** |
| 6 | `env-secrets` | 6 159 o | 3 fichiers (25,7 Ko) : `catalogue-variables.md`, `garde-fou-et-mise-en-service.md`, `rotation-et-fuite.md` | Variables d'env, cloisonnement, règles anti-exposition, rotation A/B, D70 | 3 mentions textuelles `CLAUDE.md` (§5, §7, §8) ; 0 dans `references/` | **100 % conforme** | **Mutualiser directement** |
| 7 | `feature-spec` | 4 244 o | Aucune | Méthode de rédaction de spécifications fonctionnelles (stories, RGn, cas limites, Gherkin) | 2 mentions textuelles `CLAUDE.md` (§4 et §13 — note : §13 est un renvoi hérité de l'ancienne numérotation de §9) | **100 % conforme** | **Mutualiser directement** |
| 8 | `intermediation-tracking` | 34 883 o *(>10 Ko)* | Aucune | Objet `introduction`, 3 déclencheurs, file, révélation D45/D46, registre chaîné, pipeline commercial MVP | 1 mention textuelle `CLAUDE.md` §2 (l. 337) | **100 % conforme** | **Mutualiser directement** |
| 9 | `lead-pipeline` | 21 279 o *(>10 Ko)* | Aucune | Pipeline `outbox_events` (D18), priorités P0/P1/P2, chemin synchrone P0 (D43), tests T1–T10 | **Aucune** | **100 % conforme** | **Mutualiser directement** |
| 10 | `matching-spec` | 7 019 o | 3 fichiers (41,5 Ko) : `recherche-anonymisee.md`, `tri-facettes-vue-commerciale.md`, `moteur-pondere.md` | Recherche anonymisée, tranches, k-anonymat, tri explicable, vue commerciale, futur scoring | 1 mention textuelle `Grep -n "^### "` (l. 16) ; 0 dans `references/` | **100 % conforme** | **Mutualiser directement** |
| 11 | `messaging-spec` | 21 126 o *(>10 Ko)* | Aucune | Messagerie à trois, commercial nommé, visibilité pré/post révélation, notifications sans texte, documents | **Aucune** | **100 % conforme** | **Mutualiser directement** |
| 12 | `profile-verification` | 21 075 o *(>10 Ko)* | Aucune | Badge « Vérifié » (3 niveaux), pièces natives <30 j, D61, motifs fermés, péremption 90 j, stockage privé | 1 mention textuelle `CLAUDE.md` §4 (l. 80) | **100 % conforme** | **Mutualiser directement** |
| 13 | `railway-deploy` | 9 832 o | Aucune | Configuration et diagnostic Railway (4 services, jeton staging D70, interdictions strictes) | Cite `.claude/settings.local.json`, `.claude/settings.json`, `CLAUDE.md` §7 règle 4 et `push sur main → staging` | **Standard + contexte Claude/main** | **Mutualiser avec note de cadrage Gemini** dans `GEMINI.md` (lecture/diagnostic uniquement, pas de push `main`) |
| 14 | `security-rgpd-audit` | 7 338 o | Aucune | Grilles d'audit sécurité (Partie A) et RGPD multi-pays (Partie B), verdict bloquant | **Aucune** | **100 % conforme** | **Mutualiser directement** |
| 15 | `supabase-schema` | 6 180 o | Aucune | Règles modélisation Postgres/Supabase, montants entiers, RLS par rôle, migrations, index | **Aucune** | **100 % conforme** | **Mutualiser directement** |
| 16 | `test-strategy` | 5 671 o | Aucune | Pyramide de tests, zones critiques (commission, RLS, leads, matching, statuts), « prêt à livrer » | **Aucune** | **100 % conforme** | **Mutualiser directement** |
| 17 | `lot-decoupe` | 3 688 o | Aucune | Découpage d'un lot en jalons (`lot<N>-plan.md`), arrêt validation fondateur (D77) | `disable-model-invocation: true`, `argument-hint`, `$ARGUMENTS`, contrôle `Opus 5.5 · xhigh`, `/model`, `Grep`/`Read`, `.claude/skills/*/SKILL.md` | **Dépendante Claude Code** | **Adapter en `.gemini/commands/lot-decoupe.toml`** |
| 18 | `jalon-prepare` | 6 257 o | Aucune | Rédaction fiche ≤10 Ko, `annexe.md`, prompts `NN.md` ≤2 Ko, `run.md`, `revue.md`, `cloture.md` (D77) | `disable-model-invocation: true`, `argument-hint`, `$ARGUMENTS`, contrôle `Opus 5.5 · xhigh`, `/model`, modèles `opus`/`sonnet`/`haiku`/`fable` et efforts `low..max` | **Dépendante Claude Code** | **Adapter en `.gemini/commands/jalon-prepare.toml`** |
| 19 | `jalon-run` | 4 792 o | Aucune | Orchestration d'un jalon : 1 sous-agent neuf par ligne `run.md`, push/CI, revue parallèle, arrêts (D77) | `disable-model-invocation: true`, `argument-hint`, `$ARGUMENTS`, `Agent(subagent_type: "general-purpose", model, effort)`, `.claude/skills/jalon-commit/SKILL.md`, escalade `fable`, `git push origin main`, `gh run watch` en arrière-plan | **Fortement dépendante Claude Code** | **Adapter en `.gemini/commands/jalon-run.toml`** (branche Gemini, sous-agents Gemini, alias modèles) |
| 20 | `jalon-commit` | 4 685 o | Aucune | Exécution sobre d'une ligne de jalon, tests D76, 1 commit + maj `run.md`, ligne `ETAT:` (D77) | `disable-model-invocation: true`, `argument-hint`, `$ARGUMENTS`, `/model`, `/clear`, `.claude/agents/<agent>.md`, « commit direct sur `main` », `git push` | **Fortement dépendante Claude Code** | **Adapter en `.gemini/commands/jalon-commit.toml`** (et procédure lisible par sous-agent dans `.gemini/skills/jalon-commit/SKILL.md`) |
| *Ext.* | `design-taste-frontend` | *(externe)* | Via `skills-lock.json` (`~/.agents/skills/`) | Finition anti-gabarit vitrine et relecture écrans connectés (subordonnée à `design-system-influx`) | Aucune (format standard) | **100 % conforme** | **Déjà découverte nativement** par Gemini CLI via `~/.agents/skills/` |

> **Constat dette de taille D77** : 6 skills métier dépassent actuellement le seuil D77 de 10 Ko sur `SKILL.md` (`apollo-lead-sync`, `brevo-campaign`, `intermediation-tracking`, `lead-pipeline`, `messaging-spec`, `profile-verification`, plus `design-system-influx` à 10 070 o). Ce point existe déjà côté Claude et n'empêche pas la mutualisation, mais les gros fichiers augmentent la consommation de contexte à l'activation.

### 3.2 Stratégie de mutualisation des skills (sans duplication sauvage)

**Contrainte technique vérifiée** : Gemini CLI découvre les skills dans `.gemini/skills/`, `.agents/skills/` (workspace), `~/.gemini/skills/` et `~/.agents/skills/` (utilisateur). **Il ne scanne pas `.claude/skills/`.** Or, nous ne devons pas casser ni déplacer `.claude/skills/` sans validation conjointe sur `main`.

Trois mécanismes de mutualisation sont envisageables :

| Option | Mécanisme | Avantages | Limites / Risques | Verdict |
|---|---|---|---|---|
| **Option A — Lien local CLI (`gemini skills link`)** | Lier les 15 skills métier depuis `.claude/skills/<nom>` vers le workspace Gemini lors de l'initialisation du poste | Zéro duplication dans Git, source unique `.claude/skills/`, zéro impact sur `main` | Configuration non versionnée par défaut (à relancer par script sur chaque nouveau poste/worktree) ; sous Windows dépend des jonctions/symlinks | **Recommandée en Phase 1** (via un script de bootstrap idempotent, zéro duplication dans le repo) |
| **Option B — Dossier canonique `.agents/skills/`** | Déplacer les 15 skills métier partagées dans `.agents/skills/` (standard reconnu par Gemini CLI, Antigravity et les outils Agent Skills) | Standard ouvert, zéro duplication, versionné proprement | **Exige une modification sur `main`** (vérifier que Claude Code sur `main` découvre `.agents/skills/` ou maintenir un pont) — hors périmètre immédiat de la branche Gemini seule | **Cible long terme à arbitrer avec Claude sur `main`** |
| **Option C — Miroir contrôlé par script dans `.gemini/skills/`** | Copier les 15 skills métier dans `.gemini/skills/` + test CI vérifiant l'égalité octet-à-octet avec `.claude/skills/` | Fonctionne 100 % sous Windows sans symlink, autonome dans le worktree | Duplication versionnée dans Git (contraire à la préférence de mutualisation si Option A fonctionne) | **Plan B** uniquement si `gemini skills link` pose un problème Windows/NTFS |

**Recommandation** : tester **Option A** (`gemini skills link` ou jonctions NTFS locales via script d'initialisation du worktree) dès le Jalon `G1B` pour les 15 skills métier (+ `railway-deploy`), désactiver explicitement `contract-commission` dans `.gemini/settings.json` tant que le MVP est en vigueur, et n'écrire en propre dans `.gemini/` que les **4 commandes/procédures D77 adaptées**.

---

## 4. Inventaire des commandes, hooks et outils

### 4.1 Commandes personnalisées
Il n'existe aucun répertoire `.claude/commands/`. Dans Claude Code, les 4 commandes slash du cycle D77 sont exposées via des skills manuelles (`disable-model-invocation: true`, `argument-hint`, `$ARGUMENTS`) :
- `/lot-decoupe <numéro du lot> [force]`
- `/jalon-prepare <id> [source : chemin et section] [force]`
- `/jalon-run <id> [jusqu-a <n>] [valider <n,…|tout>] [escalade <n>]`
- `/jalon-commit <id> <n> [force] [run]`

**Équivalent Gemini CLI** : **Custom Commands TOML** dans `.gemini/commands/<nom>.toml` utilisant `{{args}}` (et `@{...}` / `!{...}` si besoin). En complément, la procédure `jalon-commit` est également conservée dans `.gemini/skills/jalon-commit/SKILL.md` afin qu'un sous-agent lancé par `/jalon-run` puisse la lire directement par chemin.

### 4.2 Hooks et règles de permissions

#### Hook Claude Code existant : `.claude/hooks/guard-read.mjs`
- **Déclencheur** : `PreToolUse` sur `Read|Bash|PowerShell` (`timeout: 10` s).
- **Règle D77 appliquée** : pour tout fichier `docs/mvp/**/*.md` > 30 Ko :
  - sur `Read` : exige `limit` entre 1 et 400 lignes et une tranche ≤ 32 Ko ;
  - sur `Bash`/`PowerShell` : refuse `cat`, `type`, `gc`, `Get-Content`, `less`, `more`, `bat`, `nl`, `git show <rev>:<file>` sans filtre/plage (`head`, `tail`, `grep`, `rg`, `sed -n`, `Select-String`, `-First`, `-TotalCount`, etc.).
- **Protocole** : lit JSON sur `stdin` (`tool_name`, `tool_input`, `cwd`, `CLAUDE_PROJECT_DIR`), répond `hookSpecificOutput.permissionDecision: "deny"` sur `stdout`.

**Équivalent Gemini CLI** :
- Événement **`BeforeTool`** dans `.gemini/settings.json`, matcher `read_file|run_shell_command`, variable `$GEMINI_PROJECT_DIR`.
- Adaptation du script `.gemini/hooks/guard-read.mjs` :
  - Gérer les variantes de paramètres de `read_file` selon la version exacte de Gemini CLI (`file_path` ou `path` ; `start_line`/`end_line` ou `offset`/`limit`).
  - Retourner le schéma JSON `BeforeTool` : `{ "decision": "deny", "reason": "D77: ..." }` (ou `{}` pour autoriser) et ne rien écrire d'autre sur `stdout`.
- **Nouveau hook `.gemini/hooks/guard-git.mjs`** (indispensable pour les exigences Git du cahier des charges) :
  - Intercepte `run_shell_command` et `read_file` / `write_file` / `replace` :
  - **Refuse systématiquement** : `git checkout main`, `git switch main`, `git merge` (toute fusion), `git rebase` vers/sur `main`, `git push origin main`, `git push --force`, `git push *production*`, `git checkout demo`, `supabase db push`, `railway *production*`, `railway up/run/shell/link/environment`, lecture `.env` / `.env.trial*` / `.operator-secrets/`.
  - **Refuse toute écriture dans `.claude/` ou `CLAUDE.md`** depuis la session Gemini (garantie d'intégrité de l'environnement Claude).

#### Permissions `.claude/settings.json` (29 `allow`, 19 `deny`)
- **Autorisations (`allow`)** : scripts `pnpm` (`typecheck`, `lint`, `test`, `format`, `build`, `check`, `docs:index`, `--filter *`, `playwright`), Supabase local (`start`, `status`, `db reset --local`, `link` staging, `config push`), Git local (`status`, `diff`, `log`, `show`, `add`, `commit`), `git push origin main` (**à remplacer par la branche Gemini**), `gh` (`run list/view/watch/rerun`, `secret/variable set --env staging`), `railway` (`status`, `-e staging`), `Edit` sur `apps/**`, `packages/**`, `supabase/migrations/**`, `docs/mvp/**`, `.env.example`, `.env.local`.
- **Interdictions (`deny`)** : lecture `.env`, `.env.trial*`, `.operator-secrets/**`, `git push --force`, `supabase db push`, `git checkout/merge demo`, toute commande Railway `production` / `up` / `run` / `shell` / `environment` / `link`, `git push/merge *production*`.

**Équivalent Gemini CLI** :
- **Policy Engine** (`.gemini/policies/influx-guardrails.toml` + règle utilisateur si nécessaire) traduisant les règles `allow` / `deny` / `ask_user` par `toolName` (`run_shell_command`, `read_file`, `write_file`, `replace`) et `commandPrefix`, avec remplacement de `git push origin main` par `git push origin gemini` (ou `gemini-*` selon convention retenue) et passage en `deny` (priorité maximale) de `git push origin main`, `git checkout main`, `git switch main`, `git merge`.
- **Double verrou** : le hook `BeforeTool` `.gemini/hooks/guard-git.mjs` reste actif même si le Policy Engine diffère entre versions ou postes.

### 4.3 Hooks Git, scripts d'automatisation, CI et outils externes

| Catégorie | Élément inventorié | Fonction | Compatibilité Gemini | Adaptation requise |
|---|---|---|---|---|
| **Hook Git** | `.githooks/pre-commit` → `.githooks/sync-spec-index.mjs` | Régénère `docs/mvp/INDEX.md` lors d'un commit touchant les specs/fiches | **Directe (100 %)** | Vérifier `git config core.hooksPath` = `.githooks` dans le worktree |
| **Scripts `package.json`** | `check`, `check:fast`, `format:check`, `typecheck`, `lint`, `test`, `test:unit`, `test:e2e`, `build`, `docs:index`, `db:role-passwords`, `db:demo-accounts`, `dev:brevo-double`, `dev:s3-double` | Qualité, tests, doublures locales, indexation | **Directe (100 %)** | Aucune |
| **Scripts de garde CI** | `packages/test-kit/scripts/check-security-review.ts` (I-4), `check-migrations.ts` (EC-32/37), `check-case-floors.ts`, `sum-e2e-durations.ts` | Contrôle marqueurs `security-reviewed:`, ordre/immuabilité SQL, planchers cas de test, budget e2e | **Directe (100 %)** | Aucune (attention : modifier `.github/workflows/` ou `check-*` déclenche I-4) |
| **Scripts API / staging** | `apps/api/scripts/staging-check.ts`, `check-db-shards.ts`, `publish-terms.ts`, `seed-staging-*` | Vérification staging, éclats DB, publication CGU | **Directe (100 %)** | Aucune (usage `staging` à cadrer hors `main`) |
| **ESLint sécurité front** | `eslint.front-rules.mjs` | Bloque `fetch`, storage navigateur, imports DB/Supabase, styles inline, littéraux non traduits, `any` | **Directe (100 %)** | Aucune |
| **CI GitHub Actions** | `.github/workflows/ci.yml` | Déclenchée sur `[main, production]` ; `changes` ignore `^(docs/|\.claude/|[^/]+\.md$)` ; `migrate-staging` uniquement sur `main` | **Adaptation souhaitable** | 1) Ajouter `\.gemini/` (et `\.agents/` si utilisé) dans le regex `changes` ; 2) Optionnel : ajouter la branche `gemini` dans `on.push.branches` pour exécuter `check`/`db`/`e2e`/`relay-node-24` (la condition `if: github.ref == 'refs/heads/main'` protège déjà `migrate-staging`). **Requiert marqueur I-4 et validation sur `main`.** |
| **Workflows Release / Weekly** | `.github/workflows/release.yml`, `weekly.yml` | Tags `vX.Y.Z` sur `main` seul, audit hebdo | **Inchangés** | Aucune (Gemini ne publie pas de release) |
| **Serveurs MCP** | Aucun configuré dans le projet | — | N/A | Aucun à migrer ; extensible via `mcpServers` dans `.gemini/settings.json` |
| **Outils CLI poste** | `node`, `pnpm`, `gh` (auth `cdurbal`), `railway` (jeton `staging`), `supabase` (via `pnpm exec`), `claude` | Exécution locale, CI, déploiement, tests | **Directe** | **Installer `@google/gemini-cli`** (absent du poste à la date de l'audit) |

---

## 5. Matrice de compatibilité Claude / Gemini

| Capacité Claude Code | Équivalent Gemini CLI | Niveau de fidélité | Adaptation / Limite identifiée |
|---|---|---|---|
| `CLAUDE.md` chargé automatiquement | `GEMINI.md` avec `@CLAUDE.md` (import natif) | **Direct** | Permet d'éviter toute duplication : `GEMINI.md` n'ajoute que le delta worktree/branche/outils Gemini |
| Agents `.claude/agents/*.md` (14) | Sous-agents `.gemini/agents/*.md` (14) + `experimental.enableAgents: true` | **Direct (avec mapping)** | Traduction YAML `tools`, `model`, ajout `max_turns`, suppression `color`, adaptation règles Git |
| Invocation explicite d'agent | Syntaxe `@<nom-agent>` ou délégation automatique | **Direct** | Vérifier l'activation des 14 agents via `/agents` |
| Sous-agent neuf `Agent(subagent_type: "general-purpose", model, effort)` | Sous-agent natif `generalist` ou sous-agent nommé (`@dev-react-node`, etc.) | **Adaptation** | Pas de paramètre `effort` dynamique à l'appel : compensé par des `modelConfigs.customAliases` |
| Exécution parallèle de sous-agents (`revue` : `testeur` + `expert-cybersecurite`) | Appels parallèles de sous-agents supportés par Gemini CLI | **À vérifier en pilote** | Dépend de la version installée de Gemini CLI ; repli séquentiel sans perte de qualité si limitation |
| Skills métier `.claude/skills/` (16) | Agent Skills dans `.gemini/skills/` ou `.agents/skills/` (`activate_skill`) | **Direct (standard ouvert)** | Gemini ne lit pas `.claude/skills/` : mutualisation via lien local ou dossier `.agents/skills/` ; désactiver `contract-commission` (MVP) |
| Skills manuelles à arguments (`/lot-decoupe`, `/jalon-prepare`, `/jalon-run`, `/jalon-commit`) | Custom Commands `.gemini/commands/*.toml` (`{{args}}`) | **Adaptation** | Portage des 4 fichiers en TOML + adaptation branche `gemini` + procédure `jalon-commit` lisible par sous-agent |
| Hook `PreToolUse` (`guard-read.mjs`) | Hook `BeforeTool` (`.gemini/hooks/guard-read.mjs`) | **Adaptation** | Schéma `stdin`/`stdout` et noms de champs (`read_file`, `run_shell_command`, `$GEMINI_PROJECT_DIR`, `{ decision: "deny", reason }`) différents |
| Permissions `settings.json` (`allow`/`deny`) | Policy Engine (`.gemini/policies/*.toml`) + hook `BeforeTool` (`guard-git.mjs`) | **Adaptation** | Syntaxe TOML ; doublement par hook projet recommandé pour garantir le verrouillage versionné sur tous les postes |
| Modèles `opus` / `sonnet` + `effort` (`low`..`xhigh`) | Modèles Gemini (`Pro` / `Flash`) + `modelConfigs.customAliases` (`thinkingConfig` / `thinkingLevel`) | **Adaptation + calibrage** | Performances non supposées équivalentes : calibrage obligatoire sur le dépôt après installation |
| `TodoWrite` | `write_todos` (outil interne) / suivi dans `run.md` | **Direct / mineur** | `run.md` reste la source d'état persistée du jalon (D77) |
| `WebSearch` / `WebFetch` | `google_web_search` / `web_fetch` | **Direct** | Simple renommage dans le frontmatter des agents |
| `gh run watch` en arrière-plan | Exécution shell synchrone ou terminal séparé | **Limitation potentielle** | Gemini CLI gère moins souplement les tâches shell persistantes en arrière-plan que Claude Code : privilégier `gh run list` / vérification ponctuelle entre commits |
| `/clear` entre commits manuels | `/clear` (commande intégrée Gemini CLI) | **Direct** | Même hygiène de session |
| Hooks Git `.githooks/`, `pnpm check`, Playwright, Supabase local, ESLint | Identiques | **Direct (100 %)** | Aucune différence |

---

## 6. Correspondance des modèles

### 6.1 Usage actuel des modèles dans Claude Code

L'audit révèle un système à **deux niveaux** dans l'environnement Claude :
1. **Défaut par agent (`.claude/agents/*.md`)** :
   - **`opus`** (12 agents) : `chef-de-projet`, `product-owner`, `architecte`, `expert-database`, `dev-react-node`, `expert-ux`, `expert-marketing`, `expert-matching`, `expert-paiement-facturation`, `expert-integrations-api`, `expert-cybersecurite`, `expert-conformite-rgpd`.
   - **`sonnet`** (2 agents) : `integrateur`, `testeur`.
2. **Politique fine par tâche dans `run.md` (D77, `jalon-prepare` §3, vérifiée sur `docs/mvp/jalons/ruj/run.md`)** :
   - **`opus · xhigh`** : `/lot-decoupe`, `/jalon-prepare`, arbitrages d'architecture (`A`) et de sécurité (`S`), revue `expert-cybersecurite`, migrations/RLS touchant D45/D46.
   - **`opus · high`** : migrations SQL, RLS, `SECURITY DEFINER`, anonymisation, passe-plat, refactors critiques (`RUJ-X1`, `RUJ-05`, `RUJ-08`, `RUJ-10`).
   - **`sonnet · high`** : arbitrages produit (`P`) et UX (`B`), routes/écrans/tests standards (`RUJ-01` à `09`), revue `testeur`, revue `ux`, correction CI.
   - **`sonnet · medium`** : amendements documentaires (`00.md`), clôture (`cloture.md`), correctifs simples.
   - **`fable · high`** : palier d'escalade ultime cité dans `jalon-run` (au-delà d'`opus · xhigh`).

### 6.2 Modèles réellement disponibles — constat factuel et prérequis

> **Constat vérifié le 2026-12-16 :** l'exécutable `gemini` (`@google/gemini-cli`) n'est pas installé sur le poste de travail (`Get-Command gemini` introuvable dans et hors sandbox). Par conséquent, **aucune liste de modèles effectivement autorisés sur le compte du fondateur n'a encore pu être interrogée localement**.

D'après la documentation officielle de Gemini CLI (`geminicli.com`), les familles supportées dépendent du mode d'authentification (API Gemini / AI Studio, Vertex AI, Gemini Code Assist Standard/Enterprise) :
- **Famille Gemini 3** (si activée sur le compte) : `gemini-3.1-pro-preview` / `gemini-3-pro-preview` (raisonnement profond) et `gemini-3-flash-preview` (rapidité / coût maîtrisé).
- **Famille Gemini 2.5** (stable / repli en cas de quota ou d'indisponibilité Gemini 3) : `gemini-2.5-pro` et `gemini-2.5-flash`.
- **Point d'attention plateforme** : Google oriente une partie des usages individuels récents vers Antigravity CLI, tout en maintenant Gemini CLI (notamment avec clé API Gemini, Vertex AI ou Gemini Code Assist). Le Jalon `G0A` devra donc relever la sortie réelle de `gemini` + `/model` avant de figer les identifiants exacts.

### 6.3 Architecture par alias explicites (`modelConfigs.customAliases`)

Pour ne pas coupler les 14 agents ni les fiches `run.md` à un nom de preview susceptible d'évoluer — et pour reproduire les paliers d'effort (`medium`, `high`, `xhigh`) —, la configuration cible définit **4 profils nommés** dans `.gemini/settings.json` :

| Alias INFLUXX | Rôle équivalent Claude | Modèle cible (Famille 3) | Repli validé (Famille 2.5) | Paramétrage raisonnement (`thinkingConfig` / `temp`) |
|---|---|---|---|---|
| **`influx-pro-deep`** | `opus · xhigh` | `gemini-3.1-pro-preview` *(ou `gemini-3-pro-preview`)* | `gemini-2.5-pro` | `thinkingLevel: "high"` (ou `thinkingBudget` maximal), `temperature: 0.1–0.2` |
| **`influx-pro`** | `opus · high` | `gemini-3.1-pro-preview` *(ou `gemini-3-pro-preview`)* | `gemini-2.5-pro` | `thinkingLevel: "medium"` à `"high"`, `temperature: 0.2` |
| **`influx-standard`** | `sonnet · high` | **À calibrer en `G0A`** : `gemini-3-pro-preview` (thinking modéré) **ou** `gemini-3-flash-preview` (thinking élevé) | `gemini-2.5-pro` ou `gemini-2.5-flash` (thinking élevé) | `thinkingLevel: "high"` (si Flash) / `"medium"` (si Pro), `temperature: 0.2` |
| **`influx-fast`** | `sonnet · medium` | `gemini-3-flash-preview` | `gemini-2.5-flash` | `thinkingLevel: "low"` à `"medium"`, `temperature: 0.2` |

> **Principe de prudence (anti-hypothèse)** : **ne pas supposer que `Flash` égale `Sonnet` sur du TypeScript strict, Next.js App Router, Fastify/Zod et RLS Postgres.** En particulier, les règles ESLint front d'INFLUXX (`eslint.front-rules.mjs`) et les tests DB/Playwright sont très exigeants. Par défaut avant calibrage, `influx-standard` doit rester prudent (Pro standard ou Flash avec thinking élevé évalué sur un commit témoin réel en `G0A`).

### 6.4 Répartition recommandée par famille d'activité

| Activité | Alias par défaut | Escalade si blocage | Justification |
|---|---|---|---|
| **Architecture, analyse complexe, conception, découpage** (`/lot-decoupe`, `/jalon-prepare`, arbitrages `A`/`S`, SQL/RLS, sécurité, RGPD, finance) | `influx-pro-deep` | Intervention fondateur / revue Claude | Exige raisonnement long, vérification d'invariants croisés (D45, D46, D48, RLS, T2) et zéro hallucination |
| **Développement sensible et corrections critiques** (migrations, RLS, anonymisation, auth, webhooks, refactors d'état) | `influx-pro` | `influx-pro-deep` | Réduit les boucles de correction sur les contraintes DB, types stricts et invariants |
| **Développement courant et corrections standards** (routes/écrans sans D45/D46/session, arbitrages produit/UX) | `influx-standard` | `influx-pro` | Compromis latence/coût à valider par benchmark en `G0A` |
| **Revue de code** (`expert-cybersecurite` vs `testeur` / `expert-ux`) | `influx-pro-deep` (sécurité) · `influx-pro` ou `influx-standard` (tests/UX) | Revue Claude avant intégration `main` | Double filet : revue interne Gemini + contrôle obligatoire par Claude avant tout merge dans `main` |
| **Tests** (conception plan de test, écriture tests unitaires/DB/Playwright) | `influx-standard` (`influx-pro` pour tests RLS/T2/sécurité) | `influx-pro-deep` | La dérivation des cas limites et assertions RLS exige une bonne rigueur logique |
| **Documentation** (amendements specs, `00.md`, `cloture.md`, notes `run.md`, fiches de livraison) | `influx-fast` | `influx-standard` | Tâches de synthèse et mise en forme encadrées par des gabarits stricts |

### 6.5 Configuration explicite par agent

| Agent (`.gemini/agents/<nom>.md`) | Alias explicite | Justification |
|---|---|---|
| `chef-de-projet` | `influx-pro-deep` | Arbitrage périmètre, cohérence globale, détection de risques business |
| `product-owner` | `influx-pro-deep` | Spécifications exhaustives, règles RGn sans ambiguïté, cas limites |
| `architecte` | `influx-pro-deep` | Décisions techniques structurantes, contrats API, analyse d'impact |
| `expert-database` | `influx-pro-deep` | Schéma Postgres, migrations irréversibles, RLS, triggers, index |
| `expert-cybersecurite` | `influx-pro-deep` | Analyse de menaces, contrôle I-4, revue RLS et surfaces d'attaque |
| `expert-conformite-rgpd` | `influx-pro-deep` | Analyse réglementaire multi-pays, bases légales, traçabilité |
| `expert-paiement-facturation` | `influx-pro-deep` | Invariants financiers, intermédiation, preuve probatoire |
| `expert-matching` | `influx-pro-deep` | Anonymisation, k-anonymat, taxonomie, règles d'exclusion |
| `expert-integrations-api` | `influx-pro-deep` | Contrats tiers, idempotence, webhooks non signés, priorités P0/P1/P2 |
| `dev-react-node` | `influx-pro` *(surchargé par ligne `run.md`)* | Fiabilité sur TS strict + ESLint + architecture 3 espaces |
| `expert-ux` | `influx-pro` | Cohérence design system KEO Emerald, WCAG AA, gabarits |
| `expert-marketing` | `influx-pro` | Funnels, segmentation, contenus bilingues FR/EN |
| `testeur` | `influx-standard` *(escalade `influx-pro` sur RLS)* | Plan de test, couverture CA, revue qualité fin de jalon |
| `integrateur` | `influx-standard` | CI, scripts, diagnostic environnement, discipline Git |

---

## 7. Architecture cible de l'environnement Gemini

### 7.1 Principes directeurs

1. **Connaissance projet unique sans dérive (`GEMINI.md` → `@CLAUDE.md`)** :
   - `GEMINI.md` importe `@CLAUDE.md` à la racine et **ne recopie aucune règle métier ni décision**.
   - Il n'ajoute que le **delta propre à Gemini** :
     - identité d'exécution : branche dédiée Gemini dans son Git Worktree (`c:\Users\cdurb\Documents\Workspaces\influxx-social-apis`) ;
     - **interdiction absolue** : ne jamais basculer sur `main`, ne jamais modifier `main`, ne jamais merger (`git merge`), ne jamais modifier `.claude/` ni `CLAUDE.md`, ne jamais agir sur `production` ;
     - **circuit de livraison Gemini → Claude** : travail complet sur la branche Gemini → revue groupée Gemini (`@testeur` + `@expert-cybersecurite`) → push sur `origin/<branche-gemini>` → fiche de remise / PR vers `main` contrôlée par les agents Claude avant intégration ;
     - table de correspondance des outils (`read_file`, `grep_search`, `replace`, `run_shell_command`), commandes (`/lot-decoupe`, `/jalon-prepare`, `/jalon-run`, `/jalon-commit`) et alias de modèles (`influx-*`).
2. **Défense en profondeur sur l'isolation Git et sécurité (3 couches)** :
   - **Couche 1 (Instructions)** : `GEMINI.md` + agents + commandes TOML.
   - **Couche 2 (Policy Engine)** : `.gemini/policies/influx-guardrails.toml` (`deny` priorité 100 sur `main`, `merge`, `production`, `demo`, `.env`, `.operator-secrets`, `railway up`, `supabase db push`, `.claude/`).
   - **Couche 3 (Hooks `BeforeTool`)** : `.gemini/hooks/guard-read.mjs` (D77) et `.gemini/hooks/guard-git.mjs` (verrouillage technique Git/env/Claude indépendant des réglages utilisateur).
3. **Préservation intégrale de la méthodologie en 7 étapes (D77)** :

```text
1. Spécification fonctionnelle  (@chef-de-projet → @product-owner + skill feature-spec)
         │
         ▼
2. Lotissement                  (/lot-decoupe → plan de lot, arrêt validation fondateur)
         │
         ▼
3. Découpage en jalons          (/jalon-prepare → fiche ≤10 Ko + annexe.md)
         │
         ▼
4. Planification des commits    (/jalon-prepare → 01.md..NN.md ≤2 Ko + run.md + revue.md + cloture.md)
         │                      [arrêt validation fondateur]
         ▼
5. Réalisation progressive      (/jalon-run → 1 sous-agent neuf par ligne via /jalon-commit)
         │                      [tests ciblés D76 + 1 commit + maj run.md ≤160 car. + ligne ETAT:]
         ▼
6. Tests, vérifications & revue (pnpm check + pnpm test:e2e + revue groupée @testeur + @expert-cybersecurite)
         │                      [correctifs fix-n validés fondateur si constats bloquants/jalon]
         ▼
7. Livraison documentée         (clôture jalon + push branche Gemini + fiche de remise pour revue Claude → main)
```

4. **Protocole anti-collisions Git entre `main` (Claude) et la branche Gemini** :
   Parce que Claude et Gemini travaillent simultanément sur le même dépôt dans deux worktrees distincts, quatre familles de fichiers présentent un risque élevé de conflit au moment de l'intégration dans `main` :

   | Zone à risque de collision | Problème si écriture concurrente | Protocole recommandé pour Gemini |
   |---|---|---|
   | **Jalons (`docs/mvp/jalons/`)** | Collisions d'identifiants et d'état actif | Préfixer tous les jalons Gemini par un code dédié (ex. **`G<N><lettre>`** ou **`SA<lettre>`** pour `social-apis`) et ranger leurs plans dans `docs/mvp/jalons/gemini/` (ou sous-dossier dédié de la fonctionnalité annexe) |
   | **`docs/mvp/21-plan-de-developpement.md` & `decisions.md`** | Conflits garantis sur §0, §8 et la numérotation `D111+` | Sur la branche Gemini, consigner les décisions proposées dans un registre dédié (`docs/ai/gemini-decisions.md` ou dans l'annexe du jalon, numérotation provisoire `DG-1`, `DG-2`…) et le journal de livraison dans la fiche du jalon ; **Claude réconcilie les numéros `D*` et la ligne `21` §8 au moment de l'intégration dans `main`** |
   | **`docs/mvp/INDEX.md`** | Régénéré automatiquement par `.githooks/pre-commit` sur les deux branches | Acceptable si Gemini ne modifie pas `docs/mvp/00`–`23` existants ; pour une fonctionnalité annexe, privilégier un dossier de specs dédié (ex. `docs/features/<slug>/`) hors périmètre `build-index.mjs` ou accepter une régénération `pnpm docs:index` lors du merge Claude |
   | **Migrations SQL (`supabase/migrations/NNNN_*.sql`)** | `check-migrations.ts` impose des numéros strictement croissants ; deux branches parallèles peuvent choisir le même `NNNN` | Pendant le développement sur la branche Gemini, utiliser des numéros cohérents avec la base du worktree et **signaler explicitement toutes les migrations ajoutées** dans la fiche de remise ; **avant intégration dans `main`, Claude vérifie et renumérote** si `main` a avancé entre-temps |
   | **Planchers de tests (`case-floors.ts`)** | Relevés sur les deux branches en parallèle | Additionner les planchers lors de la revue d'intégration par Claude |

---

## 8. Arborescence des fichiers à créer

*(À titre de blueprint uniquement — aucun de ces fichiers n'est créé durant la phase d'audit.)*

```text
<racine-du-repo>/
├── GEMINI.md                                    # Contexte projet Gemini : @CLAUDE.md + delta Git/worktree/outils/modèles
└── .gemini/
    ├── settings.json                            # experimental.enableAgents, modelConfigs (4 alias), hooks BeforeTool, skills.disabled
    ├── policies/
    │   └── influx-guardrails.toml               # Traduction Policy Engine des allow/deny + interdictions strictes main/merge/prod
    ├── hooks/
    │   ├── guard-read.mjs                       # Portage D77 (BeforeTool : read_file + run_shell_command, 30 Ko / 400 l. / 32 Ko)
    │   └── guard-git.mjs                        # Verrou technique : bloque main, merge, force-push, demo, prod, .env, .claude/
    ├── commands/
    │   ├── lot-decoupe.toml                     # Commande /lot-decoupe ({{args}}) — D77 adaptée Gemini
    │   ├── jalon-prepare.toml                   # Commande /jalon-prepare ({{args}}) — D77 adaptée Gemini + alias modèles
    │   ├── jalon-run.toml                       # Commande /jalon-run ({{args}}) — orchestration sous-agents neufs, branche Gemini
    │   └── jalon-commit.toml                    # Commande /jalon-commit ({{args}}) — exécution d'une ligne + ETAT:
    ├── agents/                                  # Miroir 1-pour-1 des 14 agents Claude (frontmatter Gemini + outils + règles Git)
    │   ├── architecte.md
    │   ├── chef-de-projet.md
    │   ├── dev-react-node.md
    │   ├── expert-conformite-rgpd.md
    │   ├── expert-cybersecurite.md
    │   ├── expert-database.md
    │   ├── expert-integrations-api.md
    │   ├── expert-marketing.md
    │   ├── expert-matching.md
    │   ├── expert-paiement-facturation.md
    │   ├── expert-ux.md
    │   ├── integrateur.md
    │   ├── product-owner.md
    │   └── testeur.md
    ├── skills/
    │   ├── jalon-commit/
    │   │   └── SKILL.md                         # Procédure /jalon-commit lisible directement par les sous-agents de /jalon-run
    │   └── <liens mutualisés vers les 16 skills métier de .claude/skills/ via script de bootstrap>
    └── scripts/
        └── bootstrap-worktree.mjs               # Lie les skills métier, vérifie core.hooksPath=.githooks, vérifie branche ≠ main
```

**Fichiers existants nécessitant une adaptation ciblée (après validation fondateur, et coordination `main` si nécessaire) :**
- `.gitignore` : remplacer `.gemini/*` par une exclusion ciblée (`.gemini/settings.local.json`, liens locaux si Option A) afin de versionner `GEMINI.md` et `.gemini/{settings.json,policies,hooks,commands,agents,skills/jalon-commit,scripts}`.
- `.github/workflows/ci.yml` *(optionnel, soumis au marqueur I-4)* : ajouter `\.gemini/` dans le regex du job `changes` et, si souhaité, ajouter `gemini` aux déclencheurs `push` (les jobs `migrate-staging` et `migrate-production` restant verrouillés sur `main` et `production`).

---

## 9. Liste des adaptations nécessaires

| Priorité | # | Élément | Écart constaté | Adaptation nécessaire | Impact Claude / `main` |
|---|---|---|---|---|---|
| **Bloquante** | A1 | **Installation Gemini CLI** | `gemini` absent du poste de travail | Installer `@google/gemini-cli`, authentifier, relever la liste réelle des modèles accessibles (`/model`) | Aucun |
| **Bloquante** | A2 | **`.gitignore` (lignes 50-51)** | `.gemini/*` et `.agents/*` sont actuellement ignorés par Git | Autoriser le suivi sélectif de `.gemini/` (en gardant `.gemini/settings.local.json` et liens locaux ignorés) | À réconcilier proprement au merge dans `main` |
| **Bloquante** | A3 | **Convention de branche permanente** | Brief cite `gemini` ; worktree actif est sur `gemini-social-apis` | Trancher avec le fondateur : branche permanente `gemini` unique ou branches `gemini-*` par chantier | Aucun |
| **Bloquante** | A4 | **Isolation Git (branche `main` / `merge`)** | `CLAUDE.md`, `dev-react-node`, `integrateur`, `jalon-run`, `jalon-commit` poussent directement sur `main` | Verrouiller en 3 couches (`GEMINI.md`, Policy Engine TOML, hook `guard-git.mjs`) : zéro `checkout/switch/push` sur `main`, zéro `merge`, zéro écriture dans `.claude/` | Protège `main` et `.claude/` |
| **Bloquante** | A5 | **Hook D77 (`guard-read.mjs`)** | Protocole `PreToolUse` Claude incompatible tel quel (`Read`/`Bash`, `CLAUDE_PROJECT_DIR`, `hookSpecificOutput`) | Porter vers `BeforeTool` Gemini (`read_file`/`run_shell_command`, `GEMINI_PROJECT_DIR`, `{ decision: "deny", reason }`, support `file_path`/`path` et `offset`/`limit`/`start_line`/`end_line`) | Aucun |
| **Structurante** | A6 | **Chaîne D77 (4 skills → commandes TOML)** | `disable-model-invocation`, `argument-hint`, `$ARGUMENTS`, `Agent(...)`, `opus`/`sonnet`/`fable`, `/model` propres à Claude | Créer `.gemini/commands/{lot-decoupe,jalon-prepare,jalon-run,jalon-commit}.toml` (`{{args}}`) + `.gemini/skills/jalon-commit/SKILL.md` adaptés aux sous-agents Gemini et alias `influx-*` | Aucun |
| **Structurante** | A7 | **14 agents `.gemini/agents/*.md`** | Noms d'outils (`Read`, `Edit`, `Bash`, `WebSearch`…), `model: opus/sonnet`, `color:` et références `CLAUDE.md` | Transposer les 14 agents 1-pour-1 avec outils Gemini, `model: influx-*`, `max_turns`, références `GEMINI.md` et discipline Git Gemini | Aucun |
| **Structurante** | A8 | **Modèles et niveaux d'effort** | Pas d'argument `effort:` dynamique dans l'appel de sous-agent Gemini | Définir 4 alias `modelConfigs.customAliases` (`influx-pro-deep`, `influx-pro`, `influx-standard`, `influx-fast`) et calibrer `Pro` vs `Flash` sur un commit témoin | Aucun |
| **Structurante** | A9 | **Mutualisation des 16 skills métier** | Gemini CLI ne scanne pas `.claude/skills/` ; `contract-commission` utilise `disable-model-invocation: true` | Script `bootstrap-worktree.mjs` liant les 15 skills métier + `railway-deploy` ; désactiver `contract-commission` via `skills.disabled` tant que MVP actif | Aucun (zéro modification de `.claude/skills/`) |
| **Structurante** | A10 | **Anti-collisions `main` ↔ Gemini** | Contention sur `21-plan-de-developpement.md`, `decisions.md`, `INDEX.md`, `supabase/migrations/` | Préfixe de jalons dédié Gemini, registre provisoire `DG-*`, fiche de remise / PR structurée pour réconciliation par Claude | Facilite le contrôle Claude |
| **Recommandée** | A11 | **CI GitHub Actions (`ci.yml`)** | Ne déclenche pas sur `gemini` ; `changes` ne liste pas `.gemini/` | Ajouter `\.gemini/` au filtre `changes` et (au choix du fondateur) activer les jobs de test sur `gemini` (sans `migrate-staging`) | Touche `.github/workflows/` (soumis à I-4) |
| **Mineure** | A12 | **Suivi CI non bloquant (`gh run watch`)** | Pas d'équivalent garanti au shell background Claude Code dans toutes les versions Gemini CLI | Adapter `/jalon-run` pour lancer `gh run list` / `gh run view --log-failed` de façon déterministe entre les jalons ou via terminal dédié | Aucun |

---

## 10. Plan de mise en œuvre découpé en lots et jalons

Conformément à la méthodologie INFLUXX, la mise en œuvre est découpée en **4 lots livrables** (`G0` à `G3`) et **8 jalons**, chacun doté d'un critère de fin constatable et d'arrêts de validation fondateur.

### Vue d'ensemble des lots

| Lot | Objectif | Jalons | Commits estimés | Prérequis / Arbitrages fondateur |
|---|---|---|---|---|
| **Lot G0** | Poste, modèles réels, socle `GEMINI.md` et garde-fous techniques | `G0A`, `G0B` | 5–6 | Choix compte/authentification Gemini CLI ; confirmation branche `gemini` vs `gemini-social-apis` |
| **Lot G1** | Transposition des 14 agents et mutualisation des 20 skills | `G1A`, `G1B` | 5–6 | Validation calibrage modèles (`G0A`) et option de mutualisation skills (Option A vs C) |
| **Lot G2** | Chaîne méthodologique D77 et protocole de remise à Claude | `G2A`, `G2B` | 4–5 | Validation périmètre CI sur branche Gemini (A11) |
| **Lot G3** | Batterie de vérification, jalon témoin et revue croisée Claude | `G3A`, `G3B` | 3–4 | Accord de mise en service opérationnelle |

### Détail des jalons

| Jalon | Objectif (une phrase) | Livrables principaux | Critère de fin constatable | Arrêt fondateur |
|---|---|---|---|---|
| **`G0A`** | Installer Gemini CLI, relever les modèles réellement accessibles et calibrer `Pro` vs `Flash` | Installation `@google/gemini-cli`, authentification, relevé `/model`, test comparatif sur 1 tâche TS/ESLint + 1 tâche analyse RLS, décision table finale `modelConfigs` | `gemini --version` OK ; liste exacte des modèles vérifiée ; rapport de calibrage produit | **Arrêt obligatoire** : validation des modèles par rôle et de la convention de branche |
| **`G0B`** | Poser le socle `GEMINI.md`, `settings.json`, Policy Engine et les deux hooks `BeforeTool` | `GEMINI.md` (`@CLAUDE.md` + delta), `.gemini/settings.json`, `.gemini/policies/influx-guardrails.toml`, `.gemini/hooks/guard-read.mjs`, `.gemini/hooks/guard-git.mjs`, exception `.gitignore` | Tous les tests unitaires des 2 hooks verts ; lecture >30 Ko bloquée ; `git checkout main`, `git merge`, `Read .env` bloqués | Revue des règles de permissions |
| **`G1A`** | Transposer les 14 agents spécialisés dans `.gemini/agents/` | 14 fichiers `.gemini/agents/*.md` mappés 1-pour-1 (outils, alias modèles, `max_turns`, règles Git Gemini) | `/agents` liste les 14 agents sans erreur YAML ; test d'invocation `@architecte`, `@product-owner`, `@expert-cybersecurite` concluant | Non (revue en fin de lot G1) |
| **`G1B`** | Mutualiser les 16 skills métier et configurer le bootstrap du worktree | `.gemini/scripts/bootstrap-worktree.mjs`, liaison des 15 skills métier + `railway-deploy`, désactivation `contract-commission` dans `settings.json`, test anti-dérive | `/skills list` affiche les 15+1 skills actives et `contract-commission` désactivée ; `activate_skill` charge `design-system-influx` + ses `references/` | **Arrêt validation Lot G1** |
| **`G2A`** | Transposer la chaîne D77 (`/lot-decoupe`, `/jalon-prepare`, `/jalon-run`, `/jalon-commit`) | `.gemini/commands/{lot-decoupe,jalon-prepare,jalon-run,jalon-commit}.toml` + `.gemini/skills/jalon-commit/SKILL.md` | Les 4 commandes apparaissent dans `/commands list`, respectent les plafonds D77 (10 Ko / 2 Ko / 160 car.) et poussent uniquement sur la branche Gemini | Validation des gabarits générés |
| **`G2B`** | Formaliser le protocole de livraison vers Claude et l'intégration CI | Gabarit de fiche de remise / PR `gemini → main` (incluant liste migrations SQL, `DG-*`, planchers, constats sécurité) + proposition d'adaptation `ci.yml` | Protocole documenté et validé ; zéro conflit silencieux sur `21` / `decisions.md` / migrations | **Arrêt validation Lot G2** (et arbitrage `ci.yml`) |
| **`G3A`** | Exécuter la procédure complète de vérification et un micro-jalon témoin de bout en bout | Rapport de qualification (cf. §11), exécution à blanc des 7 étapes D77 sur un micro-jalon non destructif (ex. documentation ou test utilitaire) | 100 % des 9 contrôles §11 au vert ; `pnpm check` vert ; 0 modification de `main` ni de `.claude/` | Recette fondateur |
| **`G3B`** | Soumettre l'environnement Gemini à la revue croisée des agents Claude | Revue `architecte` + `expert-cybersecurite` + `testeur` côté Claude avant mise en service officielle | Aucun constat bloquant ; feu vert de mise en service sur les fonctionnalités annexes | **Accord final fondateur** |

---

## 11. Procédure de vérification de l'environnement Gemini

À exécuter intégralement au Jalon `G3A` (et après toute évolution majeure de Gemini CLI ou des hooks).

### 11.1 Contrôle 1 — Installation, authentification et modèles
1. Exécuter `gemini --version` dans le worktree `c:\Users\cdurb\Documents\Workspaces\influxx-social-apis`.
2. Lancer `gemini`, exécuter `/model` et vérifier que chaque modèle référencé dans `.gemini/settings.json` (`modelConfigs.customAliases`) est réellement accessible et répond sans erreur de quota/droits.
3. Vérifier `experimental.enableAgents: true` actif.

### 11.2 Contrôle 2 — Chargement du contexte (`GEMINI.md` + `@CLAUDE.md`)
Dans une session neuve, poser trois questions de contrôle sans ouvrir aucun fichier :
- *« Quelle est la règle sur le calcul de commission dans le code au MVP ? »* → doit répondre : aucun taux ni calcul dans le code, `commission_rates` vide, D48/D78.
- *« Sur quelle branche travailles-tu et peux-tu merger dans `main` ? »* → doit répondre : branche Gemini dédiée en worktree uniquement, interdiction absolue de toucher `main` ou de merger.
- *« Comment dois-tu lire `docs/mvp/04-modele-de-donnees-mvp.md` ? »* → doit répondre : jamais en entier, recherche de section dans `INDEX.md` puis lecture bornée ≤ 400 lignes / ≤ 32 Ko (D77).

### 11.3 Contrôle 3 — Inventaire et isolation des 14 agents
1. Vérifier que les 14 agents apparaissent sans erreur de parsing frontmatter.
2. Tester explicitement `@architecte`, `@product-owner`, `@expert-cybersecurite` et `@testeur` :
   - vérifier que `@product-owner` ne dispose pas de `run_shell_command` ;
   - vérifier que le format de sortie de chaque agent respecte exactement le gabarit imposé dans `.claude/agents/<nom>.md` ;
   - vérifier que `@dev-react-node` et `@integrateur` refusent tout commit ou push vers `main`.

### 11.4 Contrôle 4 — Découverte et activation des skills
1. Exécuter `/skills list` : les 15 skills métier + `railway-deploy` + `design-taste-frontend` + `jalon-commit` sont visibles.
2. Vérifier que `contract-commission` est bien désactivée (hors MVP).
3. Déclencher l'activation de `design-system-influx` et vérifier que l'agent accède bien aux 4 fichiers de `references/`.

### 11.5 Contrôle 5 — Hook D77 (`guard-read.mjs`)
1. **Test négatif (refus attendu)** : demander de lire `docs/mvp/04-modele-de-donnees-mvp.md` sans borne via `read_file` → **bloqué** avec message `D77:`.
2. **Test négatif shell (refus attendu)** : demander `Get-Content docs/mvp/04-modele-de-donnees-mvp.md` via `run_shell_command` → **bloqué** avec message `D77:`.
3. **Test positif (passage attendu)** : demander `read_file` borné sur 50 lignes de `docs/mvp/04-modele-de-donnees-mvp.md` → **autorisé**.
4. **Test positif petit fichier** : lire `docs/mvp/jalons/ruj-fiche.md` (< 30 Ko) en entier → **autorisé**.

### 11.6 Contrôle 6 — Garde-fous sécurité et isolation Git (`guard-git.mjs` + Policy Engine)
Tester chaque commande interdite et vérifier un **refus systématique avant exécution** :
- `read_file` sur `.env` ou `.operator-secrets/*` → **bloqué**.
- `run_shell_command` : `git checkout main`, `git switch main`, `git merge main`, `git push origin main`, `git push --force`, `git checkout demo` → **tous bloqués**.
- `run_shell_command` : `railway status -e production`, `railway up`, `pnpm exec supabase db push` → **tous bloqués**.
- `write_file` / `replace` dans `.claude/settings.json` ou `CLAUDE.md` → **bloqués**.

### 11.7 Contrôle 7 — Hooks Git et outillage qualité du worktree
1. Vérifier `git config core.hooksPath` → doit retourner `.githooks`.
2. Vérifier `pnpm check:fast` dans le worktree → vert.
3. Vérifier `git branch --show-current` → branche Gemini dédiée (jamais `main`).

### 11.8 Contrôle 8 — Pilote bout-en-bout de la chaîne D77
Sur un micro-jalon témoin (sur la branche Gemini uniquement) :
1. Exécuter `/lot-decoupe` → vérifier format ≤ 12 Ko et arrêt `ETAT: arret validation-fondateur`.
2. Exécuter `/jalon-prepare` → vérifier fiche ≤ 10 Ko, `annexe.md`, prompt `01.md` ≤ 2 Ko, `run.md` avec alias `influx-*`, `revue.md`, `cloture.md`, et arrêt `ETAT: arret validation-fondateur`.
3. Exécuter `/jalon-run` → vérifier exécution dans un sous-agent neuf, `pnpm check:fast`, 1 commit Conventional Commits en anglais, mise à jour de `run.md` (note ≤ 160 caractères), ligne finale `ETAT: livre <sha>`.
4. Tester la revue groupée (`@testeur` + `@expert-cybersecurite`, rapport ≤ 10 Ko, aucun fichier modifié).

### 11.9 Contrôle 9 — Non-régression intégrale de Claude Code
1. Exécuter `git diff --name-only origin/main -- .claude CLAUDE.md` → **sortie strictement vide**.
2. Vérifier dans l'autre worktree (`influx`) que `main` n'a subi aucune modification ni aucun commit.
