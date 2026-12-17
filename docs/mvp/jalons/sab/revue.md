# Revue de fin de jalon SAB (parallèle : `testeur` + `expert-cybersecurite`)

> Plage à relire : commits `SAB-01` à `SAB-08` sur `gemini-social-apis` (après CI GitHub Actions verte).
> **Format obligatoire (rapport ≤ 10 Ko par agent) :**
> - Constats `SABT-n` (`testeur`) / `SABS-n` (`expert-cybersecurite`), classés en : **bloquant** · **jalon** · **avant production** · **plus tard**.
> - Détail complet (fichier, ligne, scénario, correctif) pour les seuls constats **bloquant** et **jalon**.
> - **Une seule ligne** pour chaque constat **avant production** et **plus tard**.

## Pour `testeur` (`pro` — RLS/T2, T1, T6, T7, T14 inclus)
1. **Complétude des preuves (`sab/annexe.md` § Tests) :** vérifier `SAB-T1` à `SAB-T7` sans skip en CI (`check`, `db` 1/2 & 2/2, `e2e` 1/3..3/3, `relay-node-24`), et relèvement exact des planchers `case-floors.ts` (`apps/api/tests`, `apps/api/db-tests`, `apps/web/tests`).
2. **Couverture fonctionnelle `CA-SA01`–`CA-SA05` & cas limites :** vérifier `social-oauth-and-sync.test.ts` (PKCE S256, `access_denied`, replay F5, expiration 10 min, usurpation + révocation + `social.duplicate_claim_blocked`, `external_account_mismatch`, plafond 10, cooldown 6 h `429 Retry-After`, réserve quota 80 % + `429`, métrique `NULL` jamais `0`, collecte partielle, `invalid_grant`, reprise `> 10 min`, purge `E-9` 24 h / 30 j).
3. **Callback `apps/web` & inventaires :** vérifier `social-oauth-callback.test.ts` (`303`, `no-referrer`, `no-store`, `Set-Cookie`, cibles FR/EN fermées, zéro code/state/token dans `Location`), `public-rate.test.ts`, `route-models.test.ts`, `tm11-identifying-fields.test.ts`, et l'équilibre des 2 éclats `shards.ts` (≤ 7 min 30 chacun).
4. **Conformité Option A & D76 :** confirmer zéro appel réseau externe (`16` RG148), zéro `.env.local` chargé en test, et CI `origin/gemini-social-apis` verte.

## Pour `expert-cybersecurite` (`pro-deep` — revue I-4 `0355` & `elevated-operations.ts`)
1. **Revue `I-4` (`0355_social_oauth_and_worker_doors.sql`, `expected-rights.ts`, `elevated-operations.ts`) :**
   - Vérifier zéro droit `influx_advertiser` sur `social.*` et zéro droit table/séquence à `influx_worker` sur `social.*`.
   - Vérifier les 13 fonctions `SECURITY DEFINER` : owner `influx_social_definer`, `SET search_path = ''`, zéro SQL dynamique, vérification stricte `session_user` / `current_account_id()` / `current_account_role() = 'creator'` / compte actif (et profil non `suspended`), fenêtres temporaires (`influx_social_definer`, `influx_audit_writer`) refermées.
   - Vérifier `ELEVATED_OPERATIONS` (`U`) et `T6.1`/`T6.3` : `social.sync_accounts` et `social.purge_retention` appelés exclusivement par `sync-worker.ts` / `retention-worker.ts`, absents du graphe d'imports de `apps/api/src/main.ts`.
2. **Sécurité OAuth, chiffrement & SSRF (`02` §4.1–4.2) :**
   - Vérifier `__Host-influx-social-oauth` (`Secure`, `HttpOnly`, `Path=/`, `SameSite=Lax`, signature HMAC `timingSafeEqual`, isolation `typ: "social_oauth"`, effacement systématique en sortie), consommation atomique `oauth_states`, `redirect_uri` serveur seul, liste fermée `returnContext`.
   - Vérifier l'absence de tout appel HTTP en transaction SQL (`G4`), AAD liée au `socialAccountId` résolu, IV 96 bits régénéré à chaque refresh, révocation distante sans stockage en cas de `duplicate_claim`, et `boundedFetch` (`10 s`, `1 MiB`, `redirect: "error"`, contrôle d'origine).
   - Vérifier zéro fuite de token, `code`, `state` ou handle brut dans `Location`, les réponses d'erreur (T13), `pino` (C-1), `ops`, et `audit.audit_events` (C-2), ainsi que l'intégrité des pins SHA-256 `PP-12` et `WRITE_ORIGIN_EXCEPTIONS`.
3. **Verdict :** énoncer explicitement si l'attestation `security-reviewed: <date> covers <sha-sab-01> <sha-sab-07>` est accordée (sur `gemini-social-apis` et pour contre-revue `production` `D71`).
