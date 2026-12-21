# 05 — Spécification du Moteur de Scoring INFLUXX : Trust Score & Performance Score

> **Date :** 2026-12-16 · **Auteurs :** `expert-matching`, `product-owner`, `architecte`
> **Livrables couverts :** Livrables 9 (INFLUXX Trust Score) et 10 (INFLUXX Performance Score).
> **Implantation cible :** Moteur 100 % pur et déterministe dans `packages/domain/src/scoring/` (zéro I/O, versionné `formula_version`), exécuté de manière asynchrone par le worker (`E-8 social.compute_scores`), persisté dans `social.score_snapshots`.

---

## 1. Principes directeurs et séparation stricte des trois notions (§6.8)

INFLUXX maintient une **étanchéité absolue** entre trois notions qui ne doivent jamais être fusionnées :

| Indicateur | Question à laquelle il répond | Portée | Statut |
|---|---|---|---|
| **INFLUXX Trust Score (/100)** | *Dans quelle mesure les comptes et les données affichées sont-ils vérifiés, frais et statistiquement cohérents ?* | Par réseau social (et synthèse compte) | **Spécifié ici (Lot SA-3)** |
| **INFLUXX Performance Score (/100)** | *Quelle est la capacité intrinsèque de ce compte à générer de la visibilité et de l'engagement comparé à des pairs homogènes ?* | Par réseau social (décomposé par format) + composite multi-réseaux optionnel | **Spécifié ici (Lot SA-3)** |
| **Adéquation à une campagne (Matching `D11`)** | *Ce créateur et son audience correspondent-ils au brief précis de telle campagne ?* | Par couple `(campagne, créateur)` | **Hors périmètre — ultérieur (`D11`)** |

**Quatre invariants absolus du moteur de scoring :**
1. **Explicabilité obligatoire (`10` RG5, RGPD Art. 22) :** un score numérique n'est **jamais affiché seul**. Il est toujours accompagné de son `score_status`, son `confidence_level`, sa période de référence, sa date de calcul et **2 à 4 facteurs explicatifs** traduits FR/EN (sans exposer de valeur brute en Couche A).
2. **Donnée manquante ≠ 0 :** une métrique indisponible par API, masquée ou sans historique suffisant ne vaut **jamais zéro**. Elle déclenche soit une redistribution proportionnelle des poids (avec baisse de confiance), soit l'état `insufficient_data` (« Non calculable »).
3. **Zéro pénalité de confidentialité :** refuser le partage démographique aux marques (`04-spec-confidentialite-et-consentements.md`) a un impact strictement nul (**0 pt**) sur les deux scores.
4. **Indépendance entre Trust et Performance :** un créateur performant mais non connecté (ou aux données obsolètes) peut avoir un Performance Score non calculable ou bon mais un Trust Score bas ; à l'inverse, un petit créateur parfaitement vérifié et frais obtient un Trust Score de 95–100/100 quel que soit son niveau de vues.

---

## 2. Spécification du INFLUXX Trust Score (0 à 100 points)

### 2.1 Ce que le Trust Score affirme — et ce qu'il n'affirme JAMAIS (`D34`)

- **Il affirme :** le niveau vérifiable de preuve de propriété, de provenance officielle des statistiques, de fraîcheur, de cohérence avec le déclaratif, de profondeur d'historique et d'absence d'anomalies statistiques détectées.
- **Il n'affirme JAMAIS :** qu'un compte est « certifié sans faux abonnés » ni qu'une anomalie statistique constitue une « fraude avérée ». Toute baisse liée au sous-indicateur d'intégrité (`T6`) emploie un vocabulaire factuel et neutre (*« Variation inhabituelle détectée, en cours de vérification »*), jamais accusatoire.

### 2.2 Formule complète (`trust-v1.0`) — 6 sous-indicateurs sur 100 points

$$\text{TrustScore} = \text{round}\!\left(\text{clamp}\!\left(0,\; 100,\; T_1 + T_2 + T_3 + T_4 + T_5 + T_6\right)\right)$$

| Code | Sous-indicateur | Max | Barème exact et règles déterministes |
|---|---|---:|---|
| **`T1`** | **Vérification de propriété & santé de connexion** | **30** | • OAuth actif (`connected` ou `partial_scopes`) + `external_account_id` unique et cohérent : **30 pts**<br>• OAuth en `reauth_required` < 14 jours (propriété précédemment prouvée) : **20 pts**<br>• Badge manuel `account_verified` actif (sans OAuth) : **18 pts**<br>• OAuth `disconnected` ou `reauth_required` ≥ 14 j (avec historique valide < 90 j) : **12 pts**<br>• OAuth `external_unavailable` (compte supprimé/suspendu) ou aucune preuve de propriété : **0 pt** |
| **`T2`** | **Provenance et richesse vérifiable des données** | **20** | • API officielle complète (Data + Analytics/Insights actifs) : **20 pts**<br>• API officielle partielle (Data OAuth seule, sans Analytics ou `partial_scopes`) : **15 pts**<br>• Captures natives constatées par un agent (`audience_verified` actif) : **12 pts**<br>• Données uniquement déclarées par le créateur : **0 pt** |
| **`T3`** | **Fraîcheur des données** *(âge `a` du dernier relevé vérifié ou API valide)* | **15** | • `a ≤ 7 j` : **15 pts**<br>• `8 ≤ a ≤ 30 j` : **12 pts**<br>• `31 ≤ a ≤ 60 j` : **7 pts**<br>• `61 ≤ a ≤ 90 j` : **3 pts**<br>• `a > 90 j` ou aucun relevé vérifié : **0 pt** *(marque le score en statut `stale` si connecté/vérifié auparavant)* |
| **`T4`** | **Cohérence déclaré ↔ observé / API** | **15** | Calculée sur l'écart relatif maximal `δ = |déclaré − officiel| / max(officiel, 1)` sur les métriques comparables (abonnés, commentaires moyens) lors de la première connexion OAuth ou du dernier constat agent (`08` RG41) :<br>• Connexion OAuth directe sans déclaration préalable divergente, ou `δ ≤ 10 %` : **15 pts** *(aucune pénalité pour les créateurs qui connectent directement sans saisir à la main !)*<br>• `10 % < δ ≤ 20 %` : **11 pts**<br>• `20 % < δ ≤ 30 %` : **6 pts**<br>• `δ > 30 %` : **0 pt** *(+ alerte interne `AL68`, jamais de refus automatique ; la pénalité s'efface progressivement après 90 jours de synchronisation officielle sans récidive déclarative)*<br>• Si aucune donnée officielle/constatée (déclaratif seul) : **0 pt** |
| **`T5`** | **Profondeur d'historique & continuité** | **10** | Mesure l'ancienneté et la continuité des snapshots officiels/constatés dans INFLUXX :<br>• ≥ 90 jours d'historique et ≥ 4 snapshots espacés d'au moins 14 j : **10 pts**<br>• 30 à 89 jours et ≥ 2 snapshots espacés d'au moins 7 j : **6 pts**<br>• < 30 jours (au moins 1 snapshot initial valide) : **3 pts**<br>• Aucun snapshot vérifié/API : **0 pt** |
| **`T6`** | **Intégrité statistique (détection d'anomalies objectives)** | **10** | • **Cas froid** (historique < 30 j ou < 5 contenus analysables) : **valeur neutre = 7/10** (mention « Historique en cours de constitution », jamais 0 ni 10 artificiel).<br>• **Cas nominal** (données suffisantes) : démarre à **10 pts**, déductions cumulées plafonnées à **−10 pts** :<br>  – `ANOM_SUB_SPIKE` (**−4 pts**) : hausse d'abonnés > `+50 %` en 7 jours **sans** vidéo virale corrélée (aucun contenu > 5× la médiane de vues sur les 14 j précédents).<br>  – `ANOM_SUB_DROP` (**−3 pts**) : chute d'abonnés > `−30 %` sur 30 jours (corrélé `AL15`).<br>  – `ANOM_ENG_OUTLIER` (**−3 pts**) : ratio likes/vues ou commentaires/vues hors enveloppe `[P0.5, P99.5]` du groupe de pairs sur **≥ 5 contenus consécutifs** (exclut les pics ponctuels légitimes).<br>  – `ANOM_IDENTITY_DRIFT` (**−5 pts**) : changement suspect d'identifiant ou tentative de rattachement concurrente non résolue.<br>• **Garde-fou anti-faux positifs :** tout signal ≥ −4 pts crée une entrée dans `social.anomaly_signals` et une alerte `AL69` pour revue backoffice. Si un agent/admin classe le signal `reviewed_benign` (ex. passage télé, collaboration majeure expliquant un pic réel), la déduction est **immédiatement annulée** et le Trust Score recalculé ! |

### 2.3 États, cas particuliers et affichage du Trust Score

| Situation du compte | `score_status` | `score_value` affiché aux marques | `confidence_level` | Libellé / Explication |
|---|---|---|---|---|
| Compte non connecté et sans badge manuel | `unverified` | `null` (affiché **« Non vérifié »**, jamais `0/100`) | `none` | « Compte non vérifié par INFLUXX (chiffres déclarés) » |
| Compte connecté OAuth < 30 j (données initiales fraîches) | `partial` | Calculé (typ. **80–85/100**) | `medium` | « Compte connecté via API officielle · Historique en cours de constitution » |
| Compte connecté OAuth ≥ 90 j, frais, cohérent, sans anomalie | `computed` | Calculé (typ. **95–100/100**) | `high` | « Compte vérifié via API officielle · Données à jour · Historique stable » |
| Badge manuel `account_verified` + `audience_verified` (sans OAuth, ex. IG/TikTok avant Phase 2) | `computed` | Calculé (max **~75/100**) | `medium` | « Propriété et audience constatées sur pièce par INFLUXX » *(valorise l'existant tout en récompensant la connexion OAuth !)* |
| Connexion en `reauth_required` > 14 j ou données > 90 j | `stale` | Calculé (dégradé) + pastille « À actualiser » | `low` | « Données anciennes (> 90 j) — reconnexion attendue » |
| Compte déconnecté volontairement (après purge 24 h) | `unverified` *(ou retour au badge manuel s'il existe)* | `null` (ou score manuel) | `none` / `low` | « Connexion API interrompue par le créateur » |

---

## 3. Spécification du INFLUXX Performance Score (0 à 100 points)

### 3.1 Challenge critique de la pondération indicative (35 / 30 / 20 / 15)

La pondération proposée en §6 (*Visibilité 35 % · Engagement 30 % · Régularité 20 % · Progression 15 %*) est saine dans ses grands équilibres, mais présente **deux vulnérabilités mesurables** qu'un architecte senior doit corriger :

1. **Sur-pondération de la Progression (15 %) :**
   - La croissance à court terme est **très bruitée** (un seul Short viral peut doubler la progression sur 30 jours) et **structuralement défavorable aux créateurs matures** (une chaîne saine à 300k abonnés qui maintient +1 %/mois et des vues ultra-stables est souvent plus rentable pour une marque qu'une petite chaîne volatile).
   - De plus, sur Instagram et TikTok (futures Phases 2–3), les API ne fournissent pas d'historique rétroactif d'abonnés au jour 1 : la Progression sera absente pendant les 60 premiers jours suivant la connexion !
2. **Sous-pondération de la Régularité (20 %) :**
   - Pour une marque qui finance une campagne sponsorisée, le risque n° 1 est la **variance** (un créateur qui fait 100k vues sur une vidéo et 2k vues sur les 4 suivantes offre une prévisibilité très faible). Monter la Régularité à **25 %** récompense directement la fiabilité d'exécution.

**Pondération retenue (`perf-v1.0`, soumise à arbitrage `DG-8`) :**

| Dimension | Proposition initiale | **Pondération retenue (`perf-v1.0`)** | Justification |
|---|---:|---:|---|
| **D1 — Capacité de visibilité** | 35 % | **35 %** | Inchangée : capacité réelle d'exposition médiane et de portée relative par rapport à la communauté. |
| **D2 — Engagement** | 30 % | **30 %** | Inchangée : qualité d'interaction réelle par vue/portée, adaptée aux métriques disponibles par réseau. |
| **D3 — Régularité des performances** | 20 % | **25 %** *(+5 pts)* | Récompense la prévisibilité des résultats (faible dispersion IQR, taux de constance, régularité de rythme). |
| **D4 — Progression** | 15 % | **10 %** *(−5 pts)* | Capture les dynamiques positives/négatives durables sans sur-pénaliser les comptes matures ni sur-récompenser un pic éphémère ; redistribuable sans déséquilibre en cas froid. |
| **Total** | **100 %** | **100 %** | |

### 3.2 Fenêtre de référence, seuils minimaux et gestion des données manquantes

- **Fenêtre de référence standard :** **90 jours glissants** (`[J−90, J−2]` pour absorber la latence de stabilisation de 48 h des vues/Analytics).
- **Extension de fenêtre pour formats longs à faible cadence (ex. YouTube documentaire/mensuel) :** si le créateur a publié entre 3 et 4 vidéos longues sur 90 j, la fenêtre s'étend automatiquement à **180 jours glissants** (mentionné dans l'explication : *« Période de référence : 180 jours »*).
- **Nombre minimal de contenus éligibles (`M_min`) :** **5 contenus permanents publics** dans le même format sur la fenêtre (`90 j` ou `180 j`). En dessous de 5 contenus : `score_status = 'insufficient_data'`, `score_value = null` (*« Historique insuffisant : au moins 5 publications requises dans ce format »*).
- **Redistribution dynamique des poids (donnée manquante ≠ 0) :**
  - Si une dimension entière est incalculable (ex. `D4 Progression` faute de ≥ 60 j d'historique ou < 3 contenus par demi-fenêtre), son poids `w_missing` est **redistribué proportionnellement** sur les dimensions calculables :
    $$w'_i = \frac{w_i}{\sum_{j \in \text{calculables}} w_j}$$
  - Ex. sans Progression (`10 %`), les poids effectifs deviennent : `D1 = 38,89 %`, `D2 = 33,33 %`, `D3 = 27,78 %`.
  - Si **D1 (Visibilité)** ou **D2 (Engagement)** est totalement incalculable → le score n'est **pas calculé** (`insufficient_data`).
  - L'indice de confiance reflète explicitement la complétude :
    - `high` : 4/4 dimensions calculées, `M ≥ 10` contenus, API officielle fraîche ≤ 14 j, cohorte empirique `N ≥ 30`.
    - `medium` : 3/4 dimensions (ex. sans Progression), ou `5 ≤ M < 10`, ou utilisation des priors de démarrage (`social.benchmark_priors`).
    - `low` : données âgées de 31–90 j ou fenêtre étendue à 180 j avec `< 7` contenus.

### 3.3 Système de comparabilité : cohortes homogènes, percentiles et démarrage à froid

Pour garantir qu'un **micro-créateur performant (15k abonnés)** puisse obtenir **88/100** tandis qu'un **méga-compte en perte de vitesse (800k abonnés)** obtient **42/100**, toutes les métriques de volume et d'engagement sont converties en **rang percentile `P ∈ [0, 100]`** au sein d'un groupe de pairs strictement homogène.

- **Clé de cohorte :** `(network_code, content_format, audience_tier, primary_topic_code)`
  - `content_format` : **`long_video`** (YouTube VOD > 180 s ou `VIDEO_ON_DEMAND`), **`short_video`** (YouTube Shorts, IG Reels, TikTok), **`image`**, **`carousel`**. **Une vidéo YouTube longue n'est JAMAIS comparée à un Short ni à un Reel.**
  - `audience_tier` : les 5 tranches déjà en base (`reference.audience_bands` : `nano <10k`, `micro 10k–50k`, `mid 50k–500k`, `macro 500k–1M`, `mega 1M+`).
- **Échelle de repli hiérarchique (seuil statistique `N_min = 30` créateurs actifs par cohorte) :**
  1. Cohorte exacte `(network, format, audience_tier, primary_topic)` si `N ≥ 30` ;
  2. Cohorte transversale `(network, format, audience_tier, ALL_TOPICS)` si `N ≥ 30` ;
  3. **Priors de référence versionnés (`social.benchmark_priors`)** : courbe piecewise-linear définie par 6 ancres (`p10, p25, p50, p75, p90, p95`) par `(network, format, audience_tier)`, stockée en base, versionnée et administrable (utilisée au lancement tant que la base INFLUXX n'atteint pas 30 comptes par cohorte ; interpolation linéaire monotone bornée sur `[0, 100]`).
- **Tâche de recalcul des cohortes :** tâche périodique hebdomadaire (`benchmark_refresh`, dans `E-8`) recalculant `social.benchmark_cohorts` sur les comptes actifs non suspendus ayant `TrustScore ≥ 50` (afin que des comptes non vérifiés ou anormaux ne polluent pas les benchmarks !).

### 3.4 Formules détaillées des 4 dimensions (pour un réseau et un format donné)

Soit $C = \{c_1, \dots, c_M\}$ les $M \ge 5$ publications éligibles du format sur la fenêtre de référence.

#### D1 — Capacité de visibilité (`35 %`)
- **`V1` (60 % de D1) — Vues médianes normalisées :**
  - $\tilde{v} = \text{median}_{c \in C}(\text{exposure}(c))$, où `exposure(c)` = `views` (YouTube, TikTok) ou `reach` (Instagram, avec repli documenté sur `views`). L'usage de la **médiane** neutralise les publications exceptionnellement virales.
  - Score `V1` = rang percentile `P_cohort(ṽ)` ∈ `[0, 100]` dans la cohorte `(network, format, audience_tier)`.
- **`V2` (40 % de D1) — Ratio d'activation d'audience (indépendant de la taille) :**
  - Si `followers_count` est disponible et > 0 : $r_{\text{vis}} = \frac{\tilde{v}}{\text{followers\_count}}$ (winsorisé au `P99` de la cohorte).
  - Score `V2` = rang percentile `P_cohort(r_vis)` ∈ `[0, 100]`.
  - *(Si `followers_count` est `hidden_by_owner`, `V1` prend 100 % de D1 et `confidence` baisse d'un cran.)*
- $D_1 = 0{,}60 \cdot V_1 + 0{,}40 \cdot V_2$.

#### D2 — Engagement (`30 %`)
- Pour chaque contenu $c \in C$ ayant $\text{exposure}(c) \ge 100$ (évite les divisions instables sur un post tout juste publié), on calcule le **taux d'engagement pondéré adapté aux métriques réellement disponibles** sur le réseau :
  $$E_{\text{weighted}}(c) = \frac{\sum_{k \in K_{\text{avail}}} \alpha_k \cdot m_k(c)}{\text{exposure}(c)}$$
  avec les poids d'intensité d'effort utilisateur :
  - `likes` : $\alpha_{\text{like}} = 1{,}0$
  - `comments` : $\alpha_{\text{comment}} = 3{,}0$ *(cohérent avec `D61` : un commentaire implique un engagement fort)*
  - `shares` : $\alpha_{\text{share}} = 4{,}0$ *(signal fort de recommandation organique)*
  - `saves` : $\alpha_{\text{save}} = 4{,}0$ *(signal fort d'intention/utilité sur Instagram/TikTok)*
- **Normalisation par la même formule dans la cohorte :** le percentile `P_cohort` est calculé sur la **même signature de métriques disponibles** (ex. sur YouTube avec Analytics actif : `likes+comments+shares` ; sur YouTube Data seul : `likes+comments` — ainsi un créateur sans scope `shares` n'est pas comparé contre un benchmark qui inclut `shares` !).
- **`E1` (75 % de D2)** = `P_cohort(median(E_weighted))`.
- **`E2` (25 % de D2)** = `P_cohort(median(comments / exposure))` *(profondeur conversationnelle, alignée sur `D61`)* — si `comments` disponible, sinon `E1` prend 100 %.
- $D_2 = 0{,}75 \cdot E_1 + 0{,}25 \cdot E_2$.

#### D3 — Régularité des performances (`25 %`)
- **`R1` (45 % de D3) — Stabilité des vues (dispersion robuste IQR) :**
  $$\text{cv}_{\text{robuste}} = \frac{P_{75}(v) - P_{25}(v)}{\max(\tilde{v}, 1)}$$
  Converti en score monotone décroissant : $R_1 = 100 \cdot \exp(-0{,}65 \cdot \text{cv}_{\text{robuste}})$ *(ex. `cv = 0,25` très stable → **85/100** ; `cv = 0,80` modéré → **59/100** ; `cv = 2,50` très erratique → **20/100**)*.
- **`R2` (30 % de D3) — Taux de constance (Hit Rate) :**
  Proportion des contenus $c \in C$ atteignant au moins **60 %** de la médiane personnelle $\tilde{v}$ :
  $$R_2 = 100 \cdot \frac{|\{c \in C : v(c) \ge 0{,}60 \cdot \tilde{v}\}|}{M}$$
- **`R3` (25 % de D3) — Régularité de publication (sans biais pro-spam) :**
  Sur les intervalles $\Delta t_k$ (en jours) entre publications successives sur la fenêtre :
  - On mesure la régularité relative des intervalles $\text{cv}_{\Delta t} = \text{IQR}(\Delta t) / \max(\text{median}(\Delta t), 1)$ et l'absence de trou prolongé (> `3 × median(Δt)` et > 30 j).
  - Un créateur publiant 1 vidéo longue tous les 14 jours de façon régulière obtient ~90/100 tout comme un créateur publiant 3 Shorts/semaine de façon constante.
- $D_3 = 0{,}45 \cdot R_1 + 0{,}30 \cdot R_2 + 0{,}25 \cdot R_3$.

#### D4 — Progression (`10 %`, dynamique)
Requiert au moins **60 jours d'historique** et au moins **3 contenus** dans chacune des deux demi-fenêtres : $H_1$ (`[J−90, J−46]`) et $H_2$ (`[J−45, J−2]`). Sinon, D4 est marquée `unavailable` et ses 10 % sont redistribués.
- $\Delta_{\text{vis}} = \frac{\tilde{v}_{H_2} - \tilde{v}_{H_1}}{\max(\tilde{v}_{H_1}, 1)}$ (poids 50 %)
- $\Delta_{\text{eng}} = \frac{\tilde{e}_{H_2} - \tilde{e}_{H_1}}{\max(\tilde{e}_{H_1}, 0{,}0001)}$ (poids 30 %)
- $\Delta_{\text{sub}} = \frac{\text{followers}_{J_0} - \text{followers}_{J_{-90}}}{\max(\text{followers}_{J_{-90}}, 1)}$ (poids 20 %, redistribué sur vis/eng si historique abonnés < 60 j)
- Transformation sigmoïde douce centrée sur la stabilité (`0 %` de variation = **55/100**, jamais punitif pour un créateur stable ; `+30 %` → ~82/100 ; `−30 %` → ~28/100 ; bornée pour empêcher un pic viral de tout écraser) :
  $$g(\Delta) = \frac{100}{1 + \exp\!\left(-4{,}0 \cdot (\text{clamp}(-1, 1, \Delta) + 0{,}05)\right)}$$

### 3.5 Agrégation multi-formats (au sein d'un même réseau) et score global multi-réseaux

1. **Multi-formats sur un réseau (ex. YouTube Vidéos longues + YouTube Shorts) :**
   - Chaque format éligible ($M_f \ge 5$) reçoit son propre score $S_f$ comparé **uniquement** à sa propre cohorte de format.
   - Si un seul format est éligible → $S_{\text{réseau}} = S_f$.
   - Si deux formats ou plus sont éligibles (ex. VOD + Shorts) → moyenne pondérée par la part de publications de chaque format sur la fenêtre, **plafonnée dans l'intervalle `[0,30 ; 0,70]`** afin qu'un volume massif de Shorts ne masque jamais la performance des vidéos longues (et inversement).
   - **Exposition obligatoire du détail par format :** `YouTube : 82/100 (Vidéos longues : 85 · Shorts : 76)`.
2. **Score global multi-réseaux (optionnel, jamais masquant) :**
   - **Les scores par réseau sont toujours affichés en premier** (`YouTube 86 · Instagram 72 · TikTok 91`).
   - Le score global multi-réseaux est calculé **uniquement si au moins 2 réseaux distincts** ont un Performance Score valide (`computed`). S'il n'y a qu'un seul réseau calculé, on affiche son score nommé par son réseau (pas de « score global » redondant).
   - **Formule de pondération sous-linéaire (anti-écrasement par un gros compte dormant) :**
     $$w_r = \log_{10}\!\big(\max(\text{followers}_r,\, 100)\big) \times \gamma_{\text{conf}}(r)$$
     avec $\gamma_{\text{conf}} = 1{,}0$ (`high`), $0{,}85$ (`medium`), $0{,}65$ (`low`).
     $$S_{\text{global}} = \text{round}\!\left(\frac{\sum_r w_r \cdot S_r}{\sum_r w_r}\right)$$
   - **Indicateur de disparité obligatoire :** si $\max(S_r) - \min(S_r) \ge 20$ points, l'UI affiche un fragment explicatif dédié (*« Performance contrastée selon les réseaux — consultez le détail par plateforme »*).

---

## 4. Exemples chiffrés de validation

| Profil simulé | Abonnés | Données clés (90 j) | Trust Score | Performance Score | Vérification d'équité |
|---|---|---|---:|---:|---|
| **Micro YouTube VOD** (tech, connecté depuis 120 j, frais 2 j) | 18 500 | 9 vidéos longues, vues médianes 14 200 (`r_vis = 0,77`), eng. 5,4 %, IQR/méd 0,30, hit-rate 89 %, progression +12 % | **98/100** (`high`) | **87/100** (`high`) *(D1=91, D2=88, D3=86, D4=71)* | Un micro-compte très actif bat un méga-compte mou. |
| **Méga YouTube VOD en perte de vitesse** (connecté 180 j, frais 1 j, écart déclaré 45 % au départ) | 650 000 | 8 vidéos longues, vues médianes 28 000 (`r_vis = 0,04`), eng. 1,1 %, IQR/méd 1,45, hit-rate 50 %, progression −28 % | **85/100** (`high`, −15 sur T4) | **39/100** (`high`) *(D1=41, D2=35, D3=44, D4=30)* | La taille brute ne gonfle jamais artificiellement le score. |
| **Nouveau créateur YouTube connecté hier** (12 Shorts, 0 historique antérieur) | 8 200 | 12 Shorts, vues médianes 9 500, eng. 4,2 %, stable, D4 indisponible (< 60 j) | **85/100** (`medium`, T5=3, T6=7 neutre) | **78/100** (`medium`, D4 redistribuée, priors) | Pas de pénalité injuste au cas froid ; confiance transparente. |
| **Créateur YouTube refusant tout partage démographique** | 45 000 | Identique au profil 1, 4 consentements = `false` | **98/100** | **87/100** | **0 pt de pénalité** sur les deux scores. |
| **Créateur YouTube avec 2 vidéos en 180 j** | 30 000 | 2 vidéos longues seulement (`< M_min = 5`) | **92/100** (`high`) | **`null` (`insufficient_data`)** | Trust élevé (compte réel et frais), Performance honnêtement non calculable. |

---

## 5. Règles de gestion (`RG-SC01` à `RG-SC06`) et critères d'acceptation

- **RG-SC01** : Trust Score et Performance Score sont calculés **exclusivement** par `packages/domain/src/scoring/` (fonctions pures, aucune logique dans les composants React ni en SQL ad hoc).
- **RG-SC02** : Chaque calcul persiste `formula_version` (ex. `trust-v1.0`, `perf-v1.0`) dans `social.score_snapshots` afin de garantir l'auditabilité et le rejeu en cas d'évolution de pondération.
- **RG-SC03** : Tout recalcul est déclenché automatiquement à la fin d'un job `initial_sync` / `periodic_sync` / `on_demand_sync`, lors d'une décision de badge (`verification.badges`), lors d'une déconnexion OAuth, ou lors du classement `reviewed_benign` d'une anomalie `T6`.
- **RG-SC04** : Les fragments `explanation_codes` générés pour la Couche A ne contiennent **jamais** de valeur brute (jamais « 14 200 vues médianes » ni « 5,4 % d'engagement » — uniquement des codes fermés traduits, ex. `perf.visibility.strong_vs_peers`, `trust.data.official_api_fresh`).
- **RG-SC05** : Les deux scores ne modifient pas automatiquement le tri par défaut de la recherche marque (`10` RG35) sans décision ultérieure dédiée (`D11`) ; conformément à **`DG-9`** (tranchée 2026-12-16), ils sont affichés comme indicateurs d'aide à la décision sur le **profil anonyme ouvert uniquement** (la carte de recherche résumée `PhotoCard` reste légère conformément à `D101`).
- **RG-SC06 (Fichier unique de constantes de pondération — arbitrage fondateur 2026-12-16, `DG-8`)** : **Toutes** les pondérations, barèmes, coefficients et seuils du Trust Score et du Performance Score (`T1`–`T6`, pénalités `ANOM_*`, poids `D1`–`D4` `35/30/25/10`, sous-poids `V1/V2`, `E1/E2`, coefficients d'interactions `α_like/comment/share/save`, `R1/R2/R3`, bornes `D4`, bornes multi-formats `[0.30, 0.70]`, `γ_conf`, `M_min = 5`, `N_min = 30`, seuil de disparité `20 pts`, et `FORMULA_VERSION`) sont regroupés **dans un unique module de constantes typé et immuable** : `packages/domain/src/scoring/weights.ts`. Aucun poids ni coefficient ne doit être dupliqué ou codé en dur dans `trust.ts`, `performance.ts`, `composite.ts`, l'API ou le SQL. Un test unitaire bloquant vérifie à chaque exécution que les sommes de pondérations valent exactement `100` (ou `1.0`) afin qu'une future optimisation des poids soit sûre et versionnée (`formula_version`).

```gherkin
Fonctionnalité: Calcul explicable des INFLUXX Trust Score et Performance Score

  Scénario: CA-SC01 — Indépendance entre Trust Score et Performance Score
    Étant donné un compte YouTube connecté depuis 120 jours avec des données fraîches (< 7 j) mais seulement 2 vidéos publiées
    Quand le worker exécute social.compute_scores
    Alors le Trust Score est calculé (>= 90/100, statut "computed")
    Et le Performance Score est enregistré avec score_status = "insufficient_data" et score_value = NULL

  Scénario: CA-SC02 — Séparation stricte des formats YouTube Long vs Shorts
    Étant donné une chaîne YouTube ayant 8 vidéos longues et 15 Shorts sur 90 jours
    Quand le moteur calcule le Performance Score
    Alors les vidéos longues sont comparées uniquement à la cohorte "youtube / long_video / audience_tier"
    Et les Shorts sont comparés uniquement à la cohorte "youtube / short_video / audience_tier"
    Et format_breakdown stocke les deux sous-scores séparément

  Scénario: CA-SC03 — Annulation d'une déduction d'anomalie après revue humaine
    Étant donné un compte dont le Trust Score a subi une déduction de -4 pts pour ANOM_SUB_SPIKE
    Quand un agent backoffice classe le signal en "reviewed_benign" avec motif
    Alors le Trust Score est recalculé immédiatement sans la déduction de -4 pts
    Et la décision est journalisée dans audit.audit_events
```
