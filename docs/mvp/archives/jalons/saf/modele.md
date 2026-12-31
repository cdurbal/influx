# SAF— modèle du moteur de scoring
SAF-01 (expert-matching, product-owner). Constantes: `weights.ts` (trust-v1.0, perf-v1.0). Jour UTC entier; J = asOf; k = milliers.

## 1. Entrées
`scoreAccount(input, cohorts, asOf)` (RG-SC01). input: network, audienceTier (0201 l.476), primaryTopicCode; connection {status (social.ts l.35),connectedAt,statusSince,analyticsGranted}; badges[] {level,state,verifiedAt}; snapshots[] {collectedAt,provenance,followers}; contents[] {id,format,publishedAt,isPublic,excluded,metrics {collectedAt,views,reach,likes,comments,shares,saves}}; checks[] {checkedAt,declared,official} (abonnés, comm. moyens); identityAlerts[]; benignKeys[]. cohorts: samples[] {network,format,tier,topic|"all",metric,signature,values[]}, priors[] {idem sans topic,version,anchors}; métriques views, activation, engagement, comment_ratio. null = indisponible, jamais 0 (05 l.18). Relevé vérifié: official_api_* ou agent_observed. Aucun consentement (05 l.20).

## 2. Trust
05 l.40-56, D120. Score = clamp(0, 100, ΣT).
- T1, plus haut palier: connected, partial_scopes 30; reauth_required <14j 20; badge account_verified affiché 18; reauth_required ≥14j, disconnected, revoked à relevé officiel ≤90j 12; external_unavailable, suspended_by_admin 0.
- T2: connected et analyticsGranted 20; autre connexion à relevé officiel 15; badge audience_verified 12; 0.
- T3, a = âge (j) du dernier relevé vérifié: ≤7 15, ≤30 12, ≤60 7, ≤90 3, 0.
- T4, dernier check: sans déclaré 15; sans officiel 0; δ = max|d-o|/max(o,1): ≤0,10 15, ≤0,20 11, ≤0,30 6, 0. Connexion active: -1 cran à 90j du check, puis par 30j.
- T5, h = âge (j) du premier relevé vérifié, n(s) = relevés espacés de ≥ s j: h ≥90 et n(14) ≥4 10; h ≥30 et n(7) ≥2 6; un relevé 3; 0.
- T6: froid (h <30 ou <5 contenus sur 180j) 7; sinon 10 - min(10, Σ), un code une fois, fenêtre close depuis ≤90j, clé `CODE:dateFin` hors benignKeys. ANOM_SUB_SPIKE 4: d0 premier relevé de [d1-7, d1-1], hausse >0,50, aucun contenu de [d1-14, d1] >5×la médiane des vues des 90j avant d1-14, sans référence rien. ANOM_SUB_DROP 3: d0 dans [d1-30, d1-1], baisse >0,30. ANOM_ENG_OUTLIER 3: ≥5 contenus consécutifs hors [P0,5; P99,5] d'un échantillon. ANOM_IDENTITY_DRIFT 5: identityAlerts. requiresReview dès 4.
Statut, en ordre (05 l.51-56): T1 = 0 unverified, null, none; T1 = 12 ou a >90 stale, low; T1 ≥20 et h <30 partial, medium; T1 = 18: computed, medium si T2 = 12, sinon partial, low; computed, high si T1 = 30, T3 ≥12, T5 = 10, sinon medium.

## 3. Cohortes
05 l.101-108. Exacte puis topic "all" si N ≥30; sinon prior; sinon métrique manquante. Rang: P = 100(#{v<x}+#{v≤x})/2N. Ancres 10/25/50/75/90/95, interpolation linéaire; x ≤ a10: 10x/a10; x > a95: min(100, 95+5(x-a95)/(a95-a90)); ancres égales: le plus haut. activation winsorisée au P99 (rang ⌈0,99N⌉). Quantiles personnels linéaires, h = (M-1)p.

## 4. Performance
05 l.84-156, D121. Formats long_video, short_video, image, carousel; public, non exclu; exposition views (Instagram, Facebook: reach, sinon views). Fenêtre [J-90, J-2], [J-180, J-2] pour 3 ou 4 long_video. M <5: format non calculable.
- D1 = 0,60 V1+0,40 V2; V1 = P(ṽ); V2 = P(ṽ/abonnés du dernier relevé); sans abonnés, D1 = V1 et confiance -1 cran.
- D2, exposition ≥100 (≥5 contenus): Ew = (likes+3 comments+4 shares+4 saves)/exposition, interactions communes; D2 = 0,75 P(méd Ew)+0,25 P(méd comments/exposition), sans comments D2 = E1.
- D3 = 0,45 R1+0,30 R2+0,25 R3; R1 = 100e^(-0,65 IQR(v)/max(ṽ,1)); R2 = 100 #{v≥0,60ṽ}/M; R3 = 100e^(-0,30 IQR(Δt)/max(méd Δt,1)), ×0,5 si un Δt >3 méd Δt et >30.
- D4 si plus ancien contenu ≤ J-60 et ≥3 contenus en H1 [J-90, J-46] et H2 [J-45, J-2]: 0,5 g(Δvis)+0,3 g(Δeng)+0,2 g(Δsub), g(Δ) = 100/(1+e^(-4(clamp(-1,1,Δ)+0,05))); Δsub sur le dernier relevé ≤ J-90 (ou le plus ancien ≤ J-60), sinon 0,625 g(Δvis)+0,375 g(Δeng).
- S_f = Σw·D/Σw des dimensions calculées (05 l.88); sans D1 ou D2: non calculable. Réseau: p = M_f/ΣM, w_f = clamp(p+λ, min(0,30, 1/k), 0,70), Σw = 1; S = round(Σw_f S_f).
- insufficient_data (null, none) sans format; stale si relevé >90j; sinon computed. Confiance (05 l.93-95): high si 4 dimensions, M ≥10, relevé ≤14j, échantillons seuls; low si relevé à 31-90j ou 180j à M <7; sinon medium; réseau: la plus basse.
- Flottants; Math.round sur D, S_f, S affichés.

## 5. Composite
05 l.163-172, D122. Réseaux computed, deux au moins, sinon null. w = log10(max(abonnés, 100))×γ, γ 1/0,85/0,65 (high/medium/low); sans abonnés: 100. S = round(Σw S_r/Σw) sur les S_r affichés; confiance la plus basse; disparité si écart ≥20. Ex. 87 medium 18,5k et 60 high 40k: (4,2672×0,85×87+4,6021×60)/8,2292 = 71,90 → 72, disparité.

## 6. Explications
05 l.17, l.193, D117, D34. trust.*: ownership.{official,reauth_pending,manual_badge,interrupted,not_verified} (T1 30/20/18/12/0); data.{api_full,api_partial,agent_observed,declared_only}; freshness.{current,to_refresh,outdated} (T3 ≥12, >0, 0); consistency.{matches,gap}; history.{stable,building}; integrity.{steady,history_building,variation_under_review}. Ordre: T1, T2, puis deux au plus de T3-T6 par retrait 1 - T/max (T3 d'abord), à défaut freshness.current; unverified: T1, T2.
perf.*: {visibility,engagement}.{strong_vs_peers,in_line_with_peers,below_peers}, regularity.{consistent,variable,irregular} (70, 40); progression.{growing,stable,declining,not_yet_available} (60, 40); reference.extended_period; data.{insufficient_history,more_publications_needed}; global.weighted+global.{contrasted,consistent}. Ordre: D1, D2, D3 du format de plus fort poids, puis extended_period (180j) ou progression; insufficient_data: les deux perf.data.
Créateur: advice.* (3 au plus, ordre): connect_official_api (T1 0, 18), reconnect_account (12, 20), grant_analytics_access (T2 15), refresh_data (T3 ≤7), align_declared_figures (T4 <15), publish_more_in_format, publish_regularly (D3 <70). Aucun chiffre; mots exclus: fraude, faux abonnés, certifié.

## 7. Contrats
D114, D117, RG-SC04. Score = {status,value (entier|null),confidence (high,medium,low,none),formulaVersion,periodStart,periodEnd,asOf,codes (2 à 4)}.
- A (z.strictObject): networks[] {network,trust,performance}, composite (Score+disparity)|null.
- I: A+formats[] {format,status,value,dimensions d1-d4|null}.
- Créateur: I+trustPoints t1-t6+advice[].
- Backoffice: créateur+signals[] {code,windowStart,windowEnd,deduction,reviewState (open|reviewed_benign),requiresReview}; formats[]+{contentCount,windowDays,cohortLevel (exact|all_topics|prior),priorVersion,signature}.

## 8. Corpus
J = 2027-01-01, YouTube; interactions = vues×taux; priors p10…p95 de vues; activation; Ew; comments/vues.
**P1** micro tech 18,5k, connecté J-120, Analytics; relevés -120 11k, -90 12,2k, -60 14,3k, -30 16,4k, -2 18,5k; H1 -86 8k, -76 12,4k, -63 14,2k, -56 18k (likes 3,5%, comm. 0,5%, partages 0); H2 -44 12k, -36 13,6k, -27 15k, -17 16,6k, -4 21k (likes 4%). Priors 5/7/9/11,8/14,2/16k; 0,15/0,25/0,40/0,55/0,70/0,80; 2/3/3,5/4,2/5,7/7%; 0,8/1,5/2,5/3,7/5,2/7‰.
Trust 30+20+15+15+10+10 = 100, computed, high. V1 = 90; V2 = 90+5×0,06757/0,10 = 93,38; D1 = 54+37,35 = 91,35. méd Ew 0,055: E1 = 75+15×0,013/0,015 = 88 = E2 = D2. IQR 4,2k: R1 = 82,51; R2 = 8/9 = 88,89; Δt 10,13,7,12,8,9,10,13, IQR 3,5, méd 10: R3 = 90,03; D3 = 37,13+26,67+22,51 = 86,30. Δvis 0,1278: 67,07; Δeng 0,10: 64,57; Δsub 0,5164: 90,60; D4 = 33,53+19,37+18,12 = 71,02. S = 31,97+26,40+21,58+7,10 = 87,05 → **87**, medium.
**P2** méga 650k, connecté J-180, Analytics; relevés -180 640k, -90 643,5k, -60 646k, -30 648k, -1 650k; check J-60 déclaré 942,5k (δ 0,45). H1 -89 50k, -81 12k, -72 56k, -62 16k (likes 1,5%, comm. 0,1%, partages 0,1%); H2 -26 40k, -19 6k, -10 90k, -2 8k (likes 0,8%, partages 0). Priors 15/28/60/120/250/400k; 0,01/0,02/0,03/0,052/0,09/0,12; 0,8/1,25/2,25/3,5/5/6%; 0,3/0,6/1,6/3/5/6‰.
Trust 30+20+15+0+10+10 = 85, computed, high. V1 = 25; V2 = 50+25×0,01308/0,022 = 64,86; D1 = 15+25,94 = 40,94. méd Ew (0,011+0,022)/2: E1 = 25+25×0,4 = 35 = E2 = D2. ṽ 28k, IQR 51,5k-11k: R1 = 39,06; R2 = 50; Δt 8,9,10,36,7,9,8, IQR 1,5, méd 9, trou: R3 = 50e^-0,05 = 47,56; D3 = 17,58+15+11,89 = 44,47. Δvis -0,2727: 29,09; Δeng -0,5: 14,19; Δsub 0,0101: 55,98; D4 = 14,55+4,26+11,20 = 30,00. S = 14,33+10,50+11,12+3,00 = 38,95 → **39**, medium.
**P3** nano 8,2k, connecté J-1, sans Analytics, relevé -1; Shorts de -27 à -2, Δt 2,2,3 répétés: 9/10/8/11/9/10/7/12/9/10/11/8k (likes 3,6%, comm. 0,2%). Priors 2/4/6,5/9,5/14/18k; 0,2/0,4/0,8/1,3/2,0/2,6; 1,5/2,2/3,2/4,2/5,5/6,5%; 0,4/0,8/1,5/2,3/3,5/4,5‰.
Trust 30+15+15+15+3+7 = 85, partial, medium. D1 = 45+0,4×67,93 = 72,17; D2 = 56,25+0,25×65,63 = 72,66; R1 = 90,25, R2 = 100, R3 = 92,77: D3 = 40,61+30+23,19 = 93,80; D4 absente. S = (2 525,95+2 179,80+2 345)/90 = 78,34 → **78**, medium.
**P4** entrées de P1, consentements hors entrée: 100 et 87.
**P5 = CA-SC01** micro 30k, connecté J-120, sans Analytics, relevés -120, -90, -60, -30, -3; vidéos -150, -40. Trust 30+15+15+15+10+7 = 92, computed, high; Perf insufficient_data, null.
**CA-SC02** 8 longues à 85, 15 Shorts à 76: 0,3478×85+0,6522×76 = 79,13 → 79; 20 et 5: 0,70×85+0,30×76 = 82,3 → 82; cohortes long_video, short_video seules.
**CA-SC03** P1+relevés -20 15k, -14 23k (+53%); contenus de [-28, -14] ≤5×13k: `ANOM_SUB_SPIKE:2026-12-18`, T6 = 6, Trust 96; clé bénigne: 100.

## 9. Écarts
- EC-SAF-1 P1: 98 inatteignable; 100 (05 l.22: 95-100).
- EC-SAF-2 T4 effacé par crans; check de P2 à J-60 (05 l.181, "au départ").
- EC-SAF-3 T1: revoked comme disconnected; suspended_by_admin 0.
- EC-SAF-4 R3: 0,30, trou ×0,5 (3 Shorts/semaine: 89, 05 l.148).
- EC-SAF-5 D4: moyenne pondérée des g.
- EC-SAF-6 formats: projection bornée, 1/k dès k ≥4.
- EC-SAF-7 P4: 18,5k abonnés (05 l.183: 45k).
- EC-SAF-8 Perf P1, P2, P4 medium (05 l.93 prime sur l.180).
- EC-SAF-9 T6: dédoublonné, 90j; ENG_OUTLIER hors prior.
- EC-SAF-10 D2 à 5 contenus; seuils des codes; composite sur S affichés.
Littéraux permis hors `weights.ts`: 0, 1, 2, 100 et opposés.
