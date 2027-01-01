# SAH — textes FR/EN (ligne 02, `expert-ux`, 2027-01-01)
Clés nouvelles seulement, sans chiffre brut (RG-SC04), vocabulaire `D34`. `{…}` déjà formaté ; un code `a.b.c` est le chemin imbriqué `a`>`b`>`c`.

## `creator-search.json` sous `scores` (partagé : marque, aperçu, espace créateur)


| Clé | FR | EN |
|---|---|---|
| `title` | Scores INFLUXX | INFLUXX scores |
| `note` | Repères d'INFLUXX : ils ne changent pas l'ordre de la recherche et ne garantissent ni une audience authentique ni un résultat. | INFLUXX indicators: they do not change the search order and guarantee neither an authentic audience nor a result. |
| `kind.trust` | Score de confiance | Trust Score |
| `kind.performance` | Score de performance | Performance Score |
| `kind.global` | Score global | Overall score |
| `value` | {value} sur 100 | {value} out of 100 |
| `explain` | Ce qui explique cette note | What explains this score |
| `status.computed` | Calculé | Calculated |
| `status.partial` | Partiel | Partial |
| `status.stale` | À actualiser | To refresh |
| `status.insufficient_data` | Pas encore calculable | Not yet calculable |
| `status.unverified` | Non vérifié | Not verified |
| `statusNote.unverified` | Aucune note : compte ni connecté ni vérifié. | No score: account neither connected nor verified. |
| `statusNote.insufficient_data` | Publications trop rares pour comparer ce compte. | Too few posts to compare this account. |
| `confidence.high` | Fiabilité élevée | High reliability |
| `confidence.medium` | Fiabilité moyenne | Medium reliability |
| `confidence.low` | Fiabilité faible | Low reliability |
| `confidence.hint.high` | Données récentes et solides. | Recent, solid data. |
| `confidence.hint.medium` | Données partielles ou moins récentes. | Partial or less recent data. |
| `confidence.hint.low` | Données anciennes ou peu nombreuses. | Old or scarce data. |
| `period` | Période de référence : du {start} au {end}. | Reference period: {start} to {end}. |

**`scores.code.trust.*`** (clé relative)

| Clé | FR | EN |
|---|---|---|
| `ownership.official` | Propriété établie par l'API officielle | Ownership established through the official API |
| `ownership.reauth_pending` | Reconnexion à l'API officielle attendue | Reconnection to the official API expected |
| `ownership.manual_badge` | Propriété constatée sur pièce par INFLUXX | Ownership confirmed by INFLUXX from evidence |
| `ownership.interrupted` | Connexion à l'API officielle interrompue | Official API connection interrupted |
| `ownership.not_verified` | Propriété non établie | Ownership not established |
| `data.api_full` | API officielle : statistiques et audience | Official API: statistics and audience |
| `data.api_partial` | API officielle : statistiques sans audience | Official API: statistics without audience |
| `data.agent_observed` | Statistiques constatées sur pièce | Statistics confirmed from evidence |
| `data.declared_only` | Statistiques uniquement déclarées | Statistics declared only |
| `freshness.current` | Données à jour | Data up to date |
| `freshness.to_refresh` | Données à actualiser | Data to refresh |
| `freshness.outdated` | Données anciennes | Outdated data |
| `consistency.matches` | Chiffres déclarés cohérents avec le compte | Declared figures match the account |
| `consistency.gap` | Écart entre chiffres déclarés et compte | Gap between declared figures and account |
| `history.stable` | Historique stable | Stable history |
| `history.building` | Historique encore court | History still short |
| `integrity.steady` | Statistiques stables | Steady statistics |
| `integrity.history_building` | Historique en cours de constitution | History being built |
| `integrity.variation_under_review` | Variation inhabituelle détectée, en cours de vérification | Unusual variation detected, under review |

**`scores.code.perf.*`** (clé relative)

| Clé | FR | EN |
|---|---|---|
| `visibility.strong_vs_peers` | Visibilité supérieure à ses pairs | Visibility above peers |
| `visibility.in_line_with_peers` | Visibilité proche de ses pairs | Visibility in line with peers |
| `visibility.below_peers` | Visibilité inférieure à ses pairs | Visibility below peers |
| `engagement.strong_vs_peers` | Engagement supérieur à ses pairs | Engagement above peers |
| `engagement.in_line_with_peers` | Engagement proche de ses pairs | Engagement in line with its peers |
| `engagement.below_peers` | Engagement inférieur à ses pairs | Engagement below peers |
| `regularity.consistent` | Rythme de publication régulier | Consistent publishing rhythm |
| `regularity.variable` | Rythme de publication variable | Variable publishing rhythm |
| `regularity.irregular` | Rythme de publication irrégulier | Irregular publishing rhythm |
| `progression.growing` | Progression en hausse | Growth on the rise |
| `progression.stable` | Progression stable | Steady growth |
| `progression.declining` | Progression en baisse | Growth declining |
| `progression.not_yet_available` | Progression pas encore disponible | Growth not yet available |
| `reference.extended_period` | Période de référence étendue (publications trop rares) | Reference period extended (too few posts) |
| `data.insufficient_history` | Historique trop court pour comparer | Too little history to compare |
| `data.more_publications_needed` | Plus de publications nécessaires pour comparer | More posts needed to compare this account |
| `global.weighted` | Moyenne pondérée des scores par réseau | Weighted average of the per-network scores |
| `global.contrasted` | Performance contrastée selon les réseaux : consultez le détail par plateforme | Performance varies across networks: see the detail for each platform |
| `global.consistent` | Performance homogène d'un réseau à l'autre | Performance consistent across networks |

## `creator-profile.json` : `scores.*` (espace créateur, clés relatives) et `preview.*`
| Clé | FR | EN |
|---|---|---|
| `title` | Mes scores | My scores |
| `lead` | Détail par format, points et conseils : visibles de vous seul. | Detail by format, points and advice: visible to you only. |
| `differs` | Pendant une vérification en cours, votre note peut différer de celle d'une marque, ajustée après examen. | During a review, your score may differ from a brand's, which is adjusted after review. |
| `empty` | Aucun score : connectez ou faites vérifier un compte. | No score: connect or verify an account. |
| `failed` | Vos scores sont indisponibles pour l'instant. | Your scores are unavailable for now. |
| `retry` | Réessayer | Retry |
| `formats.title` | Détail par format | Detail by format |
| `format.long_video` | Vidéos longues | Long videos |
| `format.short_video` | Shorts | Shorts |
| `format.image` | Images | Images |
| `format.carousel` | Carrousels | Carousels |
| `dimension.d1` | Visibilité | Visibility |
| `dimension.d2` | Engagement | Engagement |
| `dimension.d3` | Régularité | Regularity |
| `dimension.d4` | Progression | Growth |
| `dimension.none` | Non calculé | Not calculated |
| `points.title` | Détail du score de confiance | Trust Score detail |
| `points.value` | {points} sur {max} | {points} out of {max} |
| `points.t1` | Propriété du compte | Account ownership |
| `points.t2` | Source des données | Data source |
| `points.t3` | Fraîcheur des données | Data freshness |
| `points.t4` | Cohérence avec vos chiffres déclarés | Consistency with your declared figures |
| `points.t5` | Profondeur d'historique | History depth |
| `points.t6` | Stabilité des statistiques | Statistical steadiness |
| `advice.title` | Pour améliorer vos scores | To improve your scores |
| `advice.connect_official_api` | Connectez ce compte par l'API officielle : elle établit le mieux propriété et source. | Connect this account through the official API: it best establishes ownership and source. |
| `advice.reconnect_account` | Reconnectez ce compte : connexion interrompue ou à renouveler. | Reconnect this account: connection interrupted or due for renewal. |
| `advice.grant_analytics_access` | Accordez l'accès aux statistiques d'audience. | Grant access to audience statistics. |
| `advice.refresh_data` | Actualisez vos données : les derniers chiffres sont anciens. | Refresh your data: the latest figures are old. |
| `advice.align_declared_figures` | Alignez vos chiffres déclarés sur ceux du compte. | Align your declared figures with the account's. |
| `advice.publish_more_in_format` | Publiez davantage dans les formats « Pas encore calculable ». | Publish more in formats marked “Not yet calculable”. |
| `advice.publish_regularly` | Publiez à un rythme plus régulier. | Publish at a more regular pace. |
| `preview.scoresNote` | Mêmes scores avant et après la mise en relation : ni format, ni points, ni conseils pour la marque. | Same scores before and after the introduction: no format, points or advice for the brand. |
| `preview.scoresEmpty` | Vos scores apparaîtront ici dès qu'un compte sera connecté ou vérifié. | Your scores will appear here once an account is connected or verified. |

## `verification.json` sous `social.detail` (`SAEU-5`)
| Clé | FR | EN |
|---|---|---|
| `connectedAnon` | Chaîne connectée. Dernière synchronisation : {date}. | Channel connected. Last sync: {date}. |
| `firstAnon` | Chaîne connectée. Première synchronisation en cours. | Channel connected. First sync in progress. |

## `verification.json` sous `hub` (`SAHU-3`)
| Clé | FR | EN |
|---|---|---|
| `seeScores` | Voir mes scores | See my scores |

## Porte juriste (`D34`, `D117`, `SAFS-2`)
Avant `production`, avis `product-owner` et `expert-conformite-rgpd` : `note` (aucune garantie) ; `code.trust.*` (surtout `manual_badge`, `agent_observed`, `declared_only`, `gap`, `variation_under_review`) ; `status.*`, `statusNote.*`, `confidence.*` (renommés « fiabilité », `SAHU-1`), `points.title` ; `differs` et `preview.scoresNote` (`SAFS-2`) ; `advice.*` (jamais un moyen de « gonfler » un score). Aucun mot exclu de `saf/modele.md` §6. `SAF-D34` : `21` §8.
