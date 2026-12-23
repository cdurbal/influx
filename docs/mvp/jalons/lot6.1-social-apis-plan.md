# Lot 6.1 MVP — APIs Sociales, Statistiques & Scoring (`SA`) : découpage en jalons
> 2026-12-16 · Antigravity / Gemini (`/lot-decoupe`, D77, `gemini-social-apis`) · Statut : **validé fondateur 2026-12-16** (Option A locale · `SA-5` IG/TT/FB · `SAI` sur worktree courant · Google *Testing* `staging` dès `SAC` · 1 fiche de remise Claude par jalon macro)

Sources : `docs/social-apis/{README,01..08}.md` et `docs/ai/decisions-gemini.md` (`DG-1`–`DG-14` ✅).
Organisation (`DG-13` amendée) : **Lot 6.1 MVP (`SA`)** en **5 jalons macro** (`SA-1` Socle+YT · `SA-2` Consentements+UI · `SA-3` Scoring+UI · `SA-4` Backoffice+Sécu · `SA-5` IG+TT+FB) = **13 sous-jalons D77 (`SAA`–`SAM`, 80 commits)**. Fiches : `docs/mvp/jalons/sa*-fiche.md` (`archives/jalons/sa*-fiche.md` une fois clos).
**Avancement :** **SAA** ✅ clos le 2026-12-16 (archivé : `archives/jalons/saa-fiche.md`) ; **SAB** ✅ clos le 2026-12-17 (archivé : `archives/jalons/sab-fiche.md`) ; **SAC** ✅ clos le 2026-12-23 (archivé : `archives/jalons/sac-fiche.md` ; remise `SA-1` : `docs/ai/livraison-sa-1.md`) ; suite : `/jalon-prepare sad`. Rappel fondateur : provisionner le projet Google Cloud *Testing* de `staging`.

## Préalables
| Décision ou question | Arbitre | Bloque quel jalon | État |
|---|---|---|---|
| `DG-1`–`DG-14` (A/I, badges OAuth, opt-in démo, Trust/Perf, `weights.ts`, `social.*`, AES-256-GCM, 30 j/24 h, `AL66`–`AL72`, Lot 6.1) | Fondateur | Tous (`SAA`–`SAM`) | ✅ 2026-12-16 (`decisions-gemini.md`) |
| Cohabitation locale `main` : **Option A** (zéro `supabase db reset`/`test:db` local `54322`, preuve `db`/`e2e` en CI `origin/gemini-social-apis`) | Fondateur | Tous jalons SQL (`SAA`+) | ✅ 2026-12-16 |
| Revue `I-4` schéma `social`, `influx_social_definer`, `E-7`/`E-8`/`E-9` (`DG-5`) & précision Couche A `/100` (`DG-4`) | `expert-cybersecurite` | Fin `SAA` / `SAG` (veto `production` `D71`) | Revues groupées |
| Libellés badges OAuth (`DG-2`) & Trust Score (`DG-4`) face à `D34` | Juriste + `expert-conformite-rgpd` | Porte `production` | Rattaché porte `D34` / Lot 6 |
| Agréments : **Google OAuth** (`DG-14`), **Meta Business/App Review** (IG/FB), **TikTok App Review** (`D25`) | Fondateur + Juriste | Activation `live` (kill-switches `SOCIAL_*_MODE`) | CI 100 % doublure ; Google *Testing* `staging` dès `SAC` ; bloquant `production` |

## Jalons
| ID | Objectif (une phrase) | Specs (tranches) | Migrations | Écrans | Tests porteurs | Dépend de | Commits | Critère de fin |
|---|---|---|---|---|---|---|---:|---|
| **SAA** ✅ *(SA-1)* | Poser le schéma SQL `social.*` isolé (RLS/T2), AES-256-GCM + AAD, config Zod et doublure `social-api-double`. | `02` §3, §4.1, §4.3 · `03` §1–2 | `0413`, `0414` *(prov., I-4)* | — | T2/T4/T6/T11/T13, `token-cipher`, `drizzle-parity`, `social-api-double` | `DG-5/6/11` ✅ | 6 | Tables `social.*` sans droit `influx_advertiser`, chiffrement AAD et doublure verts en CI. |
| **SAB** ✅ *(SA-1)* | Livrer le socle OAuth PKCE S256 (cookie + relais `apps/web`), registre connecteurs et worker `E-7`/`E-9`. | `02` §2, §4.2, §4.4 · `03` §1–3 | `0415`–`0417` *(prov., I-4)* | — *(callback)* | `social-oauth-and-sync.test.ts` (`CA-SA01`–`05`), anti-CSRF/replay/`AL71`, T7 | `SAA` | 8 | OAuth anti-usurpation + déconnexion + worker sync/purge 24 h–30 j prouvés en CI. |
| **SAC** *(SA-1)* | Implémenter `YouTubeProvider` (Data v3 + Analytics v2, VOD/Shorts, filtre `D15`) et provenance `official_api`. | `03` §4 · `06` §1–5 | `0421`, `0422` *(prov., I-4 ; renumérotées `SACS-10`)* | — | `youtube-connector` (quotas 80 %/`429`, `invalid_grant`, `AL68`, purge), T2 | `SAB` · `DG-2/10` ✅ | 7 | Synchro YT complète + D61 + badge `oauth_official` verts 3× ; **remise Claude `SA-1`**. |
| **SAD** *(SA-2)* | Implémenter le consentement démographique opt-in SQL, projection Couches A/I et export/effacement RGPD (`D72`). | `04` §1–5 | `0423`–`0425` *(prov., I-4)* | — | `social-consents-and-privacy.test.ts`, T1/TM11 anti-fuite A, non-régression `D110`/`F6` | `SAC` · `DG-1/3` ✅ | 6 | Défaut `false` sur API, révocation SQL instantanée, zéro fuite A, RGPD verts. |
| **SAE** *(SA-2)* | Livrer les écrans `apps/web` (connexion YT, 4 interrupteurs consentement, provenance API, aperçu) + E2E. | `04` §3–4 · `06` §5.3 · `01` §2.3 | — | `VerificationHub`, `CreatorNetworks`, `ConsentPanel`, `Preview`, `AnonymousProfile` | Vitest + axe WCAG AA FR/EN + E2E OAuth/consentement (≤ 20 s) | `SAD` | 7 | Parcours connexion → privé → opt-in → retrait vérifié côté marque vert ; **remise `SA-2`**. |
| **SAF** *(SA-3)* | Construire le moteur pur `packages/domain/src/scoring/` avec `weights.ts` unique (Trust `T1`–`T6`, Benchmarks, Perf `35/30/25/10`). | `05` §1–5 (`RG-SC01`–`06`) | — | — | Corpus chiffré (`05` §4), invariants `weights.ts` (= 100/1.0), VOD/Shorts, 0 pt démo | `SAD` · `DG-7/8/9` ✅ | 6 | 100 % formules, cas limites et contrats Zod couverts sans base ni HTTP. |
| **SAG** *(SA-3)* | Persister scores, cohortes, priors YT et anomalies en SQL, worker `E-8`, projection Couche A et `AL69`. | `02` §3.2 · `05` §3–5 | `0422`, `0423` *(prov., I-4)* | — | `social-scoring.test.ts`, T1/TM11 (0 brut en `explanation_codes`), T2/T6 (`E-8`) | `SAF`, `SAC` · `DG-4` ✅ | 6 | Scores persistés, cohortes (`Trust ≥ 50`), projection A sans fuite et `AL69` prouvés. |
| **SAH** *(SA-3)* | Afficher Trust & Performance Scores (jauges KEO, confiance, explications) créateur et marque (profil ouvert seul) + E2E. | `05` §5 · `DG-4`, `DG-9` (`D101`) | — | `ScoreGauge`, `CreatorNetworks`, `ProfileBody`, `CreatorPreviewTabs` *(pas `PhotoCard`)* | Vitest états + axe WCAG AA + E2E scoring (≤ 20 s) | `SAG`, `SAE` | 7 | Scores conformes `D34` (`PhotoCard` intacte `D101`), E2E vert FR/EN ; **remise `SA-3`**. |
| **SAI** *(SA-4)* | Outiller le backoffice (`AL66`–`AL72`, `/v1/bo/social/*` `aal2`, fiche créateur, anomalies `T6`, santé & quotas). | `02` §4.5 · `01` §2.3 | `0424` *(prov., I-4)* | `AccountCreatorBlocks`, `HealthScreen`, `HomeAlerts`, `IdentifiedResults` | `backoffice-social.test.ts` (`aal2`, journal, `agent`/`admin`, `AL66`–`AL72`), T2/T14 | `SAG` · `DG-12` ✅ | 6 | Classement `T6` + resynchro journalisée ; panneau quotas/alertes `/sante-technique` verts. |
| **SAJ** *(SA-4)* | Durcir la sécurité (`TSA1`–`TSA8`), `staging:check`, runbook Google OAuth, hooks multi-réseaux et E2E BO. | `06` §5 · `07` §2 · `08` §2 | — | — *(E2E BO)* | `TSA1`–`TSA8` (T1/T2/T11/T13/SSRF/CSRF/purge), `staging:check`, E2E BO (≤ 20 s) | `SAI`, `SAH` · `DG-14` ✅ | 5 | Sécurité `TSA1`–`TSA8` + E2E BO + hooks multi-réseaux verts ; **remise `SA-4`**. |
| **SAK** *(SA-5)* | Implémenter `InstagramProvider` (IG Login Pro, tokens 60 j, Reels/Image/Carousel, `reach`/`saves`, démo ≥ 100) + webhook Meta. | `07` §1–3 · `02` §2 | `0425` *(prov., I-4)* | `VerificationHub`, `CreatorNetworks` *(IG)* | `instagram-connector`, HMAC `signed_request` → `E-9`, priors IG, double IG, E2E (≤ 15 s) | `SAJ` | 6 | OAuth IG Pro, synchro + `reach`/`saves`, refus compte perso, webhook Meta et scoring verts. |
| **SAL** *(SA-5)* | Implémenter `TikTokProvider` (Display API v2, PKCE/365 j, `partial_scopes`, `600 req/min`, démo manuelle sans pénalité). | `07` §1–3 · `02` §2 | `0426` *(prov., I-4)* | `VerificationHub`, `CreatorNetworks` *(TT)* | `tiktok-connector`, `partial_scopes`/`429`, 0 pt pénalité démo, priors TT, E2E (≤ 15 s) | `SAJ` | 5 | OAuth TikTok, synchro + redistribution D4/démo absente et scoring TT verts en CI. |
| **SAM** *(SA-5)* | Implémenter `FacebookProvider` (Pages Insights, sélection Page `selection_required`, `/debug_token`) + E2E multi-réseaux. | `07` §1–3 · `05` §3.6 (`DG-9`) | `0427` *(prov., I-4)* | Sélecteur Page, `CreatorNetworks`, `ProfileBody` *(score global)* | `facebook-connector`, sélection Page/`AL71`, E2E YT+IG+FB score global + disparité (≤ 15 s), runbooks Meta/TT | `SAK`, `SAL` | 6 | FB Pages + score composite ≥ 2 réseaux prouvés 3×, revue sécu/testeur ; **remise `SA-5`**. |

Total : **13 jalons (`SAA`–`SAM`), 80 commits** (`SA-1` 20 · `SA-2` 13 · `SA-3` 19 · `SA-4` 11 · `SA-5` 17). Ordre : `SAA`→`SAM` (`SAK`/`SAL` indépendants après `SAJ`).

## Reliquat repris (`21` §8)
| # | Jalon qui le traite |
|---|---|
| `L3E-DB` / `L3GT-10` *(équilibre 2 éclats CI base `shards.ts` ≤ 8 min)* | Suivi continu (`SAA`–`SAD`, `SAG`, `SAI`–`SAM`) |
| `RUH D102` / `R6e` / `RUHS-3` *(porte juriste `D34`)* | Compatibilité préservée (`SAE-01`, `SAH-01`, 0 réécriture clés gelées) ; nouveaux libellés ajoutés à `D34` |
| Autres tickets `21` §8 | Hors périmètre `Lot 6.1` (laissés à `main` / Lots 4–6) |

## Risques, collisions `main` et budget
- **Option A locale (validée) :** `supabase/config.toml` (`project_id="influx"`, `54322`) étant partagé avec `main`, **zéro `supabase db reset` / `test:db` local** depuis `gemini-social-apis` ; contrôles locaux sans base (`pnpm check:fast`), preuve `db` (x2) et `e2e` (x3) en CI `origin/gemini-social-apis`.
- **Budget E2E / CI :** 6 jalons E2E (`SAE`/`SAH`/`SAJ` ≤ 20 s, `SAK`/`SAL`/`SAM` ≤ 15 s, ≤ +105 s cumulés sur `social-api-double`). Éclats `shards.ts` maintenus ≤ 7 min 30 (`L3E-DB`).
- **Invariants exposés :** anonymisation Couche A (`D16`/`D45`/`DG-1`), RLS/P7/T2 (**12 commits `I-4`** : `SAA-01/02`, `SAC-06`, `SAD-01..03`, `SAG-01/02`, `SAI-01`, `SAK`, `SAL`, `SAM`), AES-256-GCM + T11/T13, kill-switches `SOCIAL_*_MODE`, webhook HMAC Meta (`WRITE_ORIGIN_EXCEPTIONS`), YouTube 30 j/24 h (`DG-10`), `D48`/`D78`/`D11` intacts.
- **Collisions `main` (réconciliation Claude par jalon macro `SA-1`..`SA-5`) :** 15 migrations `0413`–`0427` (`0413`–`0417` posées, renumérotées le 2026-12-21 après `0412` de `main` ; les archives de `SAA`–`SAB` gardent `0353`–`0357`, les autres sont provisoires) ; fichiers partagés (`expected-rights.ts`, `ELEVATED_OPERATIONS`, `config/schema.ts`, `worker.ts`, `auth-cookies.ts`, `logger.ts`, `shards.ts`, `case-floors.ts`, `route-models.ts`, `WRITE_ORIGIN_EXCEPTIONS`, `refresh_creator_public_line_audience`, `privacy.*`) ; écrans `apps/web` et `apps/backoffice` (`SAI`, vigilance `RUJ`/`RUK`) ; deltas `docs/mvp/{00..15}` + `DG-1`–`DG-14` → `D*`.

## Questions au fondateur (tranchées le 2026-12-16)
1. **Périmètre `SA-5` & démarrage :** ✅ `SAK` (IG) + `SAL` (TT) + `SAM` (FB), Phase 5 hors Lot 6.1 ; `/jalon-prepare SAA` lancé.
2. **Collision `apps/backoffice` (`SAI`) :** ✅ Coder sur les composants actuels du worktree (réconciliation Claude au merge).
3. **Recette `staging` (`DG-14`) :** ✅ Provisionner Google Cloud *Testing* `staging` dès la clôture de `SAC`.
4. **Remise à Claude :** ✅ 1 fiche (`.agents/templates/livraison-gemini.md`) par jalon macro (`SA-1` à `SA-5`).
