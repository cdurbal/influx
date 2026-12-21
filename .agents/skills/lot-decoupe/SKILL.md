---
name: lot-decoupe
description: Découpe un lot ou chantier annexe INFLUXX en jalons (D77, environnement Antigravity/Gemini sur branche gemini-*) — écrit le plan de lot à partir du cadrage, des spécifications et de l'index, puis s'arrête pour la validation du fondateur.
---

# `/lot-decoupe` — un lot en jalons (D77 — environnement Gemini)

Applique cette procédure au lot ou chantier demandé par l'utilisateur (`<numéro ou slug du lot> [force]`).

## 0. Avant de commencer

- **Branche obligatoire** : vérifie que la branche courante commence par `gemini-` (`git branch --show-current`). Sinon : arrêt immédiat (`ETAT: arret branche`).
- **Modèle recommandé : Gemini 4 Neon (High / Extra)** (`pro-deep`). Indique en tête de réponse « Modèle recommandé : Gemini 4 Neon (High / Extra) ».
- Si le fichier plan cible (`docs/mvp/jalons/lot<N>-plan.md` ou `docs/mvp/jalons/<slug>-plan.md`) existe déjà : n'écrase rien, propose la révision sous forme de différences et arrête-toi.

## 1. Lire (et rien d'autre)

1. La source de cadrage du lot (`docs/mvp/00-cadrage-mvp-v2.md` §7 ou la spécification fonctionnelle du chantier annexe) : repérer les lignes dans `docs/mvp/INDEX.md` par recherche ciblée, puis `read_file` borné (le hook D77 refuse toute lecture > 30 Ko non bornée ou > 400 lignes / > 32 Ko).
2. `docs/mvp/21-plan-de-developpement.md` §7 et §8 (tranche bornée) si lot MVP ; sinon le cadrage du chantier.
3. `docs/mvp/decisions.md` et `docs/ai/decisions-gemini.md` (s'il existe) : recherche ciblée des seules décisions citées (jamais le fichier entier).
4. Chaque spécification du lot : sa table dans `INDEX.md`, puis ses sections « Questions ouvertes » et « Critères d'acceptation » en lecture bornée, et dans `04` les migrations et tables concernées.
5. `docs/mvp/18-plan-de-test-mvp.md` : les familles de tests associées au lot (recherche ciblée).

Aucun sous-agent. Pas de lecture de code applicatif, sauf listing/recherche ciblée pour vérifier qu'un module existe.

## 2. Écrire le plan de lot (12 Ko au plus)

Emplacement : `docs/mvp/jalons/lot<N>-plan.md` (ou `docs/mvp/jalons/<slug>-plan.md` pour un chantier annexe Gemini).

```markdown
# Lot <N ou titre> — <titre> : découpage en jalons
> <date> · Antigravity / Gemini (`/lot-decoupe`, D77, branche `<branche-gemini>`) · Statut : **à valider par le fondateur**

## Préalables
| Décision ou question | Arbitre | Bloque quel jalon | État |

## Jalons
| ID | Objectif (une phrase) | Spécifications (tranches) | Migrations | Écrans | Tests porteurs | Dépend de | Commits estimés | Critère de fin |

## Reliquat repris (`21` §8)
| # | Jalon qui le traite |

## Risques, collisions `main` et budget
Durée e2e et CI ajoutées par jalon ; invariants exposés (anonymisation, RLS, D45, D46, D48) ; migrations SQL ou fichiers partagés à réconcilier avec `main` lors de la revue Claude.

## Questions au fondateur
```

Règles de découpage :

- un jalon = 4 à 10 commits, un livrable démontrable et testable sur la branche `gemini-*` (CI verte), un critère de fin constatable ;
- ordre de `21` §7 : décisions, migrations avec droits et tests de droits (T2), API, écrans, e2e ;
- **identifiants anti-collision** : utiliser un préfixe dédié au chantier Gemini (ex. `G<N><lettre>` ou `<CODE><lettre>` comme `SAA`, `SAB`…) distinct des jalons `main` (`L*`, `RU*`, `R2*`) ; fiche future `docs/mvp/jalons/<id>-fiche.md` ;
- chaque reliquat de `21` §8 à échéance du lot reçoit un jalon (souvent un commit « dette » en tête du premier) ;
- une décision non tranchée ne s'invente pas : elle va dans « Préalables » (numérotation provisoire `DG-<n>` côté Gemini) avec son arbitre (`CLAUDE.md`, règle d'or).

## 3. Arrêt

Ne commite rien : le plan est commité avec la première fiche (`/jalon-run`, ouverture). Réponse finale de 20 lignes au plus : jalons en une ligne chacun, préalables bloquants, questions. Dernière ligne, seule : `ETAT: arret validation-fondateur`. Après accord : `/jalon-prepare <ID>` du premier jalon.
