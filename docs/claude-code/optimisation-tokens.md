# Consommation de tokens de Claude Code : audit et optimisation

> 2026-12-19 · Demande du fondateur · Décision : amendement de **D77** (`docs/mvp/decisions-detail.md`).
> À lire pour modifier la chaîne `/lot-decoupe` → `/jalon-prepare` → `/jalon-run`, pas pour l'utiliser.

**Méthode.** Analyse des 582 transcripts conservés (2026-11-19 au 2026-12-19, 529 sous-agents, 39 698 tours
de sous-agent). Unité : le token **équivalent entrée** (« éq. »), qui pondère par les ratios de prix publiés :
écriture de cache × 1,25 (5 min) ou × 2 (1 h), lecture de cache × 0,1, sortie × 5. L'écart de prix entre
modèles n'est pas compté. Le poids exact de chaque poste dans les limites d'usage de l'abonnement n'est pas
documenté.

## 1. Audit initial

Total mesuré : 1 243 M éq., dont **86 % dans les sous-agents** et 14 % dans les sessions principales.

| Constat | Mesure |
|---|---|
| Chaque tour relit tout le contexte : le coût croît avec le carré du nombre de tours | Les 27 % d'agents de plus de 100 tours font **57 %** de la dépense ; contextes jusqu'à 367k avant compaction |
| Démarrage trop lourd : `general-purpose` charge tous les outils, les skills, les agents et les connecteurs | 43k tokens, 52k au 2e tour, portés à chaque tour : **18 %** de la dépense des sous-agents. Un agent dédié démarre à 21k |
| Lectures une par une | 1,24 appel par tour ; 16 831 tours de lecture consécutifs, 260 M éq. au plus |
| Exploration avant la première modification | 36 tours (médiane), **32 %** du coût d'une ligne, alors que le prompt nomme déjà les fichiers |
| Même fichier lu par plusieurs agents d'un jalon | 54 à 74 % des lectures de fichier, selon le jalon du Lot 3bis |
| Fichier déjà vu par le même agent | 37 % des résultats de lecture (8 758 sur 23 522), presque toujours une autre tranche |
| Attentes (`sleep`, `Monitor`) et relecture de journaux de tests | 5 % et jusqu'à 10 % |
| Reprise après une limite d'usage | 62 sous-agents touchés, 53 repris sur place ; 52 rechargements de 254k tokens en moyenne |
| Orchestrateur relancé après plus d'une heure | 17,5 M tokens réécrits en cache, 20 % du coût des sessions principales |
| `21` §8 : 90 Ko mêlant reliquat ouvert, lignes soldées et jalons clos | Lu par `/lot-decoupe` |
| Cinq skills de 20 à 35 Ko, dont les deux du Lot 4 | Jusqu'à 10k tokens lus par ligne |
| Consignes en double ou contradictoires | Cadence D76 écrite trois fois ; `dev-react-node` demandait encore une ligne par commit dans `21`, contre D77 |

## 2. Plan retenu

| Priorité | Optimisation | Problème | Gain attendu | Risque et parade |
|---|---|---|---|---|
| 1, agents | Agent `jalon-dev` à six outils | Démarrage à 43k | −12 % (simulé) | Outil manquant : `general-purpose` reste prévu pour une recherche web |
| 1, agents | Fenêtre compactée à 200 000 (`autoCompactWindow`) | Contextes de 367k | −22 % (simulé) | Détail perdu : notes de reprise, `brief` relançable |
| 1, commandes | `jalon.mjs brief` : contexte d'une ligne en un appel | 36 tours d'exploration | −5 à −10 % | Tranche oubliée : l'agent garde `read`, `Read`, `Grep` |
| 1, commandes | Ligne de 60 tours visés, contrôlée par `lint` | Lignes de 100 à 400 tours | Non chiffré (recoupe la fenêtre) | Trop de commits : chaque part doit laisser `main` vert |
| 2, commandes | Reprise : `en cours`, notes, `resume` | 254k rechargés | −80 % par reprise (estimé) | Notes absentes : arbre et transcript suffisent |
| 2, simple | `jalon.mjs run` : verdict seul, attente sous 5 min | Attentes, journaux | −3 % | Liste fermée de commandes `pnpm` |
| 2, structure | Archivage de `21` §8, skills scindées, `CLAUDE.md` réduit | Lectures inutiles | 1 à 2 % | Déplacement mot pour mot, vérifié par script |
| 3, simple | `conso.md` par jalon | Aucun suivi | — | — |

**Écartés.** Cache d'une heure pour les sous-agents : 117 M éq. d'écritures en plus pour 26 M évités.
`omitClaudeMd` pour `jalon-dev` : il y perdrait les invariants métier. Déplacer `22-refonte-ux-ui/` : jamais
chargé d'office, très référencé, aucun gain.

## 3. Architecture cible

| Chargé | Contenu |
|---|---|
| Toujours | `CLAUDE.md` (16 Ko, numéros de section inchangés) : invariants, règles, pointeurs |
| Avec le code touché | `.claude/rules/fronts.md`, `.claude/rules/api-et-base.md` |
| À la demande | Skills : `SKILL.md` de règles, `references/` par sujet ; spécifications par tranche |
| Sur identifiant cité | `docs/mvp/archives/` |

- **Archivage** : à la clôture d'un jalon, fiche et dossier vont dans `archives/jalons/` ; à celle d'un lot, son
  plan et ses lignes closes ou soldées de `21` §8, mot pour mot. Règles métier, décisions et architecture
  restent dans les spécifications et `decisions-detail.md`, jamais seulement dans une archive.
- **Agents** : `jalon-dev` exécute ; `testeur`, `expert-cybersecurite` et `expert-ux` relisent ; les autres
  servent hors jalon ou de grille pour un arbitrage. Un agent reçoit son numéro de ligne, jamais un rapport
  recopié.

## 4. Les trois commandes

| Commande | Avant | Après |
|---|---|---|
| `/lot-decoupe` | Cinq sources ouvertes une à une, `21` §8 entier | `lot <N>` (cadrage, décisions, reliquat filtré), puis tables d'index, questions et critères groupés |
| `/jalon-prepare` | 45 lectures (médiane) | Lectures groupées par document ; prompts à `**Tranches :**` ; règle de taille ; `lint` avant de rendre la main |
| `/jalon-run` | L'orchestrateur lit fiche et `run.md`, recopie les notes ; l'agent relit skill, fiche, `run.md`, prompt, tranches | `state` en dix lignes ; prompt d'une phrase ; `brief` ; notes transmises par le script ; `/clear` conseillé aux arrêts longs |

Inchangés : arrêts obligatoires, revues de fin de jalon et leur modèle, politique de modèle, D76, planchers de
tests, marqueur I-4.

## 5. Reprise

1. `brief` passe la ligne à `en cours`. L'agent note chaque bloc terminé, décision ou problème dans
   `jalons/<id>/reprise.md` (local, non commité).
2. Après une coupure, `/jalon-run <id>` voit la ligne `en cours` et lance `jalon.mjs resume <id> <n>` : notes,
   arbre Git, fichiers écrits, dernières vérifications, derniers messages, lus dans le transcript même si
   l'agent n'a rien noté.
3. Au-delà de 120k de contexte, un agent neuf reprend l'arbre en l'état ; en deçà, l'agent est relancé sur
   place. Les étapes notées `fait` ne sont pas refaites.

## 6. Mesures

| Indicateur | Avant (mesuré) | Après | Nature |
|---|---|---|---|
| Contexte initial d'un sous-agent de jalon | 43k, 52k au 2e tour | **16k, 18k** | Mesuré (essai) |
| Contexte initial d'une session principale | 58k (médiane) | ≈ 56k | Estimé (`CLAUDE.md` −5 Ko) |
| `/lot-decoupe` | Aucun transcript conservé | **474k éq.**, 28 tours, 8 jalons | Mesuré (essai sur le Lot 4, Sonnet) |
| `/jalon-prepare` | 1,6 M éq., 54 tours (médiane de 12) | 341k éq. pour un jalon de 2 commits ; 0,8 à 1,1 M pour un jalon courant | Essai mesuré ; le reste estimé |
| `/jalon-run`, jalon entier | 73 M éq. (médiane de 12 ; 22 à 173) | 45 à 50 M | Estimé (simulation) |
| Une ligne de jalon | 2,0 M éq. en moyenne | 1,2 à 1,4 M | Estimé (simulation) |
| Appels de lecture par ligne | 63 (médiane) | ≈ 40 | Estimé |
| Lectures d'un fichier déjà vu par l'agent | 37 % | À relever sur le Lot 4 | — |
| Reprise après interruption | ≈ 320k éq. pour recharger le contexte | ≈ 60k | Estimé (`resume` + `brief`) |

**Simulation.** Les 446 agents de jalon sont rejoués tour par tour avec leurs contextes réels : 962 M éq. Avec le
démarrage allégé et la fenêtre de 200 000, **656 M (−32 %)** en hypothèse prudente (45k relus après chaque
compaction, exploration −15 %), **574 M (−40 %)** si l'exploration baisse d'un tiers et les attentes des deux
tiers. Elle suppose une compaction à 180k et ne compte ni les lignes scindées, ni une baisse de qualité.

**Suivi.** `node .claude/scripts/jalon.mjs usage <id>` donne tours, contexte et coût de chaque ligne ; la clôture
l'écrit dans `conso.md`. Références : RUJ 2 329k éq. par agent, RUK 2 184k, RUL 1 381k. Les transcripts sont
effacés après 30 jours.

## 7. Validations

- `node --test .claude/scripts/jalon.test.mjs` : 8 tests verts (contexte, ordre, notes, refus d'un secret et d'un
  document entier, `lint`, liste fermée de `run`, reprise, mesure).
- Essais réels dans des clones jetables, sans dépôt distant, sous Sonnet : `/jalon-run` (2 lignes, 2 commits,
  note transmise) ; reprise d'une ligne coupée (le fichier déjà écrit est intact, seule la part manquante est
  faite) ; `/lot-decoupe 4` ; `/jalon-prepare` (5 lignes, `lint` sans erreur).
- Déplacements : 0 ligne perdue dans les cinq skills et dans `21` ; 235 liens internes valides ; crochet
  `guard-read` actif ; 313 tests de `test-kit` et `format:check` verts.
- **Non essayé** : une ligne de code avec base et e2e, la revue, la clôture, une vraie limite d'usage. Le premier
  jalon du Lot 4 en tiendra lieu ; comparer son `conso.md` au §6.

## 8. Fichiers

- **Créés** : `.claude/agents/jalon-dev.md`, `.claude/scripts/jalon.mjs` et son test, `.claude/rules/fronts.md`,
  `.claude/rules/api-et-base.md`, 15 fichiers `references/` (skills `intermediation-tracking`,
  `messaging-spec`, `brevo-campaign`, `lead-pipeline`, `profile-verification`), ce rapport.
- **Modifiés** : `CLAUDE.md`, les quatre skills de la chaîne, les cinq skills scindées, `dev-react-node`,
  `guard-read.mjs` (message), `.gitignore`, `21`, `18` (un lien), `decisions.md`, `decisions-detail.md`,
  `INDEX.md`.
- **Archivés** : `archives/21-journal-lots2-3ter-archive.md` (18 lignes soldées, 31 jalons clos),
  `archives/jalons/rur-reseaux-en-pages.md`.

## 9. Reste possible

| Piste | Effet | Décision |
|---|---|---|
| Autoriser `node .claude/scripts/jalon.mjs` dans `.claude/settings.json` | Moins de contrôles d'autorisation | Fondateur |
| Essayer les écrans simples en `medium` au lieu de `high` | Sortie et réflexion en baisse, non mesuré | Fondateur, sur un jalon témoin |
| Désactiver les plugins sans rapport (Shopify) pour ce projet | ≈ 2k tokens par session principale | Fondateur |
| Scinder `apollo-lead-sync` (13,6 Ko) | Faible | Lot 5 |
