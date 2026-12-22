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
| 08 | 08.md | commit | sonnet | high | testeur | arrêt | tests 02ebf648 ; T7-08/09/10 rouges : postsLast30Days et avgCommentsLast12 jamais calculés (défaut ligne 02/07), fix requis |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | à valider | Snapshot YouTube sans posts_last_30_days ni avg_comments_last_12 : calcul au worker sur les contenus (RG-SA35) ; SAC-T7-08/09/10 verts en CI |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | à faire | |
| C | cloture.md | cloture | sonnet | medium | testeur | à faire | remise SA-1 (SAA+SAB+SAC) |
