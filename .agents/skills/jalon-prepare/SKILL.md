---
name: jalon-prepare
description: Prépare un jalon INFLUXX (D77, environnement Antigravity/Gemini sur branche gemini-*) — fiche contrat (≤10 Ko), annexe, un prompt par commit (≤2 Ko) et la table d'exécution run.md (ordre, profil modèle, agent, état), puis s'arrête pour la validation du fondateur.
---

# `/jalon-prepare` — fiche, prompts et table d'exécution (D77 — environnement Gemini)

Applique cette procédure au jalon demandé par l'utilisateur (`<id> [source : chemin et section] [force]`).

## 0. Avant de commencer

- **Branche obligatoire** : vérifie que la branche courante commence par `gemini-` (`git branch --show-current`). Sinon : arrêt immédiat (`ETAT: arret branche`).
- **Modèle recommandé : Gemini 4 Neon (High / Extra)** (`pro-deep`). Indique en tête de réponse « Modèle recommandé : Gemini 4 Neon (High / Extra) ».
- Source : la ligne du jalon dans le plan du lot (`docs/mvp/jalons/*-plan.md`), ou la source donnée en argument. Aucune source : arrêt.
- `docs/mvp/jalons/<id>-fiche.md` existe : n'écrase rien, propose les différences, arrêt.

## 1. Lire

La source ; pour chaque commit, les seules tranches utiles (recherche dans `docs/mvp/INDEX.md`, puis `read_file` borné ; le hook D77 refuse le reste) ; dans le code, listing et recherches ciblées pour nommer les fichiers exacts et leur taille. Aucun sous-agent. But : que chaque prompt cite des lignes, pas des documents.

## 2. Écrire

### `docs/mvp/jalons/<id>-fiche.md` — le contrat, **10 Ko au plus**

```markdown
# Jalon <ID> — <titre>
> Source · date · Branche : `<branche-gemini>` · Statut : à valider | ouvert | clos · Annexe : `<id>/annexe.md`
## Objectif et périmètre            (10 lignes au plus ; ce qui ne change pas)
## Invariants                       (liste numérotée, chacun vérifiable en une phrase)
## Lectures                         (fichier, section, lignes ; par commit si elles diffèrent)
## Commits                          | # | Titre imposé (Conventional Commits) | Contenu en une phrase |
```

### `docs/mvp/jalons/<id>/annexe.md` — lue par la revue, la clôture et les seules lignes dont le prompt la cite

```markdown
# Jalon <ID> — annexe
## Tests                            (identifiants, niveau, ce qu'ils prouvent ; planchers ; budget e2e)
## Critère de fin                   (cases, chacune avec la preuve attendue)
## Écarts, décisions ouvertes (`DG-*`), collisions `main`, risques
## Revue                            (rempli par /jalon-run : <ID>T-n, <ID>S-n, une ligne chacun)
```

Le détail d'un commit (tests à écrire, cas limites) va dans son prompt, pas dans la fiche.

### `docs/mvp/jalons/<id>/NN.md` — un prompt par ligne, **2 Ko au plus**

```markdown
# <ID>-<NN> — `<titre imposé>`
Grille `<agent>`. Skill : `<skill>` (seulement si utile).
**Lire :** fiche §… ; `<spec>` §… (l. a à b) ; code : fichiers nommés.
**Livrer :** puces vérifiables.
**Ne pas toucher :** … (toujours hors périmètre : `main`, `.claude/`, `CLAUDE.md`).
**Prouver :** tests par identifiant, planchers, commandes exactes.
**Arrêt si :** conditions propres à ce commit.
```

### Fichiers de fin de jalon

- `revue.md` : une section « Pour `testeur` », une section « Pour `expert-cybersecurite` » (plage, invariants à vérifier, format des constats ; **rapport de 10 Ko au plus**, détail complet — fichier, ligne, scénario, correctif — pour les seuls constats « bloquant » et « jalon », **une ligne** pour « avant production » et « plus tard » ; même règle pour `ux.md`).
- `cloture.md` : cases du critère cochées avec leur preuve, `pnpm check` puis `pnpm test:e2e`, attestation `security-reviewed: <date> covers <sha>…` si la revue est soldée, **fiche de remise vers Claude** basée sur `.agents/templates/livraison-gemini.md` (listant migrations SQL, `DG-*`, deltas de planchers et marqueurs I-4), archivage si le jalon est clos.

### `docs/mvp/jalons/<id>/run.md` — la table d'exécution, seul état du jalon

```markdown
# Exécution du jalon <ID>
| # | Fichier | Type | Modèle | Agent | État | Note |
|---|---|---|---|---|---|---|
| 01 | 01.md | commit | standard | dev-react-node | à faire | |
| R | revue.md | revue | — | testeur + expert-cybersecurite | à faire | |
| C | cloture.md | cloture | fast | testeur | à faire | |
```

**Note : 160 caractères au plus** (l'invariant clé ou la décision, mot pour mot si elle vient du fondateur) ; le détail va dans le message de commit ou dans l'annexe.

Types : `commit`, `arbitrage`, `fondateur`, `ux`, `revue`, `fix`, `cloture`.
États : `à faire`, `fait`, `arrêt`, `à valider`, `ignoré`.
Profils de modèle : `pro-deep`, `pro`, `standard`, `fast`.

## 3. Politique de modèle Antigravity / Gemini (D77, surchargeable ligne par ligne)

| Tâche | Profil `run.md` | Paramètre `Model` (`invoke_subagent`) | Modèle Antigravity cible |
|---|---|---|---|
| Découpage, fiche, arbitrage d'architecture ou de sécurité, revue `expert-cybersecurite` | `pro-deep` | `pro` | Gemini 4 Neon (High / Extra) |
| Migration, RLS, `SECURITY DEFINER`, anonymisation, passe-plat, refactor structurant | `pro` (`pro-deep` si D45/D46) | `pro` | Gemini 4 Neon (High) / Carbon |
| Arbitrage de produit ou d'UX (sans code) | `standard` | `inherit` | Gemini 4 Neon (Medium) |
| Route, écran, test, refactor à comportement constant hors D45/D46/session/consentement | `standard` | `inherit` | Gemini 4 Neon (Medium) |
| Revue `testeur` | `standard` (`pro` si RLS/T2) | `flash` ou `pro` | Gemini 4 Hydrogen / Neon |
| Documentation, clôture, correctif simple | `fast` | `flash` | Gemini 4 Hydrogen |

## 4. Règles de découpage

Un commit = un prompt = un titre imposé ; ordre de `21` §7 ; un commit « dette » en tête si le reliquat en porte ; budget de durée e2e chiffré par commit qui ajoute des parcours ; tout commit touchant `audit.*`, une politique, un `GRANT`, `.github/workflows/` ou `supabase/config.toml` signalé (marqueur `security-reviewed:` à la revue, `03` I-4) ; une décision absente devient une ligne `fondateur` ou `arbitrage`, jamais une hypothèse.

## 5. Arrêt

Ne commite rien (`/jalon-run` commite l'ouverture). Réponse de 20 lignes au plus : table des lignes (type, profil modèle, agent), arrêts prévus, questions. Dernière ligne : `ETAT: arret validation-fondateur`. Après accord : `/jalon-run <id>`.
