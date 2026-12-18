# Revue de fin de jalon SAA (parallèle : `testeur` + `expert-cybersecurite`)

> Plage à relire : commits `SAA-01` à `SAA-06` sur `gemini-social-apis` (après CI GitHub Actions verte).
> **Format obligatoire (rapport ≤ 10 Ko par agent) :**
> - Constats `SAAT-n` (`testeur`) / `SAAS-n` (`expert-cybersecurite`), classés en : **bloquant** · **jalon** · **avant production** · **plus tard**.
> - Détail complet (fichier, ligne, scénario, correctif) pour les seuls constats **bloquant** et **jalon**.
> - **Une seule ligne** pour chaque constat **avant production** et **plus tard**.

## Pour `testeur` (`pro` — RLS/T2 inclus)
1. **Complétude des preuves (`saa/annexe.md` § Tests) :** vérifier que `SAA-T1` à `SAA-T6` existent, passent sans skip en CI (`db` x2 + `check`), et que tous les planchers (`apps/api/tests/case-floors.ts`, `apps/api/db-tests/case-floors.ts`, `packages/contracts/tests/case-floors.ts`, `packages/test-kit/tests/case-floors.ts`) sont relevés à la hauteur réelle.
2. **Isolation & parité :** vérifier `social-schema.test.ts` (anti-usurpation `connections`, append-only `connection_history`, fonctions `oauth_tokens`), `tm11-drizzle-parity.test.ts` (11 tables `social.*`), et `shards.ts` (équilibre des 2 éclats ≤ 7 min 30).
3. **Chiffrement & doublure :** vérifier les cas négatifs de `token-cipher.test.ts` (falsification AAD sur chacun des 4 composants, IV, ciphertext, tag, rotation `kid`, clés invalides) et les pannes injectées de `social-api-double.test.ts` (`429`, `invalid_grant`, thresholding).
4. **Conformité Option A & D76 :** confirmer zéro appel réseau externe (`16` RG148), zéro `.env.local` chargé en test, et CI `origin/gemini-social-apis` verte.

## Pour `expert-cybersecurite` (`pro-deep` — revue I-4 `DG-5`/`DG-6`)
1. **Revue `I-4` (`0353`, `0354`, `expected-rights.ts`, `elevated-operations.ts`) :**
   - Vérifier que `influx_advertiser`, `anon`, `authenticated` et `service_role` n'ont **aucun droit** (pas même `USAGE`) sur `social.*`.
   - Vérifier `ENABLE` + `FORCE ROW LEVEL SECURITY` sur les 11 tables, `oauth_tokens` verrouillée `USING (false)`, et `influx_social_definer` (`NOLOGIN`, `NOBYPASSRLS`, aucune appartenance de rôle, fonctions `SECURITY DEFINER` avec `SET search_path = ''`, aucun `EXECUTE` dynamique).
   - Vérifier que `social.sync_accounts` (`E-7`) et `social.purge_retention` (`E-9`) sont déclarés en `P` (`SIGNED_ELEVATED_OPERATIONS`) et **absents** de `U` (`ELEVATED_OPERATIONS`) jusqu'à `SAB-06`.
   - Vérifier l'unicité anti-usurpation `UNIQUE (network_code, external_account_id) WHERE status IN (...)` et le stockage haché (`bytea` 32B SHA-256) des `state`/`nonce` + chiffrement de `pkce_verifier_ciphertext`.
2. **Chiffrement `token-cipher.ts` (`DG-6`) :** algorithme AES-256-GCM strict, IV 96 bits via `randomBytes(12)` non réutilisé, tag 128 bits vérifié avant retour, AAD non ambiguë (sans collision de délimiteur), zéro exposition de clé/plaintext en erreur ou log.
3. **Config & journaux (`T11`/`T13`, `D70`) :** `YOUTUBE_API_BASE_URL` loopback strictement refusé en `staging`/`production`, `SOCIAL_TOKEN_ENCRYPTION_KEYS` refusant `CHANGE_ME`/doublons/`<32B`, redaction complète dans `logger.ts`.
4. **Verdict :** énoncer explicitement si l'attestation `security-reviewed: <date> covers <sha-01> <sha-02>` est accordée (sur `gemini-social-apis` et pour contre-revue `production` `D71`).
