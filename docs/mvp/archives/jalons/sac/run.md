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
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | Revue rendue : SACT-1..8, SACS-1..10 ; correctifs fix-1..fix-7 (SACS-1 corrigé 856cba82) |
| fix-2 | fix-2.md | fix | sonnet | high | dev-react-node | fait | Truncated batch: posts null unless oldest item predates 30d window, avg null under 12 public scored items; +3 cases, floor 27->30 |
| fix-3 | fix-3.md | fix | opus | high | expert-database | fait | queue 6 on the manual account badge only; official insert never restores a manual audience; sole new right SELECT(evidence_source) to creator_verif_definer |
| fix-4 | fix-4.md | fix | sonnet | high | testeur | fait | AL68 strict > prouvé à 30 % exact et au seuil +1, second événement après retour sous le seuil ; planchers 36/20 |
| fix-5 | fix-5.md | fix | sonnet | high | testeur | fait | SAC-T7-21 : l'officiel invisible à la recherche marque, au réseau public et à Brevo ; aucun lead.updated à l'octroi ni à l'expiration |
| fix-7 | fix-7.md | fix | opus | high | expert-database | fait | disconnect_own_connection (0419) rend une fois le chiffre efface ; la route revoque apres commit, 204 meme en echec ; droits inchanges |
| fix-6 | fix-6.md | fix | opus | high | expert-database | fait | provenance 0421, fix-7 0422 (main 0420), SAD 0423-0425 ; aucun objet commun avec 0418-0420 de main ; SQL inchangé hors commentaires |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | Remise SA-1 écrite ; CI 51201095379 verte hors nommage migrations (attendu) ; attestation I-4 laissée en reliquat |
