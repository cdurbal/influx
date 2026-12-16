# 04 — Spécification de la Confidentialité des Statistiques et du Consentement Démographique

> **Date :** 2026-12-16 · **Format :** `feature-spec` INFLUXX (`RG-CONF01` à `RG-CONF24`, Cas limites, Gherkin).
> **Livrable couvert :** Livrable 8 (Gestion de la confidentialité et du consentement).
> **Références contraignantes :** `D15`, `D16`, `D45`, `D46`, `D63`, `D110`, `03` §3.2 & P5, `07` §B/F, `10` RG47–RG50 & RG79–RG82, `docs/ai/decisions-gemini.md` (`DG-1`, `DG-3`).

---

## 1. Principe fondateur : quatre cercles strictement étanches

INFLUXX applique une **séparation architecturale stricte** (en base de données, dans l'API et dans l'UI) entre quatre cercles de données qu'il est **interdit de confondre** :

| Cercle | Contenu | Qui y accède | Base juridique / technique |
|---|---|---|---|
| **1. Données collectées par INFLUXX** | Snapshots bruts API (compte, contenus individuels, démographie agrégée), jetons OAuth chiffrés. | Système (`worker`), `admin`/`agent` (`aal2`, journalisé, hors tokens). **Jamais les marques.** | Exécution du service + scopes OAuth accordés par le créateur. |
| **2. Données exploitées en interne (calculs)** | Vues par contenu, likes, commentaires, partages, enregistrements, dispersion, tendances, écarts déclaré/API, signaux d'anomalie. | Moteur de scoring (`E-8`), vue interne backoffice. **Jamais exposées en brut aux marques.** | Finalité déclarée de calcul du Trust Score et du Performance Score (indépendant du consentement d'affichage démographique). |
| **3. Données partagées volontairement (Opt-In)** | Répartition géographique (pays), tranches d'âge (18+), répartition de genre, autres dimensions démographiques disponibles. | Marques **uniquement pour chaque dimension explicitement activée** par le créateur (`is_shared_with_brands = true`). | **Consentement d'affichage granulaire, explicite, libre et révocable à tout moment** (`social.audience_sharing_consents`), totalement distinct des scopes OAuth et du consentement marketing (`D63`). |
| **4. Données affichées aux marques** | Projection filtrée selon la phase de mise en relation (**Couche A avant révélation `D45`** vs **Couche I après double acceptation `D45`**). | `influx_advertiser` via les seules portes SQL autorisées. | Contrôle appliqué **en PostgreSQL** (jamais par simple masquage React). |

---

## 2. Réconciliation avec le modèle courté INFLUXX (Couche A vs Couche I, `DG-1`)

> **Arbitrage critique `DG-1` :** Le cahier des charges §4.1 demande que les informations publiques des comptes sociaux (nom du compte, URL du profil, nombre d'abonnés, réseau, date d'actualisation) puissent être affichées aux marques, le nombre d'abonnés restant toujours visible même à niveau de confidentialité élevé.
> Or, l'invariant cœur d'INFLUXX (`D16`, `D45`, `10` RG48, RG79–RG82) interdit formellement d'exposer le **nom du compte**, l'**URL** et le **nombre exact d'abonnés** à une marque **avant la double acceptation** (sinon la marque trouve le créateur sur YouTube en 3 secondes et contourne INFLUXX).

La matrice ci-dessous réconcilie les deux exigences sans sacrifier le modèle économique :

| Donnée | Couche A — Marque **avant révélation (`D45`)** *(Recherche & profil anonyme)* | Couche I — Marque **après double acceptation (`D45`, Lot 4)** *(Révélé)* | Backoffice (`agent` / `admin`, `aal2` journalisé) |
|---|---|---|---|
| **Réseau social concerné** (`youtube`, …) | **Toujours visible** | **Toujours visible** | Visible |
| **Nom du compte / chaîne (`handle`, `display_name`)** | **MASQUÉ (`D16`/`10` RG48)** — jamais dans le JSON | **Toujours visible** | Visible |
| **URL du profil / chaîne** | **MASQUÉ (`D16`/`10` RG48)** — jamais dans le JSON | **Toujours visible** | Visible |
| **Nombre d'abonnés** | **Toujours visible en TRANCHE** (`audience_band` — ex. `10k–50k`), même en confidentialité maximale | **Toujours visible en VALEUR EXACTE** (ex. `24 300`, avec mention « arrondi plateforme » si YouTube), même en confidentialité maximale | Valeur exacte + historique |
| **Provenance & date d'actualisation des abonnés** | **Toujours visible** : distinction visuelle + textuelle `API officielle` vs `Constaté par INFLUXX` vs `Déclaré` + date UTC | **Toujours visible** : provenance + date exacte de dernière synchro | Provenance + date + historique complet |
| **Statistiques privées détaillées** (vues/portée/impressions/likes/partages/enregistrements par post) | **JAMAIS EXPOSÉES** (utilisées en interne pour le Performance Score uniquement) | **JAMAIS EXPOSÉES en brut** (indicateurs synthétiques autorisés + D61 exacts uniquement) | Synthèse + historique + écarts |
| **INFLUXX Trust Score** | **Visible** : note `/100` (ou état `En cours`/`Non vérifié`) + niveau de confiance + 2–4 raisons sans donnée brute (`DG-4`) | **Visible** : note `/100` + confiance + décomposition synthétique + raisons | Complet + détail anomalies `T6` |
| **INFLUXX Performance Score** | **Visible** : note `/100` par réseau (et global si ≥ 2 réseaux) + confiance + facteurs explicatifs sans valeur brute | **Visible** : note `/100` par réseau + détail par format (ex. Vidéos longues / Shorts) + confiance + facteurs | Complet + sous-scores + cohortes |
| **Démographie : Pays d'audience** | **Uniquement si consentement `audience_country = true`** → en **tranches** (`≥ 80 %`, `50–80 %`, `< 50 %`, `10–25 %`, `25–50 %`, `> 50 %`, `< 10 %` omis) | **Uniquement si consentement `audience_country = true`** → en **pourcentages exacts** | Valeurs exactes + statut de consentement |
| **Démographie : Tranches d'âge (18+)** | **Uniquement si consentement `audience_age = true`** → en **tranches** (`18–24`..`45+`) | **Uniquement si consentement `audience_age = true`** → en **pourcentages exacts** | Valeurs exactes + statut de consentement |
| **Démographie : Genre de l'audience** | **Uniquement si consentement `audience_gender = true`** → en **tranche** (`majorité féminine` / `mixte` / `majorité masculine`) | **Uniquement si consentement `audience_gender = true`** → en **pourcentages exacts** | Valeurs exactes + statut de consentement |
| **Démographie : Autres dimensions (si disponibles)** | **Uniquement si consentement `audience_other = true`** → en tranches agrégées | **Uniquement si consentement `audience_other = true`** → agrégats autorisés | Agrégats + statut |
| **Données individuelles d'abonnés** (noms, IDs, commentaires texte) | **INTERDIT (jamais collecté)** | **INTERDIT (jamais collecté)** | **INTERDIT (jamais collecté)** |
| **E-mail / téléphone du créateur** | **INTERDIT (`D46`)** | **INTERDIT (`D46`)** | Interne uniquement |

---

## 3. Règles de gestion (`RG-CONF01` à `RG-CONF24`)

### A — Données publiques et distinction de provenance

- **RG-CONF01 (Visibilité permanente des abonnés) :** Le nombre d'abonnés (en tranche en Couche A, en valeur exacte en Couche I après révélation) reste **toujours visible** aux marques dès lors que le profil créateur est publié et `is_searchable = true`, quel que soit le niveau de confidentialité choisi par le créateur pour sa démographie. *(Exception technique : si le créateur a masqué ses abonnés sur YouTube même via `hiddenSubscriberCount = true`, la valeur est `unavailable` / « Masqué sur la plateforme », jamais `0`.)*
- **RG-CONF02 (Distinction stricte de provenance et fraîcheur) :** Chaque affichage d'abonnés ou d'indicateur de réseau porte **sans ambiguïté** (libellé + icône, jamais la couleur seule — WCAG AA) l'une des quatre provenances hiérarchiques :
  1. `official_api` (synchro ≤ 30 j) : « Synchronisé via API officielle · le {date} » ;
  2. `official_api_stale` (synchro > 30 j ou reconnexion requise) : « Synchronisation à actualiser · dernier relevé le {date} » ;
  3. `agent_observed` (`audience_verified` actif ≤ 90 j) : « Constaté par INFLUXX · le {date} » ;
  4. `declared` (ou badge expiré) : « Déclaré par le créateur · le {date} » (avec infobulle datée en Couche A selon amendement `RUH` R1).
- **RG-CONF03 (Non-exposition des statistiques privées) :** Les tables `social.content_items`, `social.content_metric_snapshots` et les colonnes brutes de `social.account_snapshots` (vues par vidéo, likes, partages, rétention, portée) n'ont **aucun `GRANT` vers `influx_advertiser`**. Elles ne sortent jamais dans aucune réponse JSON destinée à une marque.

### B — Consentement granulaire démographique

- **RG-CONF04 (Quatre dimensions indépendantes) :** Pour chaque ligne de réseau (`social_account_id`), le créateur gère indépendamment quatre autorisations dans `social.audience_sharing_consents` :
  - `audience_country` — Répartition géographique par pays ;
  - `audience_age` — Tranches d'âge de l'audience (18+ uniquement, `D15`) ;
  - `audience_gender` — Répartition par genre de l'audience ;
  - `audience_other` — Autres dimensions démographiques agrégées disponibles selon les réseaux futurs.
- **RG-CONF05 (Opt-in strict par défaut sur les données API) :** Lors de toute nouvelle connexion OAuth, les quatre dimensions sont initialisées à **`is_shared_with_brands = false`**. Aucune donnée démographique récupérée via API officielle n'est visible par les marques tant que le créateur n'a pas activé explicitement la ou les dimensions souhaitées.
- **RG-CONF06 (Transition des comptes manuels existants — `DG-3`) :** Pour les profils déjà publiés avec une audience saisie manuellement avant le chantier `SA` (sans connexion API), les préférences sont migrées selon l'arbitrage `DG-3` (recommandation : conserver les dimensions manuellement remplies actives par continuité de service tout en offrant immédiatement les 4 interrupteurs de retrait au créateur, et appliquer le défaut `false` strict dès qu'une connexion API est activée).
- **RG-CONF07 (Séparation des consentements) :** L'interface et le modèle de données distinguent explicitement :
  1. **Autorisation technique API (OAuth)** : permet à INFLUXX de lire les statistiques auprès du réseau pour vérification et scoring interne ;
  2. **Consentement d'affichage démographique (`social.audience_sharing_consents`)** : autorise l'exposition agrégée aux marques sur la fiche INFLUXX ;
  3. **Consentement marketing (`identity.consent_events`, `D63`)** : prospection Brevo/Apollo.
  Accepter ou refuser l'un n'altère jamais les deux autres (hors déconnexion OAuth qui cesse la collecte API).
- **RG-CONF08 (Révocabilité immédiate à effet instantané) :** Le créateur peut activer ou désactiver chaque dimension à tout moment depuis « Mes réseaux » (`PATCH /v1/me/social/accounts/:socialAccountId/sharing-consents`). Dans la **même transaction SQL** :
  1. `social.audience_sharing_consents` est mis à jour ;
  2. une ligne immuable est insérée dans `social.audience_sharing_consent_events` (horodatage UTC, valeur, version du libellé affiché, `request_id`) ;
  3. `profiles.refresh_creator_public_line_audience(social_account_id)` est exécuté immédiatement, vidant instantanément de `profiles.creator_public_networks` et `profiles.creator_public_audience` toute dimension passée à `false`.
  Conséquence : dès la milliseconde suivant le clic de retrait, la recherche marque (facette `F6` pays d'audience incluse si `audience_country = false` sur le compte principal !) et le profil anonyme/révélé ne retournent plus la dimension retirée.
- **RG-CONF09 (Information claire sur l'effet recherche de `audience_country`) :** Lorsque le créateur désactive `audience_country` sur son **compte principal**, l'UI l'informe clairement (sans l'en dissuader ni le pénaliser sur ses scores) que son profil ne ressortira plus lorsqu'une marque filtre par pays d'audience (`F6`), tout en restant trouvable sur ses thématiques, réseaux, tranches d'abonnés et langues.
- **RG-CONF10 (Zéro pénalité sur les scores — INVARIANT) :** Le refus ou le retrait de partage d'une ou de toutes les dimensions démographiques **n'a strictement aucun impact** (0 point de pénalité) sur le **Trust Score** et sur le **Performance Score**. Les scores continuent d'être calculés normalement à partir des statistiques internes collectées via OAuth.
- **RG-CONF11 (Interdiction de ré-exposition par inférence) :** Lorsqu'une dimension démographique est désactivée (`false`), elle n'apparaît pas non plus dans les raisons `Proposé car : …` (`search.creator_order`), ni dans les explications textuelles des scores, ni dans les champs JSON (valeur absente / `null` — indistinguable d'une donnée non renseignée en Couche A, afin qu'une marque ne puisse pas déduire un comportement suspect d'un refus de partage !).
- **RG-CONF12 (Zéro donnée individuelle sur les abonnés) :** Conformément à `07` RG62, aucune API ni aucun stockage INFLUXX ne collecte de liste d'abonnés, d'identifiants de spectateurs, ni de textes de commentaires. Toutes les données démographiques sont strictement agrégées et soumises aux seuils anti-réidentification des plateformes.
- **RG-CONF13 (Révélation post-double acceptation et retrait ultérieur) :** Si un créateur retire un consentement démographique *après* une révélation d'identité (`D45`), les vues dynamiques de la fiche créateur dans la conversation (Lot 4) cessent immédiatement d'afficher cette dimension.

### C — Traçabilité, export et effacement RGPD

- **RG-CONF20 (Journal probatoire des consentements) :** `social.audience_sharing_consent_events` est strictement append-only (triggers `UPDATE`/`DELETE` bloqués, exactement comme `identity.consent_events`) et chaque changement émet un événement `social.audience_consent_changed` dans `audit.audit_events` (sans aucune valeur démographique dans le payload d'audit).
- **RG-CONF21 (Export Art. 15 / 20 RGPD) :** `privacy.export_document` inclut l'état courant et l'historique complet des consentements démographiques (`audience_sharing_consents`) ainsi que les métadonnées des connexions sociales et les snapshots agrégés de l'utilisateur.
- **RG-CONF22 (Effacement Art. 17 RGPD) :** `privacy.execute_request` révoque et supprime immédiatement les jetons OAuth, purge les snapshots et scores, et remet tous les consentements à `false` (l'historique probatoire minimal pseudonymisé suit la règle de `identity.consent_events`).
- **RG-CONF23 (Respect des API Terms) :** Les données démographiques collectées via YouTube Analytics API héritent du `retention_expires_at` de 30 jours (renouvelé par synchro active, purgé sous 24 h en cas de déconnexion/révocation).
- **RG-CONF24 (Accessibilité et bilinguisme FR/EN) :** Chaque interrupteur de consentement porte un libellé explicite précisant « de votre audience » (jamais du créateur, `07` RG55), son état écrit (« Partagé avec les marques » / « Privé — non affiché aux marques »), la disponibilité réelle de la donnée sur ce réseau (ex. « Indisponible via l'API TikTok » → interrupteur désactivé avec explication neutre), en FR et en EN, conforme WCAG AA.

---

## 4. Cas limites

| # | Cas limite | Comportement attendu |
|---|---|---|
| **CL-C1** | Créateur active `audience_age = true` sur un réseau qui ne fournit pas l'âge (ex. TikTok Display API ou chaîne YouTube sous le seuil de confidentialité) | L'autorisation est enregistrée (`true`), mais la marque ne voit aucune tranche d'âge tant que la donnée est `restricted_by_threshold` ou `unavailable_by_api` (jamais de tranche vide ou fictive). L'UI créateur indique « Activé — en attente de données disponibles sur ce réseau ». |
| **CL-C2** | Créateur a saisi manuellement ses pays d'audience, puis connecte YouTube OAuth (où le défaut API est `false`) | Les données API restent privées (`false`) jusqu'à activation explicite ; l'UI affiche un bandeau clair « Données démographiques YouTube importées en mode privé — choisissez ce que vous souhaitez partager avec les marques ». Si le créateur active `audience_country = true`, les chiffres officiels API prennent le pas sur le déclaratif. |
| **CL-C3** | Une marque consulte une fiche créateur ouverte dans son onglet au moment où le créateur retire `audience_gender` | Au prochain appel API (`GET /v1/creator-search/profiles/:alias`), `audience_gender_band` est `null` ; aucun cache CDN ou navigateur (`Cache-Control: no-store`) ne sert la donnée retirée. |
| **CL-C4** | Marque tente de forcer un paramètre de requête ou d'accéder directement à une route de démographie | `influx_advertiser` n'a aucun droit SQL sur `social.*` ni sur `profiles.creator_audience_*` ; refus `403` / `404` systématique. |

---

## 5. Critères d'acceptation (Gherkin)

```gherkin
Fonctionnalité: Confidentialité des statistiques et consentement démographique granulaire

  Scénario: CA-CONF01 — Aucune exposition démographique API sans consentement explicite
    Étant donné un créateur qui vient de connecter sa chaîne YouTube avec le scope yt-analytics.readonly
    Et que YouTube Analytics retourne la répartition par pays, âge et genre
    Quand une marque consulte la fiche anonymisée du créateur (Couche A)
    Alors aucune répartition par pays, âge ni genre issue de l'API n'est présente dans la réponse JSON
    Et la tranche d'abonnés ainsi que le Trust Score et le Performance Score restent affichés sans pénalité

  Scénario: CA-CONF02 — Activation indépendante d'une seule dimension démographique
    Étant donné ce même créateur
    Quand il active uniquement le partage "Pays d'audience" et laisse "Âge" et "Genre" désactivés
    Alors la marque voit les tranches de pays d'audience en Couche A (et % exacts en Couche I après révélation)
    Et les tranches d'âge et de genre restent totalement absentes de la réponse API
    Et un événement est enregistré dans social.audience_sharing_consent_events

  Scénario: CA-CONF03 — Retrait immédiat du consentement
    Étant donné un créateur ayant activé "Pays d'audience" et "Tranches d'âge"
    Quand il désactive "Tranches d'âge" depuis son espace créateur
    Alors dans la même transaction SQL, les tranches d'âge disparaissent de profiles.creator_public_networks
    Et la requête suivante d'une marque ne retourne plus aucune donnée d'âge
    Et son Trust Score et son Performance Score restent rigoureusement identiques

  Scénario: CA-CONF04 — Préservation de l'anonymisation avant révélation (DG-1)
    Étant donné un créateur connecté en OAuth YouTube avec un profil publié
    Quand une marque effectue une recherche ou ouvre sa fiche avant double acceptation (D45)
    Alors la réponse JSON ne contient jamais le nom de chaîne, le handle, l'URL YouTube ni le nombre exact d'abonnés
    Et elle contient le réseau, la tranche d'abonnés, la source "official_api" et la date de dernière synchro
```
