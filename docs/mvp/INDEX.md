# Index des spécifications du MVP

> Fichier généré par `pnpm docs:index` : ne pas modifier à la main, régénérer après toute
> modification d'une spécification.
>
> **Ne jamais lire une spécification en entier.** Repérer ici la section utile, puis la lire avec
> `Read` (`offset` = ligne de départ, `limit` = nombre de lignes), ou chercher une règle précise
> avec `Grep` (exemple : `RG113` dans le fichier concerné).
>
> **Session de jalon : lire d'abord sa fiche**, qui cite déjà les tranches utiles :
> `jalons/l4b-fiche.md`, `jalons/sac-fiche.md`.

## 00-cadrage-mvp-v2.md (~16k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 25 | 9 | 1. Le besoin en une phrase |  |
| 34 | 48 | 2. Ce qui change par rapport au cadrage du 2026-09-16 |  |
| 82 | 18 | 3. Les onze arbitrages du fondateur (2026-09-18) |  |
| 100 | 102 | 4. Le cœur du produit : la mise en relation courtée |  |
| 202 | 28 | 5. Objectif et indicateurs | RG112 |
| 230 | 102 | 6. Périmètre par persona | RG105–RG119 |
| 332 | 146 | 7. Découpage en sept lots — 18 à 25 semaines |  |
| 478 | 19 | 8. Ce qui sort du périmètre, et pourquoi |  |
| 497 | 34 | 9. Mode serré (objectif fin octobre) et reprise du mode normal |  |
| 531 | 29 | 10. Risques |  |
| 560 | 41 | 11. Décisions ouvertes |  |
| 601 | 21 | 12. Prérequis externes | RG9 |
| 622 | 27 | 13. Prochaines étapes |  |

## 01-intermediation-courtee.md (~12k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 22 | 43 | 1. Le problème, posé sans détour |  |
| 65 | 23 | 2. Ce qui protège réellement, par ordre d'efficacité décroissante |  |
| 88 | 54 | 3. Le processus complet, du déclencheur à la commission encaissée |  |
| 142 | 53 | 4. Les trois déclencheurs |  |
| 195 | 128 | 5. Les mécanismes M1 à M7, recalibrés | RG43 |
| 323 | 79 | 6. Le pipeline commercial |  |
| 402 | 24 | 7. La règle absolue : aucun calcul de commission |  |
| 426 | 61 | 8. La matière de la clause de non-contournement, pour le juriste |  |
| 487 | 26 | 9. Les données à créer en base dès maintenant |  |
| 513 | 28 | 10. Les limites assumées par écrit |  |
| 541 | 13 | 11. Indicateurs |  |
| 554 | 14 | 12. Décisions ouvertes |  |
| 568 | 20 | 13. Ce qui change en V2 |  |

## 02-architecture-3-espaces.md (~69k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 44 | 27 | 0. Synthèse |  |
| 71 | 20 | 1. Ce que le métier impose à l'architecture |  |
| 91 | 152 | 2. La règle architecturale centrale |  |
| 243 | 99 | 3. D12 — Place du backoffice |  |
| 342 | 117 | 4. D2 — Framework backend Node |  |
| 459 | 169 | 5. D5 — Accès aux données |  |
| 628 | 96 | 6. D18 — File de synchronisation des leads |  |
| 724 | 107 | 7. D37 — Méthode d'authentification *(décision nouvelle)* |  |
| 831 | 124 | 8. Structure du dépôt cible |  |
| 955 | 161 | 9. Le contrat entre l'API et les fronts |  |
| 1116 | 60 | 10. Où s'applique la RLS, et où elle ne suffit pas |  |
| 1176 | 51 | 11. Le worker |  |
| 1227 | 216 | 12. Conséquences sur Railway et Supabase | RG9–RG165 |
| 1443 | 58 | 13. Sortie du mode maquette de `apps/web` |  |
| 1501 | 60 | 14. Ce qui reste ouvert |  |
| 1561 | 47 | 15. Conventions pour `dev-react-node` |  |
| 1608 | 14 | 16. Points à faire valider par le fondateur |  |
| 1622 | 12 | 17. Mises à jour des autres documents |  |
| 1634 | 15 | Sources (vérifiées le 2026-09-18) |  |
| 1649 | 370 | 18. Addendum du 2026-09-19 — D43 : chemin d'envoi des e-mails transactionnels critiques (code de connexion) | RG39–RG122 |
| 1670 | 17 | ↳ 18.1 Contexte | RG59–RG86 |
| 1687 | 7 | ↳ 18.2 Les deux questions posées |  |
| 1694 | 21 | ↳ 18.3 Question (a) — options | RG41–RG87 |
| 1715 | 24 | ↳ 18.4 Décision (a) : **(i) — appel synchrone dans la requête, avec cinq garde-fous** | RG46–RG64 |
| 1739 | 61 | ↳ 18.5 L'énumération de comptes — le point que l'envoi synchrone oblige à trancher | RG44–RG60 |
| 1800 | 11 | ↳ 18.6 Panne du fournisseur : ce qui se passe, et ce que personne ne doit croire | RG64–RG122 |
| 1811 | 43 | ↳ 18.7 Conséquence non évidente : **c'est `apps/api` qui envoie l'e-mail, pas Supabase Auth** | RG40–RG100 |
| 1854 | 32 | ↳ 18.8 Décision (b) : `leads.transactional_sends` est **un journal, et rien d'autre** | RG60 |
| 1886 | 27 | ↳ 18.9 La famine, et pourquoi elle est écartée par construction |  |
| 1913 | 34 | ↳ 18.10 Contrat d'implémentation — `POST /v1/auth/request-code` | RG44–RG91 |
| 1947 | 16 | ↳ 18.11 Conséquences | RG122 |
| 1963 | 9 | ↳ 18.12 Si l'on se trompe | RG46–RG98 |
| 1972 | 7 | ↳ 18.13 Réversibilité |  |
| 1979 | 30 | ↳ 18.14 Ce que cet addendum demande aux autres agents | RG60 |
| 2009 | 10 | ↳ Sources (vérifiées le 2026-09-19) |  |
| 2019 | 24 | 19. Addendum du 2026-09-24 — D57 : sauvegarde et restauration |  |
| 2043 | 334 | 20. Addendum du 2026-09-24 — D60 : surveillance de production, entièrement interne | RG98–RG165 |
| 2060 | 11 | ↳ 20.1 Le besoin, en deux questions |  |
| 2071 | 19 | ↳ 20.2 Ce qui existe déjà, et ce qui manque | RG98–RG126 |
| 2090 | 17 | ↳ 20.3 Options |  |
| 2107 | 14 | ↳ 20.4 Décision : six pièces, toutes internes |  |
| 2121 | 97 | ↳ 20.5 Comment chaque pièce fonctionne | RG165 |
| 2218 | 38 | ↳ 20.6 Signaux et seuils d'alerte | RG160 |
| 2256 | 23 | ↳ 20.7 La période de rodage — « surtout au début » |  |
| 2279 | 26 | ↳ 20.8 Ce qui n'entre jamais dans un journal ni dans le schéma `ops` |  |
| 2305 | 12 | ↳ 20.9 Ce que la décision ne couvre pas — risque accepté par le fondateur |  |
| 2317 | 31 | ↳ 20.10 Conséquences |  |
| 2348 | 9 | ↳ 20.11 Points à faire valider par le fondateur |  |
| 2357 | 13 | ↳ 20.12 Ce que cet addendum demande aux autres agents |  |
| 2370 | 7 | ↳ Sources (vérifiées le 2026-09-24) |  |
| 2377 | 410 | 21. Addendum du 2026-10-28 — D73 : charte KEO, mécanique technique (tokens, polices, gabarits) | RG7–RG107 |
| 2390 | 7 | ↳ 21.1 Vocabulaire |  |
| 2397 | 33 | ↳ 21.2 Frontière |  |
| 2430 | 125 | ↳ 21.3 Tokens : un fichier, deux chartes, un attribut |  |
| 2555 | 44 | ↳ 21.4 Polices |  |
| 2599 | 121 | ↳ 21.5 Gabarits de page | RG28–RG107 |
| 2720 | 23 | ↳ 21.6 Gardes et tests |  |
| 2743 | 7 | ↳ 21.7 Découpage |  |
| 2750 | 20 | ↳ 21.8 Risques et réversibilité | RG7 |
| 2770 | 11 | ↳ 21.9 Ce que cet addendum demande aux autres agents |  |
| 2781 | 6 | ↳ Sources (vérifiées le 2026-10-28) |  |

## 03-matrice-des-droits-et-rls.md (~72k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 54 | 27 | 0. Ce qu'il faut retenir si l'on ne lit qu'une page |  |
| 81 | 74 | 1. Les cinq rôles |  |
| 155 | 24 | 2. Conventions de lecture de la matrice |  |
| 179 | 719 | 3. La matrice des droits | RG1–RG166 |
| 181 | 55 | ↳ 3.1 Domaine `identity` — comptes, rôles, CGU, sessions | RG5 |
| 236 | 85 | ↳ 3.2 Domaine `profiles` — profils marque, profils créateur, pièces de vérification, badge | RG77–RG78 |
| 321 | 160 | ↳ 3.3 Domaine `campaigns` et `search` | RG1–RG101 |
| 481 | 237 | ↳ 3.4 Domaine `matching` et `messaging` | RG5–RG166 |
| 718 | 76 | ↳ 3.5 Domaines `billing` (pipeline commercial), `leads` et `backoffice` | RG1–RG39 |
| 794 | 28 | ↳ 3.6 Domaine `audit` — le registre |  |
| 822 | 76 | ↳ 3.7 Lectures additives du jalon RUD (Lot 3bis, D87, D93) | RG36–RG73 |
| 898 | 480 | 4. Les principes de Row Level Security | RG4–RG165 |
| 903 | 15 | ↳ P1 — Refus par défaut, sur toutes les tables, sans exception |  |
| 918 | 53 | ↳ P2 — L'API se connecte avec le rôle de l'utilisateur, jamais avec un rôle qui contourne la RLS |  |
| 971 | 22 | ↳ P3 — Le rôle métier est lu en base, jamais dans le jeton |  |
| 993 | 16 | ↳ P4 — Toute condition d'accès est **positive** et échoue en refus |  |
| 1009 | 34 | ↳ P5 — L'anonymisation est une séparation d'objets, doublée d'une absence de droit |  |
| 1043 | 22 | ↳ P6 — Aucune table métier dans le schéma `public` |  |
| 1065 | 203 | ↳ P7 — La liste **nommée et fermée** des opérations autorisées à s'élever | RG4–RG165 |
| 1268 | 52 | ↳ P8 — L'append-only est réel, pas conventionnel |  |
| 1320 | 11 | ↳ P9 — Ce que la RLS ne sait pas faire, et qui le fait à sa place |  |
| 1331 | 47 | ↳ P10 — Les politiques du Storage |  |
| 1378 | 140 | 5. La lecture d'une conversation par un agent non participant | RG132–RG134 |
| 1518 | 426 | 6. Réponse aux neuf points du §14.1 de `02-architecture-3-espaces.md` | RG57 |
| 1520 | 83 | ↳ 6.1 — Point 1 : D37 dans son ensemble | RG57 |
| 1603 | 35 | ↳ 6.2 — Point 2 : `aal2` vérifié dans les politiques RLS |  |
| 1638 | 20 | ↳ 6.3 — Point 3 : le rôle métier lu en base plutôt que dans le jeton |  |
| 1658 | 76 | ↳ 6.4 — Point 4 : le passe-plat |  |
| 1734 | 74 | ↳ 6.5 — Point 5 : les trois CSP et les en-têtes de sécurité |  |
| 1808 | 25 | ↳ 6.6 — Point 6 : l'exception E1, téléversement direct vers le Storage |  |
| 1833 | 31 | ↳ 6.7 — Point 7 : la liste des opérations autorisées à utiliser `service_role` |  |
| 1864 | 37 | ↳ 6.8 — Point 8 : les trois verrous du garde-fou `staging` |  |
| 1901 | 43 | ↳ 6.9 — Point 9 : inscription et récupération du second facteur du backoffice |  |
| 1944 | 32 | 7. L'isolement du backoffice |  |
| 1976 | 40 | 8. Les tests de sécurité exigés |  |
| 2016 | 62 | 9. Verdict d'étape | RG49–RG55 |
| 2078 | 41 | 10. Ce qui sort de mon périmètre |  |
| 2119 | 17 | 11. Mises à jour attendues dans les autres documents |  |

## 04-modele-de-donnees-mvp.md (~170k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 174 | 38 | 0. Résumé pour le fondateur |  |
| 212 | 17 | 1. Les dix règles qui gouvernent ce modèle |  |
| 229 | 57 | 2. Vue d'ensemble |  |
| 286 | 116 | 3. Conventions communes |  |
| 402 | 409 | 4. Le socle transverse — `influx`, `reference`, `audit` | RG1–RG115 |
| 404 | 65 | ↳ 4.1 `influx` — fonctions de contexte |  |
| 469 | 99 | ↳ 4.2 `reference` — les listes fermées partagées | RG18–RG115 |
| 568 | 243 | ↳ 4.3 `audit` — le registre chaîné | RG1–RG109 |
| 811 | 4985 | 5. Le schéma, domaine par domaine | RG2–RG166 |
| 813 | 448 | ↳ 5.1 `identity` — comptes, rôles, CGU, consentement, santé de l'adresse (Lots 0 et 1) | RG18–RG106 |
| 1261 | 281 | ↳ 5.2 `profiles` — le profil marque et le profil créateur en trois objets (Lot 2) | RG7–RG86 |
| 1542 | 167 | ↳ 5.3 `verification` — preuves, badge, péremption (Lot 2) | RG34–RG78 |
| 1709 | 450 | ↳ 5.4 `campaigns` — campagnes et blocs (Lot 3) | RG3–RG103 |
| 2159 | 338 | ↳ 5.5 `search` — journal de recherche et sélections (Lot 3) | RG2–RG101 |
| 2497 | 968 | ↳ 5.6 `matching` — l'objet pivot (Lot 4) | RG28–RG119 |
| 3465 | 1148 | ↳ 5.7 `messaging` — la conversation à trois (Lot 4) | RG13–RG166 |
| 4613 | 365 | ↳ 5.8 `leads` — la file de synchronisation (Lot 1) | RG35–RG163 |
| 4978 | 381 | ↳ 5.9 `billing` — les taux (vides) et les affaires | RG33–RG95 |
| 5359 | 394 | ↳ 5.10 `backoffice` — pilotage interne | RG6–RG131 |
| 5753 | 43 | ↳ 5.11 Le stockage de fichiers (Cloudflare R2, D90 — gardes SQL `storage.*` conservées) |  |
| 5796 | 207 | 6. Les politiques RLS — principes et exemples | RG122 |
| 6003 | 282 | 7. Réponse aux six points du §14.2 du document `02` |  |
| 6285 | 38 | 8. Les règles argent, même sans calcul au MVP |  |
| 6323 | 136 | 9. Conservation, suppression, anonymisation | RG3–RG112 |
| 6459 | 165 | 10. Les index, et la requête qui justifie chacun | RG8–RG134 |
| 6624 | 212 | 11. Plan de migrations | RG1–RG163 |
| 6836 | 177 | 12. Ce qui reste ouvert | RG22–RG123 |
| 7013 | 36 | 13. Impacts sur le code existant | RG11–RG72 |
| 7049 | 44 | 14. Checklist de la skill `supabase-schema` | RG106 |

## 05-spec-inscription-et-leads.md (~42k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 29 | 19 | Besoin |  |
| 48 | 19 | Acteurs |  |
| 67 | 58 | User stories |  |
| 125 | 677 | Règles de gestion | RG1–RG162 |
| 127 | 46 | ↳ A — Parcours général et portes d'entrée | RG1–RG113 |
| 173 | 39 | ↳ B — Champs de l'inscription annonceur | RG11–RG16 |
| 212 | 37 | ↳ C — Champs de l'inscription créateur | RG11–RG81 |
| 249 | 30 | ↳ D — Conditions générales et versions | RG23–RG29 |
| 279 | 46 | ↳ E — Consentement marketing | RG30–RG94 |
| 325 | 95 | ↳ F — Connexion par code à 6 chiffres | RG39–RG157 |
| 420 | 39 | ↳ G — L'e-mail qui n'arrive pas | RG59–RG65 |
| 459 | 33 | ↳ H — Routage et rôles après vérification | RG66–RG71 |
| 492 | 121 | ↳ I — Pipeline de leads | RG37–RG162 |
| 613 | 33 | ↳ J — Désinscriptions dans les deux sens | RG78–RG96 |
| 646 | 96 | ↳ K — Backoffice v0 | RG63–RG162 |
| 742 | 60 | ↳ L — États d'écran, messages et accessibilité | RG109–RG115 |
| 802 | 101 | Cas limites | RG1–RG113 |
| 903 | 279 | Critères d'acceptation | RG79–RG112 |
| 1182 | 70 | Impacts | RG6–RG108 |
| 1252 | 20 | Hors périmètre | RG12–RG85 |
| 1272 | 25 | Questions ouvertes | RG6–RG108 |
| 1297 | 55 | Additif du 2026-09-24 — Invitation par un commercial (D54) et source d'acquisition (D55) | RG88–RG123 |
| 1352 | 43 | Additif du 2026-09-25 — Consentement obligatoire à l'inscription (D63) | RG11–RG127 |
| 1395 | 330 | Additif du 2026-09-27 — Précisions du J3 : phrase de correspondance, e-mail du code, messages, signal « navigateur inconnu » *(J3, 2026-09-27)* | RG9–RG159 |
| 1404 | 130 | ↳ Phrase de correspondance — précise RG48 | RG46–RG156 |
| 1534 | 17 | ↳ E-mail du code — précise RG49 | RG102–RG158 |
| 1551 | 69 | ↳ Messages de l'écran minimal du J3 — précise RG112 et RG113 | RG44–RG140 |
| 1620 | 35 | ↳ Signal « navigateur inconnu » — remplace « pays inhabituel » au MVP (EC-43) | RG55–RG157 |
| 1655 | 16 | ↳ Cas limites du J3 | RG41–RG141 |
| 1671 | 43 | ↳ Critères d'acceptation du J3 | RG133 |
| 1714 | 11 | ↳ Questions ouvertes du J3 | RG48–RG158 |
| 1725 | 209 | Additif du 2026-10-17 — Une configuration de synchronisation manquante est un incident, jamais un cas normal (D67) | RG37–RG164 |

## 06-criteres-profil-marque.md (~25k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 37 | 20 | Besoin |  |
| 57 | 17 | Acteurs |  |
| 74 | 48 | User stories |  |
| 122 | 603 | Règles de gestion | RG1–RG101 |
| 124 | 93 | ↳ A — Portée, états et publication | RG1–RG73 |
| 217 | 92 | ↳ B — Bloc 1 : identité publique | RG9–RG80 |
| 309 | 50 | ↳ C — Bloc 2 : attentes de collaboration | RG5–RG34 |
| 359 | 71 | ↳ D — Bloc 3 : interlocuteur, et masquage symétrique (D40) | RG29–RG80 |
| 430 | 64 | ↳ E — Bloc 4 : champs internes et badge « Marque vérifiée » | RG46–RG101 |
| 494 | 48 | ↳ F — Indicateur de complétude | RG5–RG62 |
| 542 | 58 | ↳ G — Backoffice : validation, correction, supervision | RG52–RG72 |
| 600 | 62 | ↳ H — Ce qu'un créateur voit d'une marque, avant et après | RG2–RG77 |
| 662 | 63 | ↳ I — Leads, messages et accessibilité | RG9–RG85 |
| 725 | 102 | Cas limites | RG4–RG83 |
| 827 | 186 | Critères d'acceptation | RG42–RG84 |
| 1013 | 71 | Impacts | RG7–RG79 |
| 1084 | 20 | Hors périmètre | RG4–RG44 |
| 1104 | 16 | Questions ouvertes | RG8–RG100 |

## 07-criteres-profil-createur-reseaux-audience.md (~47k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 50 | 21 | Besoin |  |
| 71 | 18 | Acteurs |  |
| 89 | 63 | User stories |  |
| 152 | 1114 | Règles de gestion | RG1–RG155 |
| 154 | 100 | ↳ A — Portée, états et publication | RG1–RG96 |
| 254 | 140 | ↳ B — Les trois couches, et le tableau central des champs | RG8–RG115 |
| 394 | 47 | ↳ C — Bloc 1 : alias, titre court, bio | RG23–RG96 |
| 441 | 42 | ↳ D — Bloc 2 : thématiques, ton, langues, résidence | RG15–RG40 |
| 483 | 74 | ↳ E — Bloc 3 : réseaux sociaux, une ligne par réseau | RG22–RG54 |
| 557 | 82 | ↳ E bis — Les trois métriques prioritaires (D61, additif du 2026-09-25) | RG4–RG119 |
| 639 | 152 | ↳ E ter — Étape 3 : la liste des réseaux et une page par réseau (D100, ajouté par `RUH-00`, D101, 2026-12-10) | RG4–RG139 |
| 791 | 42 | ↳ F — Bloc 4 : audience | RG48–RG63 |
| 833 | 69 | ↳ F bis — Étape 4 : liste des audiences et page par réseau (D107) *(ajouté par `RUH-R6b`, 2026-12-13)* | RG9–RG155 |
| 902 | 91 | ↳ G — Bloc 5 : offre, tarifs indicatifs et net créateur estimé | RG4–RG76 |
| 993 | 49 | ↳ H — Bloc 6 : portfolio | RG27–RG85 |
| 1042 | 48 | ↳ I — Bloc 7 : complétude | RG4–RG91 |
| 1090 | 63 | ↳ J — Backoffice : validation, modération, badges, correction | RG61–RG101 |
| 1153 | 49 | ↳ K — Ce qu'une marque voit d'un créateur, avant et après | RG37–RG119 |
| 1202 | 64 | ↳ L — Leads, messages, états d'écran et accessibilité | RG21–RG119 |
| 1266 | 134 | Cas limites | RG4–RG119 |
| 1400 | 371 | Critères d'acceptation | RG4–RG155 |
| 1402 | 24 | ↳ Création, couches et champs |  |
| 1426 | 13 | ↳ Présentation et modération des textes |  |
| 1439 | 53 | ↳ Réseaux |  |
| 1492 | 20 | ↳ Audience |  |
| 1512 | 37 | ↳ Offre, tarifs et net créateur estimé |  |
| 1549 | 29 | ↳ Portfolio |  |
| 1578 | 29 | ↳ États, validation, refus, visibilité |  |
| 1607 | 44 | ↳ Révélation, complétude, leads et états d'écran | RG87–RG112 |
| 1651 | 120 | ↳ Métriques prioritaires (D61, additif du 2026-09-25) | RG4–RG155 |
| 1771 | 100 | Impacts | RG3–RG119 |
| 1871 | 22 | Hors périmètre | RG31–RG103 |
| 1893 | 23 | Questions ouvertes | RG4–RG119 |

## 08-verification-et-badge.md (~34k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 47 | 20 | Besoin |  |
| 67 | 19 | Acteurs |  |
| 86 | 52 | User stories |  |
| 138 | 662 | Règles de gestion | RG1–RG115 |
| 140 | 78 | ↳ A — Ce que le badge affirme, et ce qu'il n'affirme pas | RG1–RG50 |
| 218 | 62 | ↳ B — Les trois niveaux, et ce que chacun débloque | RG11–RG113 |
| 280 | 46 | ↳ C — Prouver la propriété d'un compte | RG14–RG78 |
| 326 | 74 | ↳ D — Prouver l'audience : pièces acceptées et fraîcheur | RG12–RG115 |
| 400 | 77 | ↳ E — La procédure de l'agent, pas à pas | RG12–RG88 |
| 477 | 43 | ↳ F — Motifs de refus : liste fermée et messages | RG12–RG66 |
| 520 | 47 | ↳ G — La file de vérification : entrée, tri, verrou, SLA | RG12–RG68 |
| 567 | 86 | ↳ H — Péremption, rafraîchissement, retrait, contestation | RG2–RG80 |
| 653 | 76 | ↳ I — Stockage des pièces, données de tiers, publication | RG57–RG92 |
| 729 | 71 | ↳ J — Messages, notifications, états d'écran, accessibilité | RG65–RG101 |
| 800 | 133 | Cas limites | RG5–RG101 |
| 933 | 250 | Critères d'acceptation | RG27–RG93 |
| 1183 | 93 | Impacts | RG4–RG101 |
| 1276 | 23 | Hors périmètre | RG9–RG80 |
| 1299 | 16 | Questions ouvertes | RG10–RG100 |

## 09-criteres-campagne.md (~36k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 48 | 24 | Besoin |  |
| 72 | 17 | Acteurs |  |
| 89 | 59 | User stories |  |
| 148 | 778 | Règles de gestion | RG1–RG110 |
| 150 | 109 | ↳ A — Portée, états, publication | RG1–RG98 |
| 259 | 63 | ↳ B — Bloc 1 : identification | RG16–RG90 |
| 322 | 58 | ↳ C — Bloc 2 : produit, dotation et divulgation | RG15–RG86 |
| 380 | 70 | ↳ D — Bloc 3 : livrables, droits d'usage et exclusivité | RG5–RG78 |
| 450 | 50 | ↳ E — Bloc 4 : audience visée | RG23–RG60 |
| 500 | 121 | ↳ F — Bloc 5 : budget | RG24–RG109 |
| 621 | 38 | ↳ G — Bloc 6 : calendrier | RG5–RG75 |
| 659 | 49 | ↳ H — Bloc 7 : candidature | RG9–RG102 |
| 708 | 105 | ↳ I — Bloc 8 : interne, secteurs sensibles et backoffice | RG6–RG97 |
| 813 | 42 | ↳ J — Ce qu'un créateur voit d'une campagne | RG7–RG102 |
| 855 | 71 | ↳ K — Leads, messages, états d'écran et accessibilité | RG103–RG110 |
| 926 | 115 | Cas limites | RG4–RG108 |
| 1041 | 298 | Critères d'acceptation | RG104–RG109 |
| 1339 | 112 | Impacts | RG6–RG105 |
| 1451 | 24 | Hors périmètre | RG22–RG82 |
| 1475 | 21 | Questions ouvertes | RG6–RG84 |

## 10-recherche-createurs-anonymisee.md (~36k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 56 | 23 | Besoin |  |
| 79 | 17 | Acteurs | RG105 |
| 96 | 54 | User stories |  |
| 150 | 846 | Règles de gestion | RG1–RG117 |
| 152 | 52 | ↳ A — Périmètre, ouverture de la recherche et principes | RG1–RG105 |
| 204 | 176 | ↳ B — Les facettes | RG6–RG117 |
| 380 | 59 | ↳ C — Exclusions automatiques | RG3–RG84 |
| 439 | 102 | ↳ D — Tri par défaut, explication et cas froid | RG14–RG73 |
| 541 | 114 | ↳ E — La carte anonyme et les deux actions | RG15–RG113 |
| 655 | 71 | ↳ F — Seuil de k-anonymat et porte de sortie commerciale | RG31–RG78 |
| 726 | 80 | ↳ G — Garde-fous anti-ré-identification et anti-aspiration | RG6–RG79 |
| 806 | 67 | ↳ H — La vue commerciale identifiée | RG16–RG78 |
| 873 | 36 | ↳ I — La règle d'implémentation, écrite noir sur blanc | RG22–RG82 |
| 909 | 51 | ↳ J — Intervention humaine, mesure et évolution | RG11–RG88 |
| 960 | 36 | ↳ K — Messages affichés (français et anglais) | RG41–RG89 |
| 996 | 115 | Cas limites | RG1–RG92 |
| 1111 | 293 | Critères d'acceptation | RG12–RG117 |
| 1404 | 62 | Impacts | RG2–RG89 |
| 1466 | 19 | Hors périmètre | RG6–RG105 |
| 1485 | 26 | Questions ouvertes | RG1–RG86 |

## 11-recherche-campagnes-et-candidature.md (~30k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 62 | 24 | Besoin |  |
| 86 | 18 | Acteurs |  |
| 104 | 56 | User stories |  |
| 160 | 695 | Règles de gestion | RG1–RG116 |
| 162 | 59 | ↳ A — Portée, vocabulaire et principes | RG1–RG72 |
| 221 | 99 | ↳ B — Le fil des campagnes ouvertes | RG7–RG80 |
| 320 | 55 | ↳ C — Filtres, tri et pagination | RG15–RG36 |
| 375 | 47 | ↳ D — Ce qu'un créateur ne voit jamais | RG18–RG104 |
| 422 | 100 | ↳ E — Le contenu d'une candidature | RG3–RG103 |
| 522 | 49 | ↳ F — Plafonds de candidature | RG26–RG92 |
| 571 | 71 | ↳ G — Les états d'une candidature | RG11–RG82 |
| 642 | 25 | ↳ H — La restriction « réservée aux profils dont l'audience est vérifiée » | RG11–RG87 |
| 667 | 80 | ↳ I — La file de validation, et ce qui distingue une candidature d'une demande de contact | RG75–RG99 |
| 747 | 45 | ↳ J — Notifications | RG40–RG108 |
| 792 | 63 | ↳ K — Leads, messages, états d'écran et accessibilité | RG9–RG116 |
| 855 | 111 | Cas limites | RG2–RG110 |
| 966 | 240 | Critères d'acceptation | RG15–RG113 |
| 1206 | 76 | Impacts | RG15–RG98 |
| 1282 | 19 | Hors périmètre | RG17 |
| 1301 | 19 | Questions ouvertes | RG15–RG110 |

## 12-messagerie-a-trois.md (~36k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 72 | 20 | Besoin |  |
| 92 | 19 | Acteurs |  |
| 111 | 50 | User stories |  |
| 161 | 602 | Règles de gestion | RG1–RG160 |
| 163 | 81 | ↳ A. Le fil, ses participants et leur affichage | RG1–RG160 |
| 244 | 67 | ↳ B. Le cycle de vie du fil | RG15–RG26 |
| 311 | 40 | ↳ C. Ce que chacun voit une fois la conversation ouverte | RG27–RG34 |
| 351 | 88 | ↳ D. Écrire un message | RG35–RG50 |
| 439 | 77 | ↳ E. Lire un fil | RG51–RG154 |
| 516 | 76 | ↳ F. Les documents joints | RG65–RG139 |
| 592 | 49 | ↳ G. Signalement et blocage | RG28–RG89 |
| 641 | 54 | ↳ H. Les notifications | RG5–RG100 |
| 695 | 43 | ↳ I. Le statut juridique des échanges | RG101–RG107 |
| 738 | 25 | ↳ J. Conservation et suppression | RG103–RG112 |
| 763 | 36 | Cas limites | RG8–RG109 |
| 799 | 231 | Critères d'acceptation | RG103 |
| 1030 | 78 | Impacts | RG17–RG104 |
| 1108 | 24 | Hors périmètre | RG28–RG32 |
| 1132 | 23 | Questions ouvertes | RG22–RG103 |
| 1155 | 456 | Additif du 2026-09-24 — Les apartés (D47) | RG2–RG152 |
| 1208 | 230 | ↳ K. Les apartés | RG2–RG146 |
| 1438 | 22 | ↳ Cas limites des apartés | RG9–RG144 |
| 1460 | 96 | ↳ Critères d'acceptation des apartés | RG43–RG141 |
| 1556 | 44 | ↳ Impacts des apartés | RG114–RG146 |
| 1600 | 11 | ↳ Questions ouvertes des apartés | RG37–RG152 |
| 1611 | 161 | Additif du 2026-12-19 — D112 et D30 | RG20–RG166 |

## 13-file-de-validation-et-mise-en-relation.md (~36k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 53 | 28 | Besoin |  |
| 81 | 18 | Acteurs |  |
| 99 | 56 | User stories |  |
| 155 | 850 | Règles de gestion | RG1–RG119 |
| 157 | 69 | ↳ A — Périmètre, vocabulaire et principes | RG1–RG71 |
| 226 | 78 | ↳ B — L'entrée dans la file | RG9–RG88 |
| 304 | 66 | ↳ C — L'écran de décision et la prise en charge | RG27–RG92 |
| 370 | 72 | ↳ D — Les trois actions du commercial | RG5–RG97 |
| 442 | 101 | ↳ E — La proposition INFLUXX | RG2–RG73 |
| 543 | 132 | ↳ F — L'écran d'acceptation et la révélation d'identité | RG13–RG81 |
| 675 | 78 | ↳ G — Les deux refus, qu'il ne faut jamais confondre | RG42–RG94 |
| 753 | 58 | ↳ H — Relances, délais et expiration | RG26–RG99 |
| 811 | 63 | ↳ I — Le cycle de vie complet d'une mise en relation | RG33–RG104 |
| 874 | 53 | ↳ J — Alertes et supervision du commercial | RG8–RG110 |
| 927 | 78 | ↳ K — Notifications, e-mails, leads et accessibilité | RG78–RG119 |
| 1005 | 108 | Cas limites | RG1–RG114 |
| 1113 | 280 | Critères d'acceptation | RG100–RG119 |
| 1393 | 21 | Frontière avec le document `12` (messagerie à trois) | RG33–RG75 |
| 1414 | 40 | La checklist CGU, pour le juriste | RG5–RG87 |
| 1454 | 104 | Impacts | RG2–RG114 |
| 1558 | 19 | Hors périmètre | RG11–RG61 |
| 1577 | 23 | Questions ouvertes | RG26–RG103 |

## 14-pipeline-commercial.md (~28k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 53 | 27 | Besoin |  |
| 80 | 16 | Acteurs |  |
| 96 | 36 | User stories |  |
| 132 | 663 | Règles de gestion | RG1–RG112 |
| 134 | 74 | ↳ A. Naissance de l'affaire | RG1–RG112 |
| 208 | 108 | ↳ B. Les états et leurs transitions | RG9–RG89 |
| 316 | 152 | ↳ C. Les champs saisis | RG4–RG69 |
| 468 | 35 | ↳ D. Ce que l'application refuse de faire | RG32–RG52 |
| 503 | 76 | ↳ E. Encaissements, écart et relances | RG8–RG79 |
| 579 | 48 | ↳ F. Suivi, listes et totaux | RG37–RG74 |
| 627 | 43 | ↳ G. Corrections, audit et écriture inverse | RG75–RG83 |
| 670 | 26 | ↳ H. Indicateurs | RG47–RG89 |
| 696 | 35 | ↳ I. Export | RG90–RG94 |
| 731 | 36 | ↳ J. Contournement et manque à gagner | RG18–RG100 |
| 767 | 28 | ↳ K. Réouverture d'une conversation close `affaire_signee` | RG3–RG104 |
| 795 | 96 | Exemple chiffré de référence | RG38 |
| 891 | 36 | Cas limites | RG1–RG81 |
| 927 | 249 | Critères d'acceptation | RG2–RG66 |
| 1176 | 83 | Impacts | RG1–RG74 |
| 1259 | 20 | Hors périmètre | RG25–RG90 |
| 1279 | 20 | Questions ouvertes | RG3–RG104 |
| 1299 | 24 | Ce qui change en V2 |  |
| 1323 | 55 | Additif du 2026-09-24 — Suivi de livraison (D52) et relations préexistantes (D53) | RG2–RG112 |

## 15-backoffice-files-et-supervision.md (~46k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 29 | 21 | Besoin |  |
| 50 | 16 | Acteurs |  |
| 66 | 49 | User stories |  |
| 115 | 952 | Règles de gestion | RG1–RG161 |
| 117 | 71 | ↳ A — Portée, principes et vocabulaire | RG1–RG13 |
| 188 | 90 | ↳ B — Le tableau de bord | RG5–RG108 |
| 278 | 114 | ↳ C — Le catalogue unique des files | RG6–RG104 |
| 392 | 108 | ↳ D — La fiche de compte | RG17–RG108 |
| 500 | 78 | ↳ E — Suspension, réactivation, réattribution | RG26–RG95 |
| 578 | 84 | ↳ F — Le catalogue central des alertes | RG2–RG161 |
| 662 | 112 | ↳ G — Les demandes relatives aux données personnelles | RG57–RG160 |
| 774 | 49 | ↳ H — Les actions de masse | RG2–RG102 |
| 823 | 40 | ↳ I — Les exports | RG81–RG106 |
| 863 | 72 | ↳ J — La gestion des comptes internes | RG60–RG108 |
| 935 | 41 | ↳ K — Ce qu'un rôle interne ne peut jamais faire | RG7–RG111 |
| 976 | 91 | ↳ L — Densité, accessibilité et langue | RG11–RG124 |
| 1067 | 44 | Cas limites | RG4–RG116 |
| 1111 | 304 | Critères d'acceptation | RG16–RG109 |
| 1113 | 33 | ↳ Tableau de bord | RG16–RG18 |
| 1146 | 43 | ↳ Catalogue et règles communes des files | RG29 |
| 1189 | 35 | ↳ Fiche de compte | RG48 |
| 1224 | 39 | ↳ Suspension, réactivation, réattribution |  |
| 1263 | 24 | ↳ Alertes |  |
| 1287 | 41 | ↳ Demandes relatives aux données personnelles | RG81 |
| 1328 | 33 | ↳ Actions de masse et exports |  |
| 1361 | 22 | ↳ Comptes internes | RG107 |
| 1383 | 32 | ↳ Interdits, densité et accessibilité | RG43–RG109 |
| 1415 | 102 | Impacts | RG8–RG125 |
| 1517 | 21 | Hors périmètre | RG10–RG100 |
| 1538 | 29 | Questions ouvertes | RG19–RG111 |
| 1567 | 162 | Additif du document 16 (2026-09-19) | RG9–RG131 |
| 1729 | 48 | Additif du J9 (2026-10-21) — alertes techniques de D60 | RG46–RG165 |

## 16-backoffice-emails-brevo.md (~54k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 48 | 32 | Besoin | RG9–RG78 |
| 80 | 20 | Acteurs | RG90 |
| 100 | 57 | User stories | RG35 |
| 157 | 1514 | Règles de gestion | RG1–RG162 |
| 159 | 94 | ↳ A — Portée, vocabulaire et principes | RG1–RG93 |
| 253 | 154 | ↳ B — Le parcours d'envoi de masse, écran par écran | RG4–RG102 |
| 407 | 52 | ↳ C — Source 1 : les contacts de la plateforme | RG22–RG93 |
| 459 | 62 | ↳ D — Source 2 : un segment Brevo | RG9–RG50 |
| 521 | 120 | ↳ E — Source 3 : la saisie libre, unitaire | RG9–RG123 |
| 641 | 82 | ↳ F — La bibliothèque de modèles | RG14–RG78 |
| 723 | 48 | ↳ G — La cadence maximale par contact | RG3–RG84 |
| 771 | 183 | ↳ H — Les e-mails transactionnels | RG3–RG162 |
| 954 | 71 | ↳ H bis — Textes des deux e-mails de sécurité *(J3, 2026-09-27)* | RG9–RG159 |
| 1025 | 133 | ↳ H ter — Texte de l'accusé de réception d'une demande d'export, et réponse à un effacement *(J7, 2026-10-14 ; D72, 2026-10-27)* | RG57–RG160 |
| 1158 | 56 | ↳ I — Ce qui remonte de Brevo, et sous quelle forme | RG55–RG146 |
| 1214 | 96 | ↳ J — Le garde-fou d'environnement et l'interrupteur d'urgence | RG9–RG148 |
| 1310 | 65 | ↳ K — La supervision | RG15–RG134 |
| 1375 | 36 | ↳ L — Ce qui ne doit jamais partir dans un e-mail | RG3–RG137 |
| 1411 | 215 | ↳ M — Le contrat d'interface avec Brevo | RG9–RG161 |
| 1626 | 45 | ↳ N — Messages, langue et accessibilité | RG11–RG155 |
| 1671 | 51 | Cas limites | RG7–RG146 |
| 1722 | 435 | Critères d'acceptation | RG85–RG160 |
| 1724 | 68 | ↳ Le parcours d'envoi de masse |  |
| 1792 | 36 | ↳ Source 1 — contacts de la plateforme |  |
| 1828 | 29 | ↳ Source 2 — segment Brevo |  |
| 1857 | 51 | ↳ Source 3 — saisie libre |  |
| 1908 | 26 | ↳ Les modèles |  |
| 1934 | 22 | ↳ La cadence |  |
| 1956 | 69 | ↳ Les e-mails transactionnels | RG85–RG160 |
| 2025 | 23 | ↳ Le suivi des résultats |  |
| 2048 | 29 | ↳ Environnement et interrupteur d'urgence |  |
| 2077 | 25 | ↳ La supervision |  |
| 2102 | 39 | ↳ Les interdits et le contrat d'interface | RG135 |
| 2141 | 16 | ↳ Langue et accessibilité | RG155 |
| 2157 | 88 | Impacts | RG6–RG146 |
| 2245 | 19 | Hors périmètre | RG44–RG107 |
| 2264 | 27 | Questions ouvertes | RG9–RG160 |

## 17-parcours-et-ecrans-espaces-membres.md (~71k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 39 | 32 | 0. Conventions de lecture | RG7–RG73 |
| 71 | 54 | 1. Cadrage : populations, tâches, enseignements du benchmark | RG2–RG117 |
| 125 | 221 | 2. Architecture de l'information des deux espaces | RG1–RG140 |
| 346 | 296 | 3. Le parcours d'inscription et de connexion | RG2–RG140 |
| 642 | 744 | 4. Espace marque | RG1–RG161 |
| 649 | 52 | ↳ 4.1 M1 — Accueil marque | RG4–RG101 |
| 701 | 146 | ↳ 4.2 M2 — Profil marque : complétion progressive et couches visibles | RG2–RG102 |
| 847 | 121 | ↳ 4.3 M3 — Créer une campagne : 8 blocs, 5 étapes, un brouillon permanent | RG4–RG110 |
| 968 | 144 | ↳ 4.4 M4 — Recherche de créateurs anonymisée | RG1–RG65 |
| 1112 | 57 | ↳ 4.5 M5 — Demander une mise en relation | RG15–RG116 |
| 1169 | 56 | ↳ 4.6 M6 — Suivi des demandes et des mises en relation | RG73–RG111 |
| 1225 | 102 | ↳ 4.7 M7 — La conversation à trois (spécification commune, vocabulaire par rôle) | RG7–RG161 |
| 1327 | 29 | ↳ 4.8 M8 — Les documents joints | RG65–RG74 |
| 1356 | 30 | ↳ 4.9 Les autres écrans de l'espace marque | RG3–RG102 |
| 1386 | 658 | 5. Espace créateur | RG1–RG153 |
| 1397 | 56 | ↳ 5.1 C1 — Accueil créateur | RG4–RG99 |
| 1453 | 137 | ↳ 5.2 C2 — Profil créateur : sept blocs, trois couches, une complétude honnête | RG8–RG153 |
| 1590 | 118 | ↳ 5.3 C3 — Réseaux, preuves et badges | RG1–RG117 |
| 1708 | 70 | ↳ 5.4 C4 — Mon offre et mes tarifs : l'écran de la transparence financière | RG22–RG73 |
| 1778 | 68 | ↳ 5.5 C5 — Le fil des campagnes | RG15–RG60 |
| 1846 | 119 | ↳ 5.6 C6 et C7 — Fiche de campagne et candidature | RG4–RG81 |
| 1965 | 56 | ↳ 5.7 C8 — Mes candidatures : les huit états | RG67–RG78 |
| 2021 | 23 | ↳ 5.8 C9 — Conversation, et les autres écrans créateur | RG5–RG102 |
| 2044 | 186 | 6. Écrans transverses | RG14–RG143 |
| 2230 | 273 | 7. Les deux écrans qui portent la valeur et le risque | RG4–RG113 |
| 2503 | 105 | 8. Tokens |  |
| 2608 | 36 | 9. Écarts et manques constatés | RG2–RG112 |
| 2644 | 46 | 10. Ce qui reste à valider | RG6–RG109 |
| 2690 | 51 | 11. Récapitulatif des écrans spécifiés |  |

## 17b-parcours-et-ecrans-backoffice.md (~69k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 31 | 31 | 0. Conventions de lecture | RG1–RG124 |
| 62 | 328 | 1. Architecture de l'information | RG12–RG127 |
| 64 | 20 | ↳ 1.1 Le problème à résoudre | RG116 |
| 84 | 28 | ↳ 1.2 Le rail de navigation | RG18–RG93 |
| 112 | 52 | ↳ 1.3 Regroupement des 16 files | RG26–RG125 |
| 164 | 35 | ↳ 1.4 Ce qui est visible en permanence | RG28–RG127 |
| 199 | 31 | ↳ 1.5 La recherche globale | RG34–RG121 |
| 230 | 44 | ↳ 1.6 Tableau de bord, par rôle | RG12–RG32 |
| 274 | 116 | ↳ 1.7 Gabarit de page : rail à gauche, bande de tête, vue téléphone *(D73, 2026-10-28)* |  |
| 390 | 260 | 2. Anatomie standard d'une file | RG7–RG130 |
| 650 | 1380 | 3. Écrans clés en détail | RG2–RG165 |
| 652 | 123 | ↳ 3.1 Décision sur une demande de contact ou une candidature | RG32–RG115 |
| 775 | 136 | ↳ 3.2 La proposition INFLUXX — l'écran le plus important du backoffice | RG52–RG116 |
| 911 | 107 | ↳ 3.3 La recherche de créateurs en vue identifiée | RG2–RG119 |
| 1018 | 158 | ↳ 3.4 La conversation à trois, vue backoffice | RG13–RG163 |
| 1176 | 86 | ↳ 3.5 Fiche de compte marque | RG4–RG123 |
| 1262 | 60 | ↳ 3.6 Fiche de compte créateur | RG42–RG119 |
| 1322 | 63 | ↳ 3.7 Vérification d'un profil et attribution du badge | RG27–RG70 |
| 1385 | 61 | ↳ 3.8 Validation d'une campagne, et revue renforcée | RG85 |
| 1446 | 89 | ↳ 3.9 L'affaire — pipeline commercial | RG4–RG109 |
| 1535 | 79 | ↳ 3.10 Le parcours d'envoi d'e-mails — sept écrans | RG15–RG127 |
| 1614 | 44 | ↳ 3.11 Supervision des leads et adresses injoignables | RG23–RG106 |
| 1658 | 48 | ↳ 3.12 Demandes relatives aux données personnelles | RG75–RG95 |
| 1706 | 106 | ↳ 3.13 Comptes internes, compte de secours, double validation | RG9–RG118 |
| 1812 | 174 | ↳ 3.14 Connexion, activation du second facteur et codes de secours *(J3, 2026-09-27)* |  |
| 1986 | 44 | ↳ 3.15 Santé technique *(additif du J9, 2026-10-27, EC-J9-5)* | RG68–RG165 |
| 2030 | 216 | 4. Composants transverses | RG4–RG129 |
| 2246 | 46 | 5. Vérification du chronométrage | RG27–RG73 |
| 2292 | 112 | 6. Extensions de tokens proposées | RG64–RG120 |
| 2404 | 82 | 7. Incohérences relevées, écarts d'implémentation, points à valider | RG4–RG147 |
| 2486 | 63 | 8. Récapitulatif — les écrans spécifiés |  |

## 18-plan-de-test-mvp.md (~70k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 34 | 23 | 0. Ce qu'il faut retenir si l'on ne lit qu'une page |  |
| 57 | 41 | 1. En-tête : portée, public, limites |  |
| 98 | 136 | 2. Les zones critiques, par gravité décroissante |  |
| 234 | 621 | 3. Les tests exigés par `expert-cybersecurite`, traduits en cas exécutables | RG15–RG148 |
| 286 | 47 | ↳ T1 — Anonymisation de bout en bout, sur la charge utile brute |  |
| 333 | 89 | ↳ T2 — RLS par rôle et par table, et échec de la CI sur toute table non déclarée |  |
| 422 | 56 | ↳ T3 — Inviolabilité du registre et détection d'altération de chaîne |  |
| 478 | 51 | ↳ T4 — Aucun rôle d'exécution ne porte `BYPASSRLS` |  |
| 529 | 28 | ↳ T5 — Journalisation des lectures de conversation (A10) |  |
| 557 | 33 | ↳ T6 — Opérations élevées : la liste fermée est réellement fermée |  |
| 590 | 26 | ↳ T7 — Le passe-plat |  |
| 616 | 27 | ↳ T8 — Authentification |  |
| 643 | 24 | ↳ T9 — Storage (Cloudflare R2 & gardes SQL, `D90`) | RG15 |
| 667 | 20 | ↳ T10 — En-têtes et politique de sécurité de contenu |  |
| 687 | 14 | ↳ T11 — Secrets |  |
| 701 | 13 | ↳ T12 — Dépendances |  |
| 714 | 17 | ↳ T13 — Messages d'erreur et journaux |  |
| 731 | 14 | ↳ T14 — Références directes non contrôlées (IDOR) |  |
| 745 | 14 | ↳ T15 — Limitation de débit |  |
| 759 | 37 | ↳ T16 — Aucun calcul de commission |  |
| 796 | 48 | ↳ T17 — Garde-fou `staging` | RG116–RG148 |
| 844 | 11 | ↳ 3.1 Récapitulatif des contrôles X1 à X4 |  |
| 855 | 189 | 4. Les tests métier, en complément des 17 | RG160–RG164 |
| 1044 | 76 | 5. Le sort des gardes existantes de `apps/web` | RG7 |
| 1120 | 149 | 6. Le corpus de test de la détection de coordonnées |  |
| 1269 | 43 | 7. Le parcours de bout en bout du Lot 6 |  |
| 1312 | 31 | 8. Ce qui n'est pas couvert, et pourquoi |  |
| 1343 | 60 | 9. Ce qui remonte |  |
| 1403 | 230 | 10. La définition du « prêt à livrer », lot par lot | RG47–RG162 |
| 1633 | 21 | 11. Verdict |  |
| 1654 | 425 | 12. Les tests du jalon DS, charte KEO Emerald (D73) *(ajouté le 2026-10-28)* | RG12–RG88 |
| 1663 | 13 | ↳ 12.1 Les familles TD1 à TD8, 44 cas | RG66 |
| 1676 | 23 | ↳ 12.2 Matrice axe : largeurs par écran |  |
| 1699 | 30 | ↳ 12.3 Plan par commit |  |
| 1729 | 16 | ↳ 12.4 Recette humaine de fin de jalon |  |
| 1745 | 16 | ↳ 12.5 Points à arbitrer qui conditionnent des tests *(relevés le 2026-10-28)* |  |
| 1761 | 47 | ↳ 12.6 Les familles TK1 à TK8 du jalon RK (D75) *(ajouté le 2026-10-30)* |  |
| 1808 | 111 | ↳ 12.7 Traçabilité de `20` §11 : chaque phrase normative a sa preuve (R3) *(ajouté le 2026-10-30, relu phrase à phrase le 2026-11-01, L2A-01)* |  |
| 1919 | 160 | ↳ 12.8 Les tests du Lot 3bis, refonte UX/UI (D87, D88) *(ajouté le 2026-11-25)* | RG12–RG88 |

## 20-direction-design.md (~34k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 31 | 21 | 1. La règle de méthode : emprunter des comportements, jamais des styles |  |
| 52 | 13 | 2. Trois registres visuels |  |
| 65 | 32 | 3. Carte des références par surface | RG7–RG90 |
| 97 | 16 | 4. Sept principes propres à INFLUXX | RG5–RG73 |
| 113 | 16 | 5. Trois niveaux de confirmation | RG115 |
| 129 | 30 | 6. Montants : la règle de provenance | RG4–RG73 |
| 159 | 179 | 7. Les apartés (D47) : conception de l'interface | RG46–RG146 |
| 338 | 17 | 8. Angles morts du dark theme |  |
| 355 | 13 | 9. Questions ouvertes | RG116–RG130 |
| 368 | 24 | 10. Tokens proposés |  |
| 392 | 706 | 11. Charte KEO Emerald des espaces connectés (D73) | RG1–RG65 |
| 405 | 40 | ↳ 11.1 Périmètre et frontière |  |
| 445 | 14 | ↳ 11.2 Ce qui ne change pas |  |
| 459 | 171 | ↳ 11.3 Correspondance KEO → tokens INFLUXX | RG1–RG10 |
| 630 | 80 | ↳ 11.4 Contrastes calculés |  |
| 710 | 193 | ↳ 11.5 Typographie, formes, élévation, mouvement |  |
| 903 | 33 | ↳ 11.6 Ce qu'on ne prend pas de la maquette | RG4–RG65 |
| 936 | 32 | ↳ 11.7 Test du logo : INFLUXX, pas Spotify |  |
| 968 | 117 | ↳ 11.8 Gabarits et composants |  |
| 1085 | 13 | ↳ 11.9 Points soumis au fondateur |  |

## 21-plan-de-developpement.md (~27k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 10 | 25 | 0. L'essentiel | RG148 |
| 35 | 7 | 1. Point de départ & conventions d'environnement |  |
| 42 | 43 | 2. Stratégie de développement | RG44–RG148 |
| 85 | 6 | 3. Écarts (`EC-*`) des Lots 0 et 1 |  |
| 91 | 6 | 4. Lot 0 — le socle (J0 à J4) |  |
| 97 | 25 | 5. Lot 1 — le premier usage (J5 à J9) | RG9–RG164 |
| 122 | 10 | 6. Configuration des services externes |  |
| 132 | 19 | 7. Après le Lot 1 : la feuille de route (Lots 2 à 6bis) |  |
| 151 | 166 | 8. Reliquat ouvert et jalon actif | RG9–RG158 |

## 22-refonte-ux-ui.md (~2k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 8 | 10 | 1. Objectif |  |
| 18 | 20 | 2. Documents du lot |  |
| 38 | 9 | 3. Périmètre |  |
| 47 | 11 | 4. Fidélité aux maquettes |  |
| 58 | 9 | 5. Invariants et non-régression |  |
| 67 | 12 | 6. Dépendances | RG61 |
| 79 | 6 | 7. Conditions de validation du lot |  |
| 85 | 14 | 8. Risques |  |

## 23-migration-cloudflare-r2.md (~21k tokens)

| Ligne | Lignes | Section | RG citées |
|---|---|---|---|
| 27 | 63 | 1. Objectif, contexte et périmètre | RG15–RG84 |
| 90 | 49 | 2. Confrontation de l'audit Gemini au code réel | RG148 |
| 139 | 118 | 3. Architecture cible et arbitrages techniques | RG148 |
| 257 | 50 | 4. Données, contrat S3 et compatibilité PostgreSQL |  |
| 307 | 73 | 5. Sécurité, permissions et conformité RGPD | RG115–RG148 |
| 380 | 86 | 6. Comportements fonctionnels de bout en bout | RG9–RG111 |
| 466 | 172 | 7. Catalogue des exigences vérifiables et critères d'acceptation | RG1–RG148 |
| 638 | 65 | 8. Stratégie de migration, environnements, exploitation et retour arrière | RG3–RG148 |
| 703 | 16 | 9. Décisions à valider (`D90` et questions `F0` au fondateur) | RG3 |
