# Jalon L4A — Le cycle complet de mise en relation existe en base
> Source : `lot4-plan.md` l. 31 (D113, validé le 2026-12-19) · 2026-12-19 · Statut : à valider · Annexe : `l4a/annexe.md`

## Objectif et périmètre
En base, et nulle part ailleurs : une demande de contact, une candidature ou une proposition INFLUXX crée une mise en
relation ; un commercial la prend en charge, la valide ou la refuse ; chaque partie accepte ou refuse ; la seconde
acceptation révèle les identités, ouvre la conversation à trois et crée l'affaire, tout ou rien. Onze migrations, un
script qui rejoue le cycle sur `staging`.
**Hors périmètre :** route, contrat zod, écran, libellé (L4B à L4F) ; rendu des e-mails, relances, clôture à 7 jours,
lecture du profil révélé (L4D) ; renouvellement D42 (L4E) ; lecture des messages par un agent (L4G) ; détections,
signalements, geste de blocage (L4H) ; documents (L4I) ; `open_direct()`, récapitulatif (L4J) ; saisie d'une affaire
(Lot 5). **Aucun e2e.**

## Invariants
1. D45, RG5 : `identity_revealed_at` n'est jamais posé sans les deux acceptations et `status = 'approved'` : contrainte,
   re-vérification dans `reveal_identity()`, déclencheur d'écriture unique.
2. C(21d) : `matching.reveal_identity(uuid)` n'a **aucun** `GRANT EXECUTE` ; un appel direct échoue pour tout rôle.
3. RG74 : révélation = horodatage, événement chaîné, conversation et 3 participants, affaire `open`, 2 e-mails en file,
   consigne au commercial. Une panne sur l'un : aucun ne subsiste.
4. C(18), RG73, RG88 : en base, aucun rôle membre ne lit une demande non validée ou refusée qui le visait, l'acceptation
   de l'autre partie, qui a refusé, un motif de la liste B, le sous-motif d'expiration, le verrou ni le commentaire.
5. C(21c) : seule la partie accepte ou refuse pour elle-même ; le côté et la version de CGU sont lus en base, jamais
   reçus. Même erreur pour « n'existe pas » et « vous n'en êtes pas partie ».
6. Les colonnes d'état, d'acceptation, d'attribution, d'origine, de référence et de pays ne s'écrivent que par fonction,
   `influx_admin` compris.
7. RG104 : une seule mise en relation active par triplet (index unique partiel) ; l'autre partie qui s'exprime y est
   rattachée, sans l'apprendre.
8. D39, RG16 : `sla_due_at` calculé une fois depuis `backoffice.sla_policies` ; délais et plafonds en table, jamais en dur.
9. A1, D48, D78 : aucun taux, aucun calcul de commission, aucun tarif de créateur stocké ; l'affaire naît sans montant ;
   `billing.commission_rates` reste vide (T16).
10. D47 : `messages.channel` sans valeur par défaut ; liste de canaux **constante** dans chaque politique membre, doublée
    de `messages_party_channel` ; un message d'aparté ne change ni l'état ni l'activité visibles de l'autre partie.
11. D112 : une conversation est soit `introduction`, soit `direct` ; l'échange direct refuse en base `common`, un second
    membre et un second échange non clos.
12. Aucun rôle interne n'a `SELECT` sur `messaging.messages` avant L4G ; aucun message ne se modifie ni ne se supprime.
13. `03` P7 : fonctions `SECURITY DEFINER` à propriétaire dédié `influx_intro_owner` (`NOLOGIN NOINHERIT`, aucun membre),
    `search_path = ''`, objets qualifiés, `REVOKE … FROM PUBLIC`, `EXECUTE` nominatif, aucun `execute` dynamique.
14. Registre par `audit.append()` seul : identifiants et codes, jamais un texte écrit par une partie ni un motif B servi.
15. Table neuve : RLS forcée, au moins une politique, ligne d'attendus T2, ligne de jeu de données, déclaration Drizzle
    (TM11). Aucun plancher baissé ; fichier de test neuf dans `shards.ts` et `case-floors.ts`.
16. Une migration poussée ne se réécrit plus : une erreur se corrige par une migration suivante.

## Lectures
`modele.md` (écrit par A, visé par S) **prime** sur `03`, `04`, `13` et les prompts pour tout nom, numéro ou colonne.
Les tranches de chaque commit sont dans son prompt ; patrons communs :
| Patron | Où |
|---|---|
| Rôle propriétaire, levée de droits, `set role` | `0210` l. 78-106 ; `0325` l. 206-300 |
| File, délai, codes du registre | `0325` l. 83-108 ; `0206` l. 43-75, 124-220 |
| Verrou, conflit d'intérêts, `claim_expires_at` | `0215` l. 64-260, 731-793 ; `0307` l. 665-1120 |
| Attendus T2, T2.7 ; jeu de données | `packages/test-kit/src/rights/expected-rights.ts` (8 900 l. : `Grep` d'abord), `src/db/dataset.ts` |
| Test base, contextes et rôles | `apps/api/db-tests/support.ts`, `matching-party-blocks.test.ts` |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| A | arbitrage `architecte` (grilles `expert-database`, `product-owner`) | `l4a/modele.md` : P1 à P4, écarts des specs, noms, droits, numéros. |
| S | arbitrage `expert-cybersecurite` (veto) | Avis sur `modele.md` : fonctions privilégiées, lecture membre, apartés, échange direct. |
| 01 | `feat(db): 0401 introductions, their reasons and their transitions` | Rôle propriétaire, table pivot, listes A et B, graphe d'états, file 8, codes. |
| 02 | `feat(db): 0402 interest submissions, drafts and application caps` | Ce que chaque partie a écrit, brouillon, plafonds P1 à P4 tenus en base. |
| 03 | `feat(db): 0403 deals, born open and empty` | Affaire, transitions, motifs, historique ; aucun taux. |
| 04 | `feat(db): 0404 conversations, their states and participants` | Deux natures (D112), pause, clôture réouvrable, participants. |
| 05 | `feat(db): 0405 messages by channel, private channels sealed` | Canaux, politiques constantes, activité et curseurs par canal. |
| 06 | `feat(db): 0406 introduction e-mails, journal and queueing` | Journal d'envoi et mise en file, sans rendu. |
| 07 | `feat(db): 0407 the door that opens an introduction, and the withdrawal` | Trois origines, rattachement (P4), refus générique, retrait. |
| 08 | `feat(db): 0408 acceptance, decline and the identity reveal` | Cœur du jalon : T18, TM2. |
| 09 | `feat(db): 0409 the claim of an introduction in the review queue` | Prise, relâche, prolongation, levée forcée. |
| 10 | `feat(db): 0410 approve, reject and reassign an introduction` | Décision, branche RG43, liste A, réattribution. |
| 11 | `feat(db): 0411 introductions and messages in the export and the erasure` | Droits des personnes sans trahir l'autre partie. |
| 12 | `test(api): the whole cycle replayed, locally and on staging` | T18 de bout en bout ; script à transaction annulée ; éclats. |

Puis R (revue groupée), C (clôture). Les commits 01 à 11 touchent `audit.*`, une politique ou un `GRANT` : **I-4**.
