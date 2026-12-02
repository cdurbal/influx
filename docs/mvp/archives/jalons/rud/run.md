# Exécution du jalon RUD
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| F0 | F0.md | fondateur | — | — | fondateur | fait | « 1 oui, 2a, 3 oui, 4 oui aux deux, 5 oui » (2026-11-30) |
| A | A.md | arbitrage | opus | xhigh | architecte | fait | modele-archi.md : 34 questions tranchées, 6 retirées ; migrations 0335+ en ordre de commit (03 si S, 06, 07, 08) ; additif, aucun enum de composant élargi |
| S | S.md | arbitrage | opus | xhigh | expert-cybersecurite | fait | modele-secu.md : aucun veto ; volet visuel 0335 accordé ; S-1 à S-6 (porte à 3 args, alias sans filtre d'adresse, refus validé, base 0327) ; I-4 03 06 07 08 |
| M | M.md | arbitrage | opus | high | expert-matching | fait | modele-matching.md : comparedFactsOf (D/search/open-campaigns), faits topic et audience_country, sujets campaign et brand ; aucun chiffre ; E15 sans appel |
| 00 | 00.md | commit | opus | high | expert-database | fait | 02 §9.4, 03 §3.7 C(43)-C(49), 04, 06 (site web interne), 15 RG42 RG50, R06a §6, R06b §5 §7, D93 ; aucun code, aucune question RU-21 sans réponse |
| 01 | 01.md | commit | opus | high | dev-react-node | fait | overview, attention par file et rôle (RG36, CA63), coupe 20 ; me.displayName sans initiale ; publicName nul sous filtre adresse (S-2) ; AL21 brandName |
| 02 | 02.md | commit | opus | high | dev-react-node | fait | entrées par file du rôle, compte tenu = vide (RG36) ; campagnes sans budget, curseur ≤ 50 ; prénom interne seul ; secteur, grantedBy ; 404 S-10 |
| 03 | 03.md | commit | opus | high | dev-react-node | fait | identité créateur sous le seul history.account_read (S-8, colonnes nommées) ; porte 0335 à 3 args, 1 profiles.visual_read/visuel ; next.label = libellé |
| 04 | 04.md | commit | opus | high | dev-react-node | fait | ligne : headline, topics, coverVisual (vitrine publiée, sans clé) ; campagnes liables admises, ILIKE littéral (S-9) ; agents actifs hors secours, 200 au plus |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | missingCount = missingCampaignFields (une lecture) ; reviews 20 max sans agent ni verrou ; claim null si close ; logo actif seul, 404 S-10, sans journal |
| 06 | 06.md | commit | opus | xhigh | dev-react-node | fait | 0336 : lastAddedAt, visuals {alias, visualId} ≤ 3 des seuls créateurs comptés (S-5), via anonymous_card, aucun GRANT ; E02b-Q2, E14-Q4, E15-Q3 retirées |
| 07a | 07a.md | commit | sonnet | high | dev-react-node | fait | RU-23 : website sorti de campaignBrandViewSchema et de brandPublicViewOf, ligne d'aperçu retirée ; RUD-T10 (schéma strict refuse) ; aucun autre champ |
| 07 | 07.md | commit | opus | xhigh | dev-react-node | fait | 0337 : porte brand_page (S-3 : refus validé, 10 au plus), comparedFacts RU-25, aperçus BO lecture seule, creator_layer_a à agent, admin (S-6), aucun GRANT |
| 08 | 08.md | commit | opus | high | dev-react-node | fait | 0338 : porte recréée depuis 0327 (D85, moteur hors verrou), sélection figée sans GRANT membre, agent aal2 ; sync-failures par paire, codes seuls |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 1 bloquant (RUDT-1, hors ligne, à la clôture), 3 jalon (fix-1, fix-2), 4 avant production, 6 plus tard ; I-4 : 4 commits ; annexe § Revue |
| fix-1 | fix-1.md | fix | opus | high | dev-react-node | fait | RUD-T06 files 3, 5, 6 : 2e entrée, alias lu en base, rouges si label nul ; 3 `if` → précondition + entrée semée ; src intact, planchers 29 et 39 |
| fix-2 | fix-2.md | fix | sonnet | high | dev-react-node | fait | table RUD-T01 à T14 → fichier et cas (RUDT-3) ; EC-RUD-07-4, 07-6, 08-5 à l'annexe, accordés sécurité 2026-12-02 ; T09 : audience sans cas |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | critère prouvé (annexe) ; RUDT-1 soldé (6b94cbd4, run 46776576976) ; check et 330 e2e verts ; EC + RUDT-7 ; I-4 attesté ; reliquat dans 21 §8 |

## Mesures de clôture
Mesuré le 2026-12-02 sur `6e1da323` (arbre propre).
- `pnpm check` : vert (format, typecheck, lint, tests, build, artefacts). Unitaires `apps/api` : 84 fichiers, 2 130 cas ; base : 160 fichiers, 4 057 cas ; `test:artifacts` : backoffice 43, web 56 ; planchers tenus, aucun baissé.
- `pnpm test:e2e` (pile Supabase locale) : 330 passés en 6,7 min, soit les 330 de la clôture de RUC : **0 parcours ajouté**, budget e2e ajouté 0 s (invariant 14).
- RUDT-1 (bloquant) : correctif `6b94cbd4` (« seed a fourth failed pair so the sync-failures page has a next page »), CI verte, run 46776576976 sur `6b94cbd402ecc06dbc9487f1853581e3a58f94b1` : « Database tests (1/2) », « (2/2) » et « Database tests, merged » success.
- Migrations `0335` à `0338` : « Migrate staging » success sur ce même run (« Migrate production » ignoré) ; `staging` non relu en plus du job.
- Attestation I-4 : corps du commit de clôture, les deux lignes de l'annexe § Revue ; vérification par `check-security-review.ts` dans l'annexe § Critère de fin.
- Écarts (`EC-RUD-*`), micro-écarts au choix le plus sûr ou accordés, aucun enjeu d'invariant :
  - A (`modele-archi.md`) : A-1 numérotation des migrations par la règle 0.5 ; A-2 `last_seen_at` jamais écrite, `lastSeenAt` toujours nul (constat, non corrigé) ; A-3 `GET /v1/me/campaigns` non paginée (constat, non corrigé).
  - S (`modele-secu.md`) : S-1 couvertures d'E13 en mémoire, à mesurer sur `staging` avec RUK ; S-2 aucune limite de débit sur la porte du visuel (L2BS-6) ; S-3 sélection jointe absente de l'export du créateur, avis RGPD au Lot 6.
  - 01-3 : le 403 d'`assertBackofficeContext()` n'est jamais atteint par une session de la pile (EC-40) ; 03-1 l'invitant lu sous les politiques de `0142`, aucun droit élargi ; 03-2 `{ entryId }` reste une valeur valide, `label` facultatif au schéma ; 03-3 pseudo et identifiant de réseau servis dans leurs champs seuls, jamais l'URL de profil.
  - 06 (`0336`) : 06-1 un créateur compté sans visuel approuvé n'ajoute aucune vignette ; 06-2 `update_shortlist()` garde son résumé sous le verrou du compte ; 06-3 `lastAddedAt` au format de `createdAt`.
  - 07 (`0337`) : 07-1 titre et échéance servis du cliché ; 07-2 ancrage lu par `brand_public_row()` ; 07-3 « ancrage compris » = une des campagnes de la marque, `more` au-delà de 10 ; 07-4 `anonymousView` réduite à des identifiants, nulle sans vitrine publiée ; 07-6 listes strictes élargies (07-4, 07-6 et 08-5 : accordés sécurité 2026-12-02, annexe § Écarts).
  - 08 (`0338`) : 08-1 `selection_joined` NOT NULL DEFAULT false ; 08-2 `joined_count` et `joined_creators` écrits pour une liste jointe seulement ; 08-3 liste inconnue refusée avant le seau (RUDS-5) ; 08-4 borne `itemsPerList` lue avec une liste seulement ; 08-5 exception T1-R de `request_team_selection`.
  - Écran (`06b` §7) : EC-RUD-1 à EC-RUD-14, données refusées retirées de l'écran (D93).
  - **RUDT-7 en EC** : `fc02a8a8` touche `state-board.spec.ts` (+3) et `verification-creator.spec.ts` (+14), deux specs e2e instables, correctif minimal, aucune assertion retirée ; accord du fondateur « a », 2026-12-01.
  - **EC-RUD-C-1** : des commentaires de `apps/`, `packages/` et `supabase/migrations/` citent encore `jalons/rud/…` (dossier archivé à la clôture) ; laissés tels quels, la clôture ne touche ni au code ni aux migrations appliquées ; lire sous `archives/jalons/rud/`.
