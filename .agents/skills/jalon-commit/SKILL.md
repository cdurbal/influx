---
name: jalon-commit
description: Exécute une ligne d'un jalon INFLUXX préparé par /jalon-prepare (D77, environnement Antigravity/Gemini sur branche gemini-*) — règles de session sobres en tokens, tests D76, un seul commit, ligne ETAT finale. Lancé par /jalon-run dans un sous-agent neuf ou manuellement.
---

# `/jalon-commit` — une ligne de jalon (D77 — environnement Gemini)

Applique cette procédure aux arguments reçus (`<id> <n> [force] [run]` ; `run` = lancé par `/jalon-run` dans un sous-agent neuf).

## 1. La tâche et garde-fous d'entrée

1. **Branche obligatoire** : vérifie `git branch --show-current`. La branche courante **doit** commencer par `gemini-`. Sinon : `ETAT: arret branche — branche courante non préfixée gemini-`.
2. Lis `docs/mvp/jalons/<id>/run.md`, ligne `<n>` : fichier, type, profil modèle, agent. Ligne absente : liste les lignes `à faire`, puis `ETAT: arret argument`.
3. Hors `run` seulement :
   - Vérifie le profil modèle recommandé de la ligne (`pro-deep`, `pro`, `standard`, `fast`) et signale-le s'il diffère.
   - Si la conversation porte déjà un autre commit : recommande une nouvelle session / `/compact`, arrêt sauf `force`.
4. Toujours : **ordre** — chaque ligne au-dessus est `fait` ou `ignoré`, sinon `ETAT: arret ordre <ligne>` sauf `force`.

## 2. Lire

1. `docs/mvp/jalons/<id>-fiche.md` en entier : le contrat. `<id>/annexe.md` : seulement pour les types `revue`, `fix` et `cloture`, ou si le prompt la cite (section citée seulement).
2. `docs/mvp/jalons/<id>/<fichier>`, et les « Notes du commit précédent » si le prompt en porte.
3. Les seules tranches citées : recherche dans `docs/mvp/INDEX.md`, puis `read_file` borné (le hook D77 refuse toute lecture entière d'un document `docs/mvp/` > 30 Ko). `docs/mvp/archives/` : seulement pour un identifiant cité.
4. Code : les fichiers nommés, puis recherche ciblée ; au-delà de 800 lignes, lecture par tranches.
5. La grille de l'agent nommé (`.agents/agents/<agent>.md`), si le prompt la cite (ne jamais modifier `.claude/` ni `CLAUDE.md`).

## 3. Règles de session

- Travaille toi-même, sans lancer de sous-agent.
- Invariants : ceux de la fiche, plus `CLAUDE.md` §2 (aucun taux ni calcul de commission au MVP) et §5 (règles non négociables), plus l'isolation Git `gemini-*` (zéro modification de `main`, zéro `merge`, zéro édition dans `.claude/` ou `CLAUDE.md`). Invariant qui ne tient pas, décision absente, valeur visuelle sans token : `ETAT: arret decision <question>`. Rien ne s'invente.
- Pendant le travail, le seul fichier de test en cours, sortie courte :
  - unitaire : `pnpm --filter <paquet> test -- <fichier> --reporter=dot`
  - base : `pnpm --filter @influx/api test:db -- <fichier> --reporter=dot`
  - e2e : `pnpm --filter @influx/web exec playwright test <spec> --reporter=line`
- Même test rouge après deux corrections : `ETAT: arret echec-repete <cause probable>`.
- Micro-écart sans invariant : le choix le plus sûr, noté `EC-<ID>-<n>-<k>` dans la réponse.
- Planchers (`packages/test-kit/src/case-floors.ts` et équivalents) relevés quand des tests s'ajoutent, jamais baissés ; attendus des tests existants inchangés, sauf si le prompt le demande.

## 4. Avant le commit (`CLAUDE.md` §7 règle 5, D76)

Selon `git diff --cached --name-only` :
- documentation seule (`*.md`, `docs/**`) : rien (le hook `.githooks/pre-commit` régénère `INDEX.md`) ;
- code : `pnpm check:fast` ;
- base touchée (`supabase/**`, repositories, schémas Drizzle, routes/services base, `db-tests/**`) : en plus les `db-tests/` du domaine (**toute la suite base** pour une migration ou une RLS) ;
- écran : en plus sa spec Playwright ;
- nouvelle dépendance : suite complète (`pnpm check` puis `pnpm test:e2e`).

## 5. Le commit (sur branche `gemini-*` uniquement)

- Un seul commit, au titre imposé par la fiche (Conventional Commits en anglais) ; corps en anglais de 2 à 4 lignes.
- Dans le même commit, la ligne `<n>` de `run.md` passe à `fait`, avec l'invariant clé en note (**160 caractères au plus** ; le détail va dans le corps du commit).
- Stager explicitement ses seuls fichiers (`git add <fichiers>`), après vérification `git status --short` ; jamais `git add -A`, jamais `--amend` d'un autre commit, jamais `git merge`.
- Push : en mode `run`, jamais (l'orchestrateur pousse sur `origin/<branche-gemini>`). En mode manuel : par lot de 3 à 4 commits hors `docs`/`test` sur `origin/<branche-gemini>` uniquement (jamais `main`).

Types sans code : `ux` ne commite rien ; `arbitrage` commite son écrit (modèle ou `docs/ai/decisions-gemini.md` en `DG-*`) ; `fondateur` : écris la question exacte, `ETAT: arret fondateur`.

## 6. Réponse finale (15 lignes au plus)

Livré, tests et planchers, `EC`, ce que la ligne suivante doit savoir (3 lignes au plus, sous « Notes pour la suite »). **Dernière ligne, seule :** `ETAT: livre <sha court>` (ou `ETAT: livre aucun-commit`) ou `ETAT: arret <motif> — <détail en une phrase>`. Motifs : `argument`, `branche`, `modele`, `ordre`, `decision`, `invariant`, `echec-repete`, `fondateur`.
