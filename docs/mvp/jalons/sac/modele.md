# SAC — modèle de la provenance officielle (ligne 05)

Fait foi pour 06 et 07. **Officiel** : `evidence_source in ('oauth_official','official_api')` ; **manuel** : sources de 0221 l. 905.

## 1. Badges (D115, D123, D84)

- **Origine** : `request_id` et `granted_by_account_id` nullables, tenus par `badges_official_origin` : `(request_id is null) = officiel` et `(granted_by_account_id is not null or officiel)` (0232 l. 1847 reste valide). Demande système écartée (aucun compte système).
- **Sources** : compte `public_profile|oauth_official`, audience `native_dashboard|official_api`. Officiel : `observed_platform_account_ref = connections.external_account_id` requis ; poignée de `external_handle` ou NULL.
- **Compte officiel** : au statut `connected|partial_scopes` et à chaque synchro, sans échéance. Rien si un officiel détient la ligne, si le dernier est `revoked` (0231 ; 0232 seul le lève), ou si un autre compte détient la même référence ou poignée (0241 l. 144 : sa demande escaladée, cause `oauth_conflict`).
- **Audience officielle** : à chaque synchro, si un compte officiel actif détient la ligne, abonnés et publications non NULL (RG-SA30 ; commentaires NULL admis) et aucune entrée de file 6 ouverte (0233). Insérée, sinon renouvelée en place (observés, période J−30..J, `declared_*_at_decision`, échéance, `active`). `observed_engagement_bp` NULL.
- **Échéance** : `expires_at` = `retention_expires_at` de l'instantané (D123).
- **`to_refresh`** : `reauth_required|external_unavailable` → audience officielle `to_refresh` (DG-2) ; compte gardé (AL70 puis 0231).
- **Retrait** : `disconnected`, `revoked` (dont `invalid_grant` définitif, 02 §4.4.1), `suspended_by_admin` → officiels `expired`, constats effacés aussitôt (D123). 30 j sans synchro : branche e de `ops.run_badge_lifecycle`, audience officielle échue → `expired` et effacée, sans grâce. Journal `verification.badge_to_refresh|badge_expired`, `cause` `official_reauth|official_disconnected|official_stale`.
- **Coexistence** : `badges_holding_unique` reçoit la clé `(evidence_source in ('oauth_official','official_api'))` : un manuel et un officiel par créneau (D115). La porte officielle ne touche aucun manuel ; une décision manuelle remplace les détenus (0241 l. 191, 0225 l. 364, 0232), la synchro recrée l'officiel. Affichage inchangé (§4) : pas d'arrêt.

## 2. Projection D61

- **Portes** : `social.apply_official_projection(p_connection_id uuid, p_account_snapshot_id bigint) returns void` (`influx_social_definer`, EXECUTE `influx_worker`, garde 0417 l. 417), après `persist_sync_snapshots`, même transaction ; elle lit l'instantané et appelle `verification.apply_official_account(p_social_account_id uuid, p_status text, p_platform_ref text, p_handle text)` puis `verification.apply_official_audience(p_connection_id uuid, p_collected_at timestamptz, p_followers bigint, p_posts integer, p_avg_comments bigint, p_expires_at timestamptz)` (`influx_verification_definer`, EXECUTE `influx_social_definer`). Aucune ne lève sur condition métier.
- **Tables** : lues connexion, instantané, ligne, seuil ; écrites `verification.badges`, `verification_requests.escalated_at`, journal. Inchangées : `creator_social_accounts` (`declared`, 0225 l. 59-66), `creator_public_networks` et Couche A (SAD, 0423-0425), `creator_network_metrics_history` (historique officiel = `account_snapshots`, RG-SA33).
- **Garde créateur** : structurelle ; officiel sur badges (lecture seule, 0221) et instantanés ; ses droits (0217 l. 513-517) n'atteignent que la ligne déclarée.
- **`engagement_band`** : non débloqué (0225 §2 ; aucune formule officielle, RG48 ; 05 : SAF).

## 3. AL68 (02 §4.5, 08 RG41-RG42)

- Dans `apply_official_audience`, par métrique, déclaré `d` (`followers_count`, `avg_comments_per_post`) et officiel `o` (`followers_count`, `avg_comments_last_12`) non NULL : écart si `abs(d − o) * 100 > p * greatest(o, 1)`, `p = figures_gap_alert_percent` (0224 l. 1046 ; 30) ; formule T4 de 05.
- Journalisé à l'entrée seulement (écart absent sur le badge avant mise à jour).
- `social.declared_gap_detected` (`social`, `social_connection`, `sensitive`, `excluded_security`), sujet la connexion ; charge `{network_code, metrics, threshold_percent}`, ni valeur, ni écart (RG41), ni poignée ; jamais refus ni public (RG42).

## 4. Révocation

Officiels clos et effacés (§1), manuels intacts (D115) ; instantanés purgés ≤ 24 h (D123) ; aucun e-mail ni `lead.updated` officiel (06 §5.3, 15 RG70). Agent : 0231 inchangé (D84). Couche A : aucun champ ni droit `influx_advertiser` (D114) ; marque et Brevo ne voient que le manuel : `badges_creator_search_definer_select` (0319 l. 390), `badges_identity_definer_select_audience_0225` (0225 l. 100), `badges_leads_definer_select` (0227) filtrées sur `public_profile|native_dashboard` (la troisième, Brevo, garde aussi `domain_and_registry`, badge de marque : EC-SAC-06-7). Le compte officiel permet la publication (RG16, 0344).

## 5. Objets de 0421 (ex-0418)

1. `verification.badges` : deux DROP NOT NULL ; `badges_official_origin`, `badges_official_ref` (nouvelles) ; `badges_evidence_source`, `badges_audience_figures` (officiel : abonnés, publications, période), `badges_observed_handle`, `badges_holding_unique` (remplacés).
2. `influx_verification_definer` : UPDATE (observés, période, `declared_*_at_decision`, `observed_handle_at_decision`, `expires_at`, `findings_erased_at`).
3. Politiques : `badges_verification_definer_insert_official`, `badges_verification_definer_official` (UPDATE `active|to_refresh|expired`) ; trois remplacées (§4).
4. Les trois portes (§2) ; `social.on_connection_status_change()` et trigger AFTER INSERT OR UPDATE OF status ON `social.connections` ; `ops.run_badge_lifecycle` remplacée (branche e ; officiels hors b-d, sans e-mail).
5. `audit.event_types` : `verification.official_granted` (`verification_badge`, `info`, `exported`), `social.declared_gap_detected`.
6. Reprise (connexions vivantes) ; ROLLBACK. Aucun `figures_source` élargi.
