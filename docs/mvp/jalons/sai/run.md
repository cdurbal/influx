# Exécution du jalon SAI
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | arbitrage | opus | xhigh | architecte | fait | AL66/67/72 etat D60, AL68-71 evenement ; T6 traitee=actioned, benign sinon, other refuse ; SELECT directs social.* revoques, portes journalisees |
| 02 | 02.md | arbitrage | sonnet | high | expert-ux | fait | ecrans.md : 4 ecrans, textes FR, null jamais 0, D34, porte juriste ; EC-SAI-02-1 read_social_health |
| 03 | 03.md | commit | opus | high | expert-database | fait | AL66-AL72 seeded; social backoffice reads only through journaled aal2 social_definer doors, SA1-JOURNAL; no BYPASSRLS, zero advertiser or creator right |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | AL66/67/72 pures, seuils en table, digest D108 ; AL68-71 ouvertes par le worker sans e-mail ; social off sain |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | 0466 doors only, journaled; health admin-only, agent refusal journaled; strict schemas, no token/id/handle/URL; one score mapping; closed 404/409/429 |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | Bloc social de la fiche : OAuth, synchros, chiffres datés/sourcés, score null jamais 0, resync et classement T6 (motifs fermés, une fois) |
| 07 | 07.md | commit | sonnet | high | dev-react-node | fait | Panneau santé sociale admin seul, lecture seule ; libellés et actions AL66-AL72 ; SAI-T6 13 cas |
| 08 | 08.md | commit | sonnet | high | dev-react-node | fait | Scores exacts + provenance par résultat via read_accounts_scores journalisée; absence écrite; tri/facettes intacts; EC-SAE-5 soldé |
| 09 | 09.md | commit | sonnet | high | testeur | fait | SAI-T4 19 cases: aal2/member 401, register per read/action, journal failure serves nothing, AL66-AL72 raised then ended/closed |
| U | ux.md | ux | sonnet | high | expert-ux | fait | UX: SAIU-1 et SAIU-2 validés par le fondateur, corrigés par fix |
| F1 | fix-1.md | fix | sonnet | high | dev-react-node | à faire | SAIU-1 : id social et social-signaux ; arrivée par l'ancre une fois le bloc lu (défilement, focus du titre) ; AL69 vers #social-signaux |
| F2 | fix-2.md | fix | sonnet | high | dev-react-node | à faire | SAIU-2 : effet du motif dans un role=status permanent, relié à « Confirmer le classement » par aria-describedby |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | à faire | I-4 : 03 au moins |
| C | cloture.md | cloture | sonnet | medium | testeur | à faire | 15 §F et 17b amendés ; suite SAJ |
