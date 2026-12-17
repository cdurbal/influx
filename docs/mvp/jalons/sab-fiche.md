# Jalon SAB — Socle OAuth PKCE S256, Registre Connecteurs, Routes API/Relais & Worker E-7/E-9
> Source : `docs/mvp/jalons/lot6.1-social-apis-plan.md` (2026-12-16) & `docs/social-apis/08-lots-jalons-commits.md` · 2026-12-17 · Branche : `gemini-social-apis` · Statut : **ouvert** (validé 2026-12-17) · Annexe : `sab/annexe.md`

## Objectif et périmètre
Livrer le socle opérationnel OAuth 2.0 PKCE S256, le registre connecteurs, les routes créateur `/v1/me/social/*`, le callback `apps/web` et les boucles worker `E-7`/`E-9` (`Lot 6.1`, jalon macro `SA-1` — partie 2/3) :
- portes `SECURITY DEFINER` (`0355`, `influx_social_definer`) et 7 codes `audit.event_types` débloquant les écritures créateur/worker sur `social.*` (`0353`/`0354`) ;
- contrats par capacités (`Auth`/`AccountMetrics`/`ContentMetrics`/`Demographics`), taxonomie d'erreurs fermée, `boundedFetch` (10 s, 1 MiB, anti-SSRF) et `SocialProviderRegistry` avec circuit breaker (`5` échecs → `60 s`) ;
- 5e cookie fermé `__Host-influx-social-oauth` (`SameSite=Lax`, 10 min, HMAC-SHA-256) et dépôt PKCE S256 à usage unique ;
- 5 routes `/v1/me/social/*` (`start`, `complete`, `list`, `disconnect`, `sync`), callback `apps/web` (`303`, `no-referrer`, `no-store`), worker `E-7`/`E-9` promu en `U` (`worker.ts`) et suite base/sécurité `CA-SA01`–`CA-SA05`.

**Ne change pas :** aucun `YouTubeProvider` (`SAC`), aucune modification de `creator_public_networks` / `verification.badges` (`SAC-06`), aucun consentement (`SAD`), aucun écran UI (`SAE`), aucune entrée `backoffice.alert_definitions` (`SAI-01`), aucune touche aux 4 fichiers SHA-256 du relais (`PP-12`) ni `WRITE_ORIGIN_EXCEPTIONS`, zéro `supabase db reset`/`test:db` local (`Option A`).

## Invariants
1. **Séparation des droits (`DG-5`, `03` P1–P7)** : zéro droit `influx_advertiser` sur `social.*` ; zéro droit table/séquence `influx_worker` sur `social.*` (`EXECUTE` portes `influx_social_definer` seules, `search_path=''`, 0 SQL dynamique) ; `influx_creator` agit sur son seul compte actif (`404` sinon, T14).
2. **`P`/`U`/`A` & processus (`18` T6.1/T6.3)** : `social.sync_accounts` (`E-7`) et `social.purge_retention` (`E-9`) entrent en `U` en `SAB-07` seul (`sync-worker.ts`, `retention-worker.ts`), jamais importés depuis `apps/api/src/main.ts`.
3. **Triple liaison OAuth (`02` §4.2, `RG-SA05`/`06`)** : session `__Host-influx-session` active + cookie signé `__Host-influx-social-oauth` (`SameSite=Lax`, 10 min, effacé en sortie) + `oauth_states` consommé atomiquement ; `redirect_uri` issu de `INFLUX_PUBLIC_SITE_URL` et cible UI fermée (`networks_hub` | `profile_step3_network`).
4. **Anti-usurpation & déconnexion (`RG-SA08`/`09`/`15`)** : conflit `(network_code, external_account_id)` actif → `409 external_account_already_linked`, 0 jeton stocké, révocation distante hors tx, audit `social.duplicate_claim_blocked` (`alertCode: "AL71"`, 0 handle/URL bruts T1 C-2). Déconnexion : wipe synchrone `oauth_tokens`, ligne `creator_social_accounts` intacte, job `revocation_cleanup` P0.
5. **0 HTTP en tx SQL & AAD liée (`02` §18.4 G4, `DG-6`)** : aucun appel tiers en transaction ouverte ; AES-256-GCM lie l'AAD au `socialAccountId` résolu avec IV 96 bits neuf à chaque écriture/refresh.
6. **0 fuite secret/token/handle (`18` T1/T11/T13, `D60`)** : aucun token, `code`, `state` ni handle brut dans `Location`, erreurs, `pino`, `ops`, `audit.audit_events` ; `boundedFetch` plafonne à `1 MiB` / `10 s` sans redirection.
7. **Relais `apps/web` intact (`03` PP-12, `G2`/`G5`)** : le callback importe `@influx/web-platform/relay` comme `/health/route.ts`, sans modifier les 4 fichiers SHA-256 épinglés ni `WRITE_ORIGIN_EXCEPTIONS`, 0 URL littérale.
8. **Quotas, tolérance partielle & rétention (`RG-SA22`–`24`, `DG-10`)** : réserve 80 % réservée aux jobs prioritaires (`initial_sync`/`revocation_cleanup`), `429`/`quotaExceeded` pause le bucket sans échec fatal, métrique absente = `NULL` + `metric_availability` (jamais `0`), reprise `> 10 min`, purge `E-9` 30 j / 24 h.
9. **Option A & isolation `gemini-*`** : jamais de `supabase db reset`/`test:db` local (`54322`), jamais de touche à `main`, `.claude/`, `CLAUDE.md`, `.env`.

## Lectures
- **Commun :** `docs/ai/decisions-gemini.md` (`DG-5/6/10/11/13`) ; `docs/mvp/jalons/lot6.1-social-apis-plan.md` ; `docs/mvp/jalons/saa/annexe.md`.
- **01 :** `docs/social-apis/02` §3.1–3.2 (l. 218–252) ; `03` §3.B–D (l. 38–81) ; `0353` (l. 483–980) ; `0354` (l. 495–840) ; `0217` (l. 172–310) ; `0243` (l. 1730–1811) ; `expected-rights.ts` (l. 8404–8470, 9145–9153).
- **02 :** `02` §2.1–2.3, §4.2 (l. 72–215, 278) ; `contracts/src/social.ts` (l. 1–152) ; `apollo/client.ts` (l. 1–120).
- **03 :** `02` §4.2 (l. 269–278) ; `03` §3.B (l. 38–51) ; `platform/{auth-cookies,auth-tokens,token-cipher}.ts` ; `tests/{auth-cookies,auth-tokens}.test.ts`.
- **04 :** `03` §3.B, §4 CL-1–CL-6 (l. 38–51, 106–115) ; `verification/routes.ts` (l. 88–135) ; `server.ts` (l. 244–275, 570–759) ; `contracts/src/{social,route-models,errors}.ts` ; `tests/{public-rate,tm11-identifying-fields}.test.ts`.
- **05 :** `03` §3.C–D `RG-SA15`/`20` (l. 52–72) ; `platform/errors.ts` (l. 11–98) ; `domains/social/routes.ts`.
- **06 :** `02` §4.2 (l. 273–278) ; `apps/web/src/app/health/route.ts` (l. 1–44) ; `apps/web/src/lib/member-paths.ts` (l. 91–107, 273–318) ; `web-platform/src/server/relay.ts` (l. 74–107, 286–343) ; `test-kit/src/guards.ts` (l. 235–269, 360–480, 516–556) ; `apps/web/tests/{guards,relay}.test.ts`.
- **07 :** `03` §3.C–E (l. 62–96) ; `02` §4.4 (l. 292–305) ; `elevated-operations.ts` (l. 1–95) ; `db/index.ts` (l. 354–468) ; `worker.ts` (l. 380–487) ; `tests/{t6-static,db-unit}.test.ts`.
- **08 :** `03` §4–5 `CA-SA01`–`CA-SA05` (l. 106–160) ; `social-api-double.ts` (l. 1–120) ; `db-tests/{social-schema.test,shards,case-floors}.ts`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `feat(db): add SECURITY DEFINER doors and audit events for social OAuth and worker` | Migration `0355` (13 portes `SECURITY DEFINER` `influx_social_definer`, 7 codes `audit.event_types`, droits `reference`/`profiles`), `expected-rights.ts`, smoke `social-schema.test.ts` (**I-4**). |
| 02 | `feat(api): add modular social provider contracts and provider registry` | `domains/social/{contracts,errors,http,registry}.ts` (interfaces par capacités, taxonomie fermée, `boundedFetch` 10 s/1 MiB anti-SSRF, registre + circuit breaker 5/60 s) + tests. |
| 03 | `feat(api): add __Host-influx-social-oauth cookie and PKCE state repository` | 5e cookie `socialOauth` (`auth-cookies.ts`), jeton HMAC 10 min (`auth-tokens.ts`), `domains/social/oauth-state.ts` (PKCE S256, SHA-256, AAD, `redirect_uri` serveur) + tests. |
| 04 | `feat(api): add OAuth start and complete endpoints with anti-usurpation guards` | `domains/social/{oauth-service,routes}.ts`, `server.ts`, `route-models.ts`, `POST .../oauth/start` & `complete` (3 étapes hors tx HTTP, anti-usurpation + révocation + audit `AL71`) + tests. |
| 05 | `feat(api): add social connection list, disconnect and on-demand sync endpoints` | `domains/social/connections-service.ts`, `GET /v1/me/social/connections`, `DELETE .../:connectionId` (wipe + `revocation_cleanup`), `POST .../:connectionId/sync` (6 h `429`), `route-models.ts` + tests. |
| 06 | `feat(web): add OAuth callback route handler and internal relay helpers` | `apps/web/src/server/social-oauth-callback.ts` + `app/api/social/oauth/[network]/callback/route.ts` (`303`, `no-referrer`, `no-store`, via `relay`), `guards.ts` (0 touche SHA-256) + tests. |
| 07 | `feat(api): add social sync job queue, quota buckets and worker E-7/E-9 loops` | Promotion `E-7`/`E-9` dans `ELEVATED_OPERATIONS` (`U`) & `ELEVATED_FAMILY_POOLS`, `domains/social/{worker-repository,sync-worker,retention-worker}.ts`, `worker.ts`, `t6-static` + tests (**I-4**). |
| 08 | `test(api): add database and security integration tests for OAuth and sync core` | `db-tests/social-oauth-and-sync.test.ts` (`CA-SA01`–`CA-SA05`, anti-CSRF/replay/usurpation/`AL71`, refresh IV neuf, quotas 80 %/`429`, purge 24 h/30 j, T14/C-1/C-2) en shard 2 + `case-floors.ts`. |
