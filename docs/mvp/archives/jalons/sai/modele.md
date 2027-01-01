# SAI — modèle social du backoffice (SAI-01, `architecte`)

Sources : `02` §4.5 social, `15` RG63-RG70 et RG165, D60, D84, D108, D125, SAFS-2, SA1-JOURNAL,
SAGS-5. Aucun statut nouveau, SAFS-2 intact, aucune alerte ne sanctionne (RG65).

## 1. Alertes

`0466` insère les définitions (`source_document` `02 §4.5`) sans recopier un seuil déjà en base.

| Code | Famille, sujet | Fait source | `threshold_value` | Destinataires |
|---|---|---|---|---|
| AL66 | état D60, réseau | tranche courante de `quota_usage_buckets` : `warning` à 80 % de `units_budget`, `saturated` en pause (`paused_until`) | `{"warningShareBp":8000}` | `on_call`, `admin` |
| AL67 | état D60, réseau | `sync_jobs` finis en 60 min, codes de quota exclus ; disjoncteur en base (EC-SAI-01-2) : 5 dernières tentatives `retryable` | `{"windowMinutes":60,"failedShareBp":1500,"minJobs":5,"breakerFailures":5}` | `on_call` |
| AL72 | état D60, connexion | `connected`/`partial_scopes`, `coalesce(last_synced_at, connected_at)` à plus de 25 j | `{"staleDays":25}` | `on_call` |
| AL68 | événement, `audit_event` | `social.declared_gap_detected` (`0423`) | `{"settingKey":"figures_gap_alert_percent"}` | `owner_agent` |
| AL69 | événement, `anomaly_signal` | signal `open`, `requires_review` (`0464`) | `{"weightsKey":"T6.reviewFlagMinPoints"}` | `owner_agent`, `admin` |
| AL70 | événement, `audit_event` | `social.external_unavailable` (`0417`) | `{"reasonCodes":["account_not_found","account_suspended"]}` | `owner_agent` |
| AL71 | événement, `audit_event` | `social.duplicate_claim_blocked` (`0416`), 1re par connexion | `{}` | `admin` |

- **État** : `worker-monitor.ts` chaque minute, conditions pures (`technical-alerts.ts`),
  mesures par `social.technical_alert_measures()` (fournisseurs actifs seuls),
  `0147` inchangée. `ops.alert_states` portée `worker` : monte et retombe seule, jamais classée.
  Récapitulatif de 7 h UTC (D108) : code, réseau, valeur, seuil, instant ; AL72 : id opaque.
- **Événement** : `backoffice.open_social_event_alerts()` à chaque tour ; une instance par fait
  (unique existant), rattrapage 7 j ; AL68, AL70 : une seule instance ouverte par
  connexion. Liste, sans e-mail (EC-SAI-01-4). Clôture RG69 (`close_event_alert`) ;
  AL69 : 55000 `alert_closed_by_decision`, close par §2.
- `alert_instances.subject_type` + `audit_event` (uuid), `anomaly_signal` (bigint).
  `event_alert_visible` : admin tout, agent AL68 à AL70 s'il est `owner_agent_id` du créateur.
  `list_event_alerts` (comme `0443`) gagne `creator_account_id`.

## 2. Classement `T6`

| Motif | Statut du signal | Effet SAFS-2 |
|---|---|---|
| `traitee` | `reviewed_actioned` | la déduction entre au recalcul |
| `faux_positif`, `sans_suite`, `doublon` | `reviewed_benign` | rien n'est retiré |
| `other` | refusé, 22023 `reason_invalid` | effet ambigu (EC-SAI-01-3) |

Motif fermé, sans commentaire, une fois (55000 `already_reviewed`). Même transaction :
`reviewed_by_account_id`, `reviewed_at`, instance AL69 du signal acquittée et close du même motif
(`alert.closed`, `closed_by` `anomaly_review`). Déclencheur de recalcul SAG intact.

## 3. Portes de `0466`

`SECURITY DEFINER`, `search_path = ''`, `aal2`, jamais son propre compte, registre dans la
transaction (échec : rien servi), `EXECUTE` aux seuls rôles cités. Propriétaire
`influx_social_definer`, l'ouvreur `influx_maintenance_definer` (`0441`) ; grants de colonnes
et politiques minimales pour l'ouvreur et la revue.

| Porte | Rôles | Registre |
|---|---|---|
| `social.read_account_social(uuid)` | agent, admin | `social.account_social_read`, `account` |
| `social.read_social_health()` | admin | aucun (agrégats, `0148`, EC-SAI-01-1) |
| `social.request_agent_sync(uuid)` | agent, admin | `social.agent_sync_requested`, `social_connection` |
| `social.review_anomaly_signal(bigint, text)` | agent responsable, admin | `social.anomaly_signal_reviewed`, `creator_social_account` |
| `social.read_accounts_scores(uuid[])` | agent, admin | `social.scores_read`, `account`, un par compte |
| `social.technical_alert_measures()`, `backoffice.open_social_event_alerts()` | `influx_worker` | aucun |

`read_account_social` : connexions (statut, type, dates, échecs, `last_error_code`), 5 derniers
jobs, dernier relevé officiel daté et sa `provenance`, scores courants, signaux ; ni jeton, ni
`external_account_id`, ni pseudonyme, ni URL. Export : classe de `history.account_read`.
Agent sur la santé : `record_refused_action`, code `social.read_health`.

**SA1-JOURNAL soldé par retrait** : `REVOKE SELECT` d'`influx_agent` et `influx_admin` sur les tables
`social.*` (`0413`, `0414`, `0456`, `0460`), politiques internes supprimées, `USAGE` gardé.
Couche A et grants des définisseurs intacts.

## 4. Resynchro

`on_demand_sync` priorité 20, même clé `on_demand:<id>` et même délai de 6 h que le créateur
(`0415`) : une file partagée. Refus 55000 de `0415` et `social_quota_reserved` (pause ou
réserve de 20 % de `record_quota_usage`) ; délai : `rate_limited`, `retry_after_seconds`. Registre
si mis en file ; aucun appel fournisseur en HTTP. Débit : 10/min par agent, en base (`SAIS-1`) :
`social.agent_sync_requested` de l'appelant sur fenêtre glissante, seuil et fenêtre dans
`backoffice.operational_settings` (`social_agent_sync_max_per_window`,
`social_agent_sync_window_seconds`), vérifié après le délai de 6 h ; au seuil, `rate_limited` et
`retry_after_seconds`, rien écrit.

## 5. Routes et contrats

- `GET /v1/bo/social/health` (admin) ; `GET /v1/bo/accounts/:id/social` (agent, admin).
- `POST /v1/bo/social/connections/:id/sync` (agent, admin) : 202 `{enqueued, jobId, nextAvailableAt}`.
- `POST /v1/bo/social/anomalies/:id/review` `{reasonCode}` (agent responsable, admin) : 200.

`packages/contracts/src/backoffice-social.ts` strict, scores par `score-views.ts`. Erreurs : 403,
404, 409 `already_reviewed` ou `sync_unavailable`, 422 `reason_invalid`, 429 et `Retry-After`.
`withBackofficeSession()`, réponse après `COMMIT`, `no-store`, resynchro 10/min par agent, en base
(`SAIS-1`), en plus des 10/min par adresse de `member-rate.ts`.

## 6. Recherche identifiée

Après `search.search_creators_identified` (`0328` inchangée), même transaction :
`read_accounts_scores` des seuls comptes servis (50 au plus, précédent RUD-04) ; scores, confiance,
période, provenance. Tri et facettes intacts (D11).
