# Jalon SAD — Consentement démographique opt-in, projection Couches A/I et RGPD des API sociales
> Source : `docs/mvp/jalons/lot6.1-social-apis-plan.md` (ligne SAD) · `docs/social-apis/08-lots-jalons-commits.md` l. 83–92 · 2026-12-29 · Branche : `main`, base locale (validé par le fondateur le 2026-12-29, `EC-SAD-0`) · Statut : ouvert · Annexe : `sad/annexe.md`

## Objectif et périmètre
Ouvrir le jalon macro `SA-2` côté serveur (`04` RG-CONF01 à RG-CONF24, `D114`, `D116`) :
- modèle écrit (`sad/modele.md`, ligne d'arbitrage) : clé et forme du consentement, reprise `D116`, priorité API/déclaratif, Couche I après révélation, export et effacement ;
- migrations `0456` à `0458` (**I-4**, provisoires ; dernier `main` : `0455`) : consentements et journal en ajout seul, projection publique filtrée, Couche I consentie, export et effacement `social.*` (réserve `SA1-RGPD`) ;
- routes créateur des consentements, provenance (`official_api`, `official_api_stale`) dans les contrats et la Couche A, preuves anti-fuite ;
- suite base `social-consents-and-privacy.test.ts` (`CA-CONF01` à `CA-CONF04`), non-régression `D110` et `F6`.

**Ne change pas :** aucun écran ni parcours Playwright (`SAE`, +0 s) ; aucun score (`SAF`/`SAG`), `RG-CONF10` s'y appliquera ; aucune entrée `backoffice.alert_definitions` (`SAI`) ; aucune variable d'environnement, aucune dépendance ; migrations `0413` à `0455` immuables ; `D48`, `D78`, `D11` intacts.

## Invariants
1. **Opt-in strict (`RG-CONF05`, `D116`)** : toute donnée démographique issue de l'API naît non partagée (`false`) sur chacune des quatre dimensions ; aucune ne sort vers une marque sans activation explicite.
2. **Reprise `D116`** : une dimension déjà saisie à la main avant `SA-2` reste partagée (`true`) ; toute autre naît `false` ; la règle exacte est celle de `sad/modele.md`.
3. **Révocation instantanée (`RG-CONF08`, `RG-CONF13`)** : dans la même transaction, état, événement et `refresh_creator_public_line_audience` ; la requête suivante d'une marque (Couche A ou I) ne voit plus la dimension.
4. **Séparation des consentements (`RG-CONF07`)** : OAuth, affichage démographique et marketing (`D63`) ne se modifient jamais l'un l'autre (hors déconnexion OAuth).
5. **Journal probatoire (`RG-CONF20`)** : `social.audience_sharing_consent_events` en ajout seul (UPDATE/DELETE refusés par trigger, patron `identity.consent_events`) ; audit `social.audience_consent_changed` sans aucune valeur démographique.
6. **Zéro fuite Couche A (`D114`, `D16`, `D45`, T1, TM11)** : ni handle, ni URL, ni chiffre exact, ni dimension refusée ; une dimension refusée est indistinguable d'une donnée absente (`RG-CONF11`, `null`) ; zéro droit nouveau à `influx_advertiser` sur `social.*` et `profiles.creator_%`.
7. **Pas de donnée vide ou fictive (`CL-C1`)** : consentement `true` sur une donnée `restricted_by_threshold` ou `unavailable_by_api` = rien de servi ; jamais de `0` inventé.
8. **Mineurs exclus (`D15`)** : aucune tranche < 18 ans projetée, quelle que soit la source.
9. **Provenance (`RG-CONF02`)** : chaque ligne servie porte `official_api`, `official_api_stale`, `agent_observed` ou `declared` et sa date ; jamais la couleur seule (écrans : `SAE`).
10. **RGPD (`RG-CONF21`, `RG-CONF22`, `D72`, `SA1-RGPD`)** : export = connexions (métadonnées), consentements et leur historique, relevés agrégés, jamais jetons ni anomalies ; effacement = révocation distante au mieux, purge `social.*`, consentements à `false`, index anti-usurpation libéré, historique pseudonymisé comme `identity.consent_events`.
11. **Portes SQL** : écritures par portes `SECURITY DEFINER` seulement (`search_path=''`, 0 SQL dynamique, `REVOKE` puis `GRANT EXECUTE` ciblé) ; `expected-rights.ts` à jour à chaque migration.
12. **Base locale (D76)** : `test:db` local permis depuis le dossier principal ; toute la suite base à chaque migration ; jamais de `supabase db reset` depuis une copie parallèle.

## Lectures
Le détail par ligne est dans le champ **Tranches** de chaque prompt (`J brief sad <n>`).
- **01 (arbitrage)** : `04` §2–4 (l. 22–103) ; `D114+`, `D116+`, `D110`, `D72` ; `0350` l. 105–200 ; `0414` l. 427–485 ; `0427` l. 1–60 ; `0411` l. 1572–1830 ; `0005` `identity.consent_events`.
- **02–04 (migrations)** : `sad/modele.md` ; `0350`, `0414`, `0415`, `0422`, `0423`, `0425` (export), `0411` (effacement), `0427` ; `expected-rights.ts` ; `db-tests/social-schema.test.ts`.
- **05 (routes)** : `domains/social/{routes,connections-service,repository,contracts}.ts` ; `packages/contracts/src/social.ts`.
- **06 (provenance)** : `domains/profiles/creator/public-projection.ts` ; `domains/search/creator-search-profile/` ; `packages/contracts/src/{creator-profile,creator-projection,introduction-reveal}.ts` ; `tests/tm11-identifying-fields.test.ts`.
- **07 (preuves)** : `04` §5 ; `db-tests/{social-youtube-connector,profiles-creator-bands,t1-anonymisation,t8-privacy-execution}.test.ts` ; `shards.ts`, `case-floors.ts`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | — *(arbitrage `architecte`)* | `sad/modele.md` : clé, forme et route du consentement, reprise `D116`, priorité de source, `other`, Couche I, `official_api_stale`, export, effacement, objets de `0456`–`0458`. |
| 02 | `feat(db): add audience_sharing_consents tables, append-only log and RLS` | Migration `0456` : consentements (4 dimensions), journal en ajout seul, porte d'écriture, audit, reprise `D116`, `expected-rights.ts` (**I-4**). |
| 03 | `feat(db): filter creator public audience projection by sharing consents` | Migration `0457` : `refresh_creator_public_line_audience` filtrée par consentement, source API prioritaire si partagée, rafraîchie à la synchro et à la purge (**I-4**). |
| 04 | `feat(db): add revealed social view door and extend GDPR export and erasure` | Migration `0458` : Couche I consentie après révélation, `privacy.export_document` et `privacy.execute_request` étendus à `social.*` (**I-4**, `SA1-RGPD`). |
| 05 | `feat(api): add creator demographic sharing consent endpoints and projection` | `GET`/`PATCH` des consentements (route fixée par `sad/modele.md`), contrats `@influx/contracts`, aperçu créateur filtré. |
| 06 | `feat(api): enforce provenance labels and zero-leak checks on brand Layer A` | Provenance dans les contrats et `public-projection.ts`, `creator-search-profile`, test TM11/T1 anti-fuite. |
| 07 | `test(api): add DB tests for consent opt-in, instant revocation and GDPR` | `db-tests/social-consents-and-privacy.test.ts` : `CA-CONF01`–`04`, `CL-C1`–`C4`, `D110`, `F6`, export et effacement. |
