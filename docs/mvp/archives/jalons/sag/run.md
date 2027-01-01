# Exécution du jalon SAG
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | fondateur | — | — | fondateur | fait | SAFS-2 : option A (fondateur, 2026-12-31) : signal T6 ouvert sans effet sur note ni codes A/I avant reviewed_actioned |
| 02 | 02.md | arbitrage | opus | xhigh | architecte | fait | Priors yt-v1-05s4 : 3 cellules de 05 §4 (macro pour P2), une version active ; aucune constante de weights.ts en SQL ; scores A par open_creator_profile seul |
| 03 | 03.md | commit | opus | high | expert-database | fait | 5 score tables FORCE RLS, zero advertiser right; E-8 doors definer search_path='' worker-only; RG-SC03 triggers idempotent; 12 priors yt-v1-05s4 |
| 04 | 04.md | commit | opus | xhigh | expert-database | fait | current trust (never provisional) + performance projected to layer A by persist_scores only; served by opened profile alone, card/list intact |
| 05 | 05.md | commit | opus | high | dev-react-node | fait | E-8 computes only via @influx/domain/scoring, explicit mapping (absent=null), SAFS-2 A: served trust ignores open signals; SAFS-9 isolates a line |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | benchmark_refresh weekly in E-8, Trust>=50 (weights), N_min from domain, recompute after refresh, in-process week gate |
| 07 | 07.md | commit | opus | high | expert-database | fait | 0462: privacy_definer reads score_snapshots only; export creator_profile.scores without signals/queue; erasure door wipes scores, signals, jobs, Layer A |
| 08 | 08.md | commit | opus | high | dev-react-node | fait | creator view = own rows (RLS), passage P; Layer A = strict door schema, explicit mapping, layerAScoreSchema.parse; raw field fails (SAFS-5) |
| 09 | 09.md | commit | sonnet | high | dev-react-node | fait | AL69 raised by persist_scores at first insertion of a T6 signal >= weights threshold; idempotent; no sanction (D34) |
| 10 | 10.md | commit | sonnet | high | testeur | fait | Vrai worker E-8 sur les portes 0460: CA-SC01/02/03, historique, declencheurs RG-SC03, cohortes Trust>=50, AL69 sans sanction; 32 cas |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 0 bloquant, 3 jalon (SAGT-2=SAGS-1 en F1, SAGT-1 en F2, SAGT-3 en F3) ; 6 avant prod, 7 plus tard ; I-4 0460-0462 ; detail : annexe § Revue |
| F1 | fix-1.md | fix | opus | high | expert-database | fait | 0463: cohorts count active accounts with a non-suspended storefront only; suspended_by_admin erases samples; no new right, threshold p_min_sample |
| F2 | fix-2.md | fix | opus | high | expert-database | fait | 0464: persist_scores keeps an identical current row (12 columns IS NOT DISTINCT FROM); audit, signals, AL69, layer A, erasure unchanged |
| F3 | fix-3.md | fix | sonnet | high | testeur | fait | EC-SAG ids in case titles; cases 07-1 (export scores key) and 08-1 (scores optional) written; floors 36 and 10 |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | pnpm check (hors fichiers locaux) et e2e verts; attestation I-4 posee; reliquat 21 §8; D117 amendement propose |
