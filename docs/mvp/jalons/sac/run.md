# Exécution du jalon SAC
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | commit | opus | high | dev-react-node | fait | OAuth Google natif (boundedFetch, origines fermées), scopes lecture seule filtrés, items:[]→account_not_found, 403 Studio→account_type_ineligible |
| 02 | 02.md | commit | sonnet | high | dev-react-node | fait | Data client: UU walk <=3 pages, videos by 50, exact quota units, NULL+hidden_by_owner, private excluded; 21 tests |
| 03 | 03.md | commit | sonnet | high | dev-react-node | fait | Analytics v2 client merged with Data: 0 Data unit, per-format distinct queries, api_native formats, permission_denied without scope, no invented zero |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | age13-17 dropped in connector, unknown ages dropped, 45_plus, bp not renormalized, empty -> restricted_by_threshold, scope absent -> insufficient_scope |
| 05 | 05.md | arbitrage | opus | xhigh | architecte | fait | Official badges: no request nor agent, coexist with manual per slot, hidden from brand search and Brevo, ended on disconnect, AL68 without PII |
| 06 | 06.md | commit | opus | high | expert-database | fait | 0418: official badges only via SECURITY DEFINER doors (worker projection, status trigger); manual untouched; zero advertiser right |
| 07 | 07.md | commit | sonnet | high | dev-react-node | fait | createYouTubeProvider in both registries; apply_official_projection after persist in same tx; retention 30d via DB; worker +4, provider 9 cases |
| 08 | 08.md | commit | sonnet | high | testeur | fait | tests 02ebf648 ; T7-08/09/10 rouges jusqu'à fix-1 (snapshot YouTube sans posts_last_30_days/avg_comments_last_12) |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | Worker derives null posts_last_30_days/avg_comments_last_12 from same-sync contents (RG-SA35); provider value kept; failed contents stay null |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | en cours | |
| fix-2 | fix-2.md | fix | sonnet | high | dev-react-node | à valider | SACT-3: truncated batch keeps posts null unless the 30-day window is covered, avg null under 12 public items; +3 unit cases |
| fix-3 | fix-3.md | fix | opus | high | expert-database | à valider | SACS-2 (I-4): 0233 identifier-change and audience-restore triggers ignore official badges; SA-DB-32..34; EC-SAC-06-4 revoked |
| fix-4 | fix-4.md | fix | sonnet | high | testeur | à valider | SACT-2: AL68 named at threshold (x1.30 silent, +1 one entry, second exit second event); SA-DB-35, 36, SAC-T7-20 |
| fix-5 | fix-5.md | fix | sonnet | high | testeur | à valider | SACS-3: official badges invisible to brand search, public row, leads reader, no lead.updated; SAC-T7-21 |
| fix-7 | fix-7.md | fix | opus | high | expert-database | à valider | SACT-9 (I-4): disconnect door returns wiped ciphertext, route revokes after commit; before fix-6 (an à valider line stops the run), which renumbers its 0419 |
| fix-6 | fix-6.md | fix | opus | high | expert-database | à valider | SACS-10 (I-4): renumber 0418 past main's last, last line so the number is final at merge; refs, rights, docs; warn architecte |
| C | cloture.md | cloture | sonnet | medium | testeur | à faire | remise SA-1 (SAA+SAB+SAC) |
