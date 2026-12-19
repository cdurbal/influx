---
name: jalon-prepare
description: Prépare un jalon INFLUXX (D77) — fiche contrat, un prompt par commit et la table d'exécution run.md (ordre, modèle, effort, état), à partir du plan du lot ou d'une source citée, puis s'arrête pour la validation du fondateur. Invocation manuelle seulement.
disable-model-invocation: true
argument-hint: "<id> [source : chemin et section] [force]"
---

# `/jalon-prepare` — fiche, prompts et table d'exécution (D77)

Arguments reçus : `$ARGUMENTS`

## 0. Avant de commencer

- **Modèle attendu : Opus 5.5, effort high.** S'il diffère et que `force` manque : une ligne
  « jalon-prepare : Opus 5.5 · high. `/model`, puis relance (ou `force`). » et arrêt. Écris
  « Effort recommandé : high ».
- Source : la ligne du jalon dans `docs/mvp/jalons/lot<N>-plan.md`, ou la source donnée en argument
  (par exemple `docs/mvp/revue-pre-lot2-2026-10-31.md §3`). Aucune source : arrêt.
- `jalons/<id>-fiche.md` existe : n'écrase rien, propose les différences, arrêt.

## 1. Lire

Aucun sous-agent. Peu de tours, chacun avec toutes ses lectures (`J` : `node .claude/scripts/jalon.mjs`) :

1. la source, et les tables d'index des spécifications qu'elle cite, en un appel :
   `J read "docs/mvp/jalons/lot<N>-plan.md#<ID>" toc:12 toc:17b D45` ;
2. les tranches utiles de tous les commits, groupées par document :
   `J read 12:157-233 12@RG40 13#Cas` (le crochet D77 et le script refusent le reste) ;
3. dans le code, un `Grep` par symbole et un `wc -l` commun, pour nommer les fichiers exacts, leur
   taille et les lignes à lire. N'ouvre un fichier que si sa forme décide du découpage.

Ne relis ni les jalons clos ni le lot entier : le plan du lot a déjà choisi les tranches. But : que
chaque prompt cite des lignes, pas des documents ; l'exécutant les reçoit toutes en un appel.

## 2. Écrire

`docs/mvp/jalons/<id>-fiche.md` — le contrat, **10 Ko au plus** (lu en entier à chaque ligne :
chaque Ko coûte environ 300 tokens par ligne du jalon) :

```markdown
# Jalon <ID> — <titre>
> Source · date · Statut : à valider | ouvert | clos · Annexe : `<id>/annexe.md`
## Objectif et périmètre            (10 lignes au plus ; ce qui ne change pas)
## Invariants                       (liste numérotée, chacun vérifiable en une phrase)
## Lectures                         (fichier, section, lignes ; par commit si elles diffèrent)
## Commits                          | # | Titre imposé (Conventional Commits) | Contenu en une phrase |
```

`docs/mvp/jalons/<id>/annexe.md` — lue par la revue, la clôture et les seules lignes dont le
prompt la cite (amendement D77 du 2026-11-13) :

```markdown
# Jalon <ID> — annexe
## Tests                            (identifiants, niveau, ce qu'ils prouvent ; planchers ; budget e2e)
## Critère de fin                   (cases, chacune avec la preuve attendue)
## Écarts, décisions ouvertes, risques
## Revue                            (rempli par /jalon-run : <ID>T-n, <ID>S-n, une ligne chacun)
```

Le détail d'un commit (tests à écrire, cas limites) va dans son prompt, pas dans la fiche.

`docs/mvp/jalons/<id>/NN.md` — un prompt par ligne, **2 Ko au plus**, sur ce gabarit :

```markdown
# <ID>-<NN> — `<titre imposé>`
Grille `<agent>`. Skill : `<skill>`, référence `<fichier>` (seulement si utile).
**Tranches :** `12:157-233` · `12@RG40` · `D45` · `apps/api/src/…/x.ts:1-120`
**Code :** fichiers à modifier, fichier modèle à imiter (lignes).
**Livrer :** puces vérifiables.
**Ne pas toucher :** …
**Prouver :** tests par identifiant, planchers, commandes exactes.
**Arrêt si :** conditions propres à ce commit.
```

**Tranches** est lu par `J brief`, qui joint leur texte au contexte de l'exécutant. Formes admises :
`<nn>:a-b`, `<nn>#<début de titre>`, `<nn>@RG40` (résistent au décalage des lignes), `D45` (résumé),
`D45+` (texte intégral), `<chemin>[:a-b]`. Y mettre ce qui est lu à coup sûr, **40 000 caractères au
plus** ; les fichiers seulement probables restent sous **Code**. Ni la fiche ni les notes : le script
les joint. Le modèle qu'une ligne antérieure écrira se cite aussi
(`docs/mvp/jalons/<id>/modele.md#<titre>`) : `lint` avertit, `brief` le joint le moment venu.

Plus `revue.md` (une section « Pour `testeur` », une section « Pour `expert-cybersecurite` » :
plage, invariants à vérifier, format des constats ; **rapport de 10 Ko au plus**, détail complet
— fichier, ligne, scénario, correctif — pour les seuls constats « bloquant » et « jalon », **une
ligne** pour « avant production » et « plus tard » ; même règle pour `ux.md`) et `cloture.md`
(cases du critère cochées avec leur preuve, `pnpm check` puis `pnpm test:e2e`,
`J usage <id> --write` avant l'archivage (`conso.md`, commité avec la clôture), ligne de clôture
dans `21` §8, attestation `security-reviewed: <date> covers <sha>…` si la revue est soldée, fiche
et dossier déplacés dans `archives/jalons/` ; **dernier jalon du lot** : `jalons/lot<N>-plan.md`
archivé aussi, lignes closes et soldées de `21` §8 déplacées mot pour mot dans l'archive du lot,
références mises à jour).

`docs/mvp/jalons/<id>/run.md` — la table d'exécution, seul état du jalon :

```markdown
# Exécution du jalon <ID>
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | commit | sonnet | high | dev-react-node | à faire | |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | à faire | |
| C | cloture.md | cloture | sonnet | medium | — | à faire | |
```

**Note : 160 caractères au plus** (l'invariant clé ou la décision, mot pour mot si elle vient du
fondateur) ; le détail va dans le message de commit ou dans l'annexe.

Types : `commit`, `arbitrage` (un agent tranche et l'écrit), `fondateur` (décision ou recette
humaine : arrêt), `ux` (constats `expert-ux`, sans commit), `revue`, `fix` (ajouté par la revue),
`cloture`. États : `à faire`, `en cours` (posé par `J brief`), `fait`, `arrêt`,
`à valider`, `ignoré`. Modèles : `opus`, `sonnet`,
`haiku`, `fable` ; efforts : `low` à `max`.

## 3. Politique de modèle (D77, surchargeable ligne par ligne)

| Tâche | Modèle · effort |
|---|---|
| Découpage, fiche, arbitrage d'architecture ou de sécurité, revue de sécurité | opus · xhigh |
| Arbitrage de produit ou d'UX (document de modèle, aucun code) | sonnet · high |
| Migration, RLS, `SECURITY DEFINER`, anonymisation, passe-plat | opus · high (xhigh si D45 ou D46) |
| Route, écran, test, refactor à comportement constant ; écran qui ne touche ni D45, ni D46, ni session, consentement ou effacement (la revue de fin de jalon et le marqueur I-4 couvrent la sécurité) | sonnet · high |
| Documentation, clôture, correctif simple | sonnet · medium |
| Revue `testeur` | sonnet · high |

## 4. Règles de découpage

**Taille d'une ligne** : le coût croît avec le carré du nombre de tours. Mesuré sur 468 sous-agents :
les 27 % qui dépassent 100 tours font 57 % de la dépense. Une ligne vise 60 tours, soit au plus 40 000 caractères de
tranches, 6 fichiers modifiés hors tests et 10 critères d'acceptation. Au-delà, scinder (`03a`
serveur, `03b` écran, `03c` preuves e2e) tant que chaque part laisse `main` vert.

Un commit = un prompt = un titre imposé ; ordre de `21` §7 ; un commit « dette » en tête si le
reliquat en porte ; budget de durée e2e chiffré par commit qui ajoute des parcours ; commit touchant
`audit.*`, une politique, un `GRANT` ou `supabase/config.toml` signalé (marqueur `security-reviewed:`
à la revue, `03` I-4) ; une décision absente devient une ligne `fondateur` ou `arbitrage`, jamais
une hypothèse.

## 5. Arrêt

`J lint <id>` : aucune erreur (références, tailles, fichiers), avertissements levés ou justifiés.
Ne commite rien (`/jalon-run` commite l'ouverture). Réponse de 20 lignes au plus : table des lignes
(type, modèle, effort), arrêts prévus, questions. Dernière ligne : `ETAT: arret validation-fondateur`.
Après accord : `/jalon-run <id>`.
