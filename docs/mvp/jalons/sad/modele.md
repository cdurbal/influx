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
  - DEFINER `influx_audience_definer` (nouveau, NOLOGIN NOINHERIT, sans membre, patron `0438`) : lecture seule par politique des colonnes utiles de `audience_sharing_consents`, `audience_demographics_snapshots`, `connections` (`id`, `status`), `creator_audience_*`, `reference` ; n'exécute aucune fonction d'autrui (T9.6-O, EC-SAD-01-2) ;
  - EXECUTE `influx_identity_definer` et `influx_intro_owner`, USAGE `social` sans droit de table.
- EC-SAD-01-2 : propriétaire `influx_social_definer` ou `influx_verification_definer` écarté. `influx_social_definer` exécute `verification.apply_official_*` (`0423`), dont le propriétaire lit `verification.evidence_files` : la pièce deviendrait atteignable depuis la marque (T9.6-O). Écartés aussi : `influx_identity_definer` propriétaire (droits `social.*` au propriétaire des portes marque), politique officielle sur les badges pour lui (le badge officiel apparaîtrait comme badge), retrait de l'EXECUTE de `0423` (synchro cassée).
- Rafraîchie par la porte, le trigger de déconnexion et des triggers d'instruction INSERT/DELETE sur `audience_demographics_snapshots` (synchro `0417`, purges `0415`, effacement, cascade). `creator_layer_a()` et la recherche inchangées.

## 4. Couche I (RG-CONF13)
- **Porte nouvelle** `matching.read_revealed_audience(introduction_id)` (étendre `0427` contredirait `l4d/modele.md` §3) :
  - DEFINER `influx_intro_owner`, garde de révélation de `0427`, lecture par `shareable_line_audience` (propriétaire `influx_audience_definer` : T9.6-O vert) ;
  - rend réseau, handle, dimension, code, `share_bp` exact, source et date des seules dimensions partagées.
- Refus 42501 `introduction_forbidden` ; partie effacée : zéro rangée (EC-L4D-02-2) ; retrait visible à la lecture suivante.
- **Seul droit nouveau** d'`influx_advertiser` : EXECUTE sur cette porte, rien sur `social.*` ni `profiles.creator_%` (invariant 6) ; pas l'arrêt de 04.

## 5. `official_api_stale`
- Le CHECK de `creator_public_networks.figures_source` admet `official_api` et `official_api_stale` ; `creator_social_accounts.figures_source` inchangé.
- `refresh_creator_public_network`, recréée, lit le badge « Audience vérifiée » officiel par `verification.official_line_figures(uuid)` :
  - DEFINER `influx_audience_definer`, politique `badges_audience_definer_select_official` (`level='audience_verified' and evidence_source='official_api'`), EXECUTE `influx_identity_definer` seul ;
  - `_0225` inchangée : `influx_identity_definer` ne lit aucun badge officiel ;
  - badge `active` : `official_api` ; `to_refresh` : `official_api_stale` ;
  - au-delà de 30 jours, badge expiré (`0423`, `D123`), puis RG-CONF02.
- Date du relevé ; portée déclarée (RG39) ; calcul en base, jamais en TS ; trigger sur `verification.badges` (`evidence_source='official_api'`).
- Badge et provenance distincts (EC-SAD-01-3) : le badge officiel reste invisible à la marque et à Brevo (SAC §4, `D34`) ; la provenance passe en Couche A (RG-CONF02, `creator_public_networks` renvoyé à SAD par `sac/modele.md` §2). `SAC-T7-21` amendé en 03 (même identifiant, plancher inchangé) : badges de la carte `[[]]` ; `figuresSource` `official_api` et `figuresMeasuredAt` non nul ; carte sans la clé `figuresSource` : ni `official` ni `uc_sac21` ; ligne réseau `official_api`, puis `declared` après la déconnexion ; Brevo et `lead.updated` inchangés. Aucun push entre 03 et 06 (la Zod de l'API refuse `official_api` avant 06).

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
- **`0457`** : rôle `influx_audience_definer` et ses lectures ; `shareable_line_audience` et `official_line_figures` (ce rôle) ; deux `refresh_*` recréées, CHECK, triggers ; assertions : ce rôle n'exécute aucune fonction SECURITY DEFINER d'autrui, aucun rôle atteint n'exécute de fonction de `social_definer` ni de `verification_definer`.
- **`0458`** : `read_revealed_audience` (USAGE `social` à `influx_intro_owner`, aucun droit de table) ; `export_document` et `execute_request` recréées, delta social seul.
