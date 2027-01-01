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
| F1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | id social/social-signaux, band scroll margin token, socialArrivalOf once on loading->ok, AL69 to #social-signaux |
| F2 | fix-2.md | fix | sonnet | high | dev-react-node | fait | role=status effect region permanent, id in aria-describedby of confirm; floor 21 |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 0 bloquant, 2 jalon |
| F3 | fix-3.md | fix | opus | high | expert-database | fait | request_agent_sync: 10/min per calling agent from operational_settings, caller-and-code register read, rate_limited writes nothing; reads volatile |
| F4 | fix-4.md | fix | sonnet | high | testeur | fait | SAI-T4.21: badges, score_snapshots, signal statuses identical under AL66-AL72 raised and two worker evaluations; floor 21 |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | 0 bloquant ; 15 AL66-AL72, 17b amendes ; e2e 2 specs realignees sur le bloc social ; archive |
