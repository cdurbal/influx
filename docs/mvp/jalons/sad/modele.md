# SAD — Modèle du consentement démographique (`architecte`, 2026-12-30)
> Fait foi pour les noms.

## 1. Clé et forme
- **Clé = ligne** (`social_account_id`) : ligne manuelle sans connexion (`D116`), connexion 1:1 (`0413`), choix gardé à la reconnexion.
- `social.audience_sharing_consents` (`02` §3.2, RG-CONF04) :
  - PK `(social_account_id, dimension)` ; FK `(social_account_id, account_id)` vers `creator_social_accounts`, en cascade ;
  - `is_shared_with_brands`, `includes_official_api` (défaut `false`, CHECK `shared or not includes`), `label_version`, `last_event_id`, `updated_at` ;
  - rangée absente = `false` ; rien créé à la connexion (RG-CONF05).
- Journal `social.audience_sharing_consent_events` (RG-CONF20), en ajout seul (`influx.assert_append_only`, `0005`) :
  - `account_id`, `social_account_id` (sans FK), `network_code`, `dimension`, deux booléens ;
  - `source` : `creator_ui`, `migration_d116`, `oauth_disconnect` ou `erasure` ;
  - `label_version` (requise si `creator_ui`), `request_id`, `occurred_at`.
- Porte `social.set_own_audience_sharing_consents(uuid, bool×4, label_version, request_id)` :
  - DEFINER `influx_social_definer`, EXECUTE `influx_creator` ;
  - `null` = inchangé ; ligne d'autrui : `no_data_found` (404) ;
  - `includes_official_api` = valeur, si connexion vivante ;
  - dans la même transaction (RG-CONF08) : un événement par changement, l'audit `social.audience_consent_changed` (sujet `creator_social_account`, sans valeur), puis `refresh_creator_public_line_audience`.
- Lecture `social.read_own_audience_sharing_consents(uuid)` : partage, `includes`, disponibilité API, date, jamais de valeur. RLS : le créateur lit ses rangées ; `influx_advertiser`, rien, pas même USAGE `social` (`02` §4).
- Route `GET|PATCH /v1/me/social/accounts/:socialAccountId/sharing-consents`, `no-store` (CL-C3).

## 2. Reprise `D116`
- `0456` (rejouable) passe à `true` toute dimension saisie dans `creator_audience_*`, publiée ou non, avec `includes=false` et un événement `migration_d116`. `other` n'est pas repris.
- Ligne ou dimension saisie après `SA-2` : `false` jusqu'à activation (invariant 2). L'éditeur manuel n'écrit aucun consentement.
- Connexion : aucune écriture (RG-CONF07) ; API privée, déclaratif servi (CL-C2). Activer pendant la connexion pose `includes=true` : l'API l'emporte.
- Statut `disconnected|revoked|suspended_by_admin` : trigger sur `social.connections`, `includes=false` (événement `oauth_disconnect`), rafraîchissement.

## 3. Source par dimension
- **API** si la dimension est partagée, `includes=true`, le dernier relevé `available` et la connexion vivante ; sinon **déclaratif** partagé ; sinon **rien** (CL-C1, RG-CONF11 : `null`, jamais `0`).
- Conversions :
  - parts : `floor(shareBp/100)`, puis tranches RG58 ;
  - pays : principal = part maximale (égalité : le code), 4 autres au plus ;
  - âges : 18 ans et plus seulement (`D15`) ; un code inconnu est ignoré ;
  - genres : `female` et `male`.
- `other` : stocké, jamais projeté.
- Règle unique : `social.shareable_line_audience(uuid)` rend dimension, code, `share_bp`, source et date :
  - DEFINER `influx_social_definer`, lit `creator_audience_*` par politique ;
  - EXECUTE `influx_identity_definer` et `influx_intro_owner`.
- Rafraîchie par la porte, le trigger de déconnexion et des triggers d'instruction INSERT/DELETE sur `audience_demographics_snapshots` (synchro `0417`, purges `0415`, effacement, cascade). `creator_layer_a()` et la recherche inchangées.

## 4. Couche I (RG-CONF13)
- **Porte nouvelle** `matching.read_revealed_audience(introduction_id)` (étendre `0427` contredirait `l4d/modele.md` §3) :
  - DEFINER `influx_intro_owner`, garde de révélation de `0427`, lecture par `shareable_line_audience` ;
  - rend réseau, handle, dimension, code, `share_bp` exact, source et date des seules dimensions partagées.
- Refus 42501 `introduction_forbidden` ; partie effacée : zéro rangée (EC-L4D-02-2) ; retrait visible à la lecture suivante.
- **Seul droit nouveau** d'`influx_advertiser` : EXECUTE sur cette porte, rien sur `social.*` ni `profiles.creator_%` (invariant 6) ; pas l'arrêt de 04.

## 5. `official_api_stale`
- Le CHECK de `creator_public_networks.figures_source` admet `official_api` et `official_api_stale`.
- `refresh_creator_public_network`, recréée, lit le badge « Audience vérifiée » par `verification.official_line_figures(uuid)` (DEFINER `influx_verification_definer`, politique `_0225` inchangée) :
  - badge `active` : `official_api` ;
  - badge `to_refresh` : `official_api_stale` ;
  - au-delà de 30 jours, badge expiré (`0423`, `D123`), puis RG-CONF02.
- Date du relevé ; portée déclarée (RG39) ; calcul en base, jamais en TS ; trigger sur `verification.badges` (`evidence_source='official_api'`).

## 6. Export et effacement (RG-CONF21, RG-CONF22, `SA1-RGPD`)
- **Export** : `creator_profile.social` (`export_categories` inchangé).
  - connexions (métadonnées), `connection_history`, consentements et journal (sans `request_id`), relevés de compte et démographiques ;
  - jamais jetons, états OAuth, anomalies, scores ; contenus par vidéo exclus (EC-SAD-01-1).
- **Effacement** (`execute_request`) :
  - connexions pseudonymisées (`external_account_id='deleted:'||id`, handle, nom et URL à `null`, statut `disconnected`) : index anti-usurpation libéré ;
  - un job `revocation_cleanup` par connexion (`0422`, aucun appel réseau) ;
  - relevés et contenus purgés ;
  - consentements à `false` (événements `erasure`) ;
  - journaux conservés, pseudonymes comme `identity.consent_events`.
- **Jetons** gardés pour le job, qui les efface ; le worker ne révoque pas encore chez le fournisseur (`processRevocationCleanup`), étape requise avant `live` (`SA1-RGPD`).

## 7. Objets
- **`0456`** : tables, RLS, deux portes, audit, reprise, `expected-rights.ts`.
- **`0457`** : `shareable_line_audience`, `official_line_figures`, deux `refresh_*` recréées, CHECK, triggers.
- **`0458`** : `read_revealed_audience` ; `export_document` et `execute_request` recréées, delta social seul.
