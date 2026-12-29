# Exécution du jalon L4J
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | commit | sonnet | high | dev-react-node | fait | Detector never skipped without brand row; unreadable thread = unknown thread (T14); L4J-T0 4 cases |
| A | A.md | arbitrage | opus | xhigh | architecte | fait | P12: un direct par membre, owner_agent_id et file 16; amt-1 TS=SQL sur corpus; source sans contenu; override sans montant; recaps append-only |
| F | F.md | fondateur | — | — | — | ignoré | A §9 : aucune question |
| 02 | 02.md | commit | opus | xhigh | expert-database | fait | open_direct: a member for himself only; subject never in register nor read by intro_owner; owner RG149 else queue 16; exclusive take; no matching/billing write |
| 03 | 03.md | commit | opus | high | expert-database | fait | direct exchange served in the member's aparté only; subject to member and agents only; no pause, demande_traitee closure, no block, no review queue |
| 04 | 04.md | commit | opus | xhigh | expert-database | fait | source = un role ou rien, agent participant seul ; regle amt-1 unique TS/SQL sur corpus partage ; passage outre ecrit sans montant (registre, AL78 admin) |
| 05 | 05.md | commit | opus | high | expert-database | fait | recaps append-only, no amount (amt-1); a party agrees in its own role on the recap in force, thread open or active; recap.agreed once; thread and deal untouched |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | Direct exchange routes+queue: single 404, subject never in e-mail/logs, aparté answers, 5 openings/h per account, exclusive take; no amount, no rate |
| 07 | 07.md | commit | opus | high | dev-react-node | fait | agent amount warning 409 bound to body+channel, override audited+AL78, member reads byte-identical; recap amount/contact 422, nothing written |
| 08 | 08.md | commit | sonnet | high | dev-react-node | fait | Fil direct à un seul espace sans bandeau d'aparté, récap sans montant ni mention de contrat, aucun texte ne suggère un écrit privé de l'autre (CA92) |
| 09 | 09.md | commit | sonnet | high | dev-react-node | fait | Direct rows without text, queue 16 with take (no release), write button with subject, closure demande_traitee without pause; no e-mail, phone or text shown |
| 10 | 10.md | commit | sonnet | high | dev-react-node | fait | Recap dialog prefilled, amount refused with field named, card without agent agreement; alert Modifier/Envoyer quand même, RG166 said, no amount nor aparté text |
| 11 | 11.md | commit | sonnet | high | testeur | fait | L4J-E1..E3 green in 12.5 s of 15 s; one recap.agreed; amount alert named the creator, override without amount, members see nothing |
| U | U.md | ux | sonnet | high | expert-ux | fait | UX: J1-J5 à corriger par dev-react-node, accord reçu via le runner |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | revue rendue, constats dans fix-1 et fix-2 |
| fix-1 | fix-1.md | fix | sonnet | medium | testeur | fait | CA87 prouvé pour l'échange direct : « bonjour » (mot du message seul) ne trouve rien |
| fix-2 | fix-2.md | fix | sonnet | high | testeur | fait | CA90: overridden message served and notified as a plain one, compared raw (toEqual) after masking ids/instants/text/cycle |
| C | cloture.md | cloture | sonnet | medium | — | fait | pnpm check vert hors 2 fichiers locaux et 2 tests base préexistants; e2e 412/412; T14 et text-md corrigés; L4HS-9 soldée |
