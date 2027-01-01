# Jalon SAI — Backoffice social : fiche créateur, anomalies `T6`, quotas et alertes `AL66`–`AL72` (`SA-4`)
> Source : `docs/mvp/jalons/lot6.1-social-apis-plan.md` (ligne SAI) · `docs/social-apis/08-lots-jalons-commits.md` l. 153–170 · 2027-01-01 · Branche : `main`, base locale (`EC-SAI-0`, comme SAH) · Statut : à valider · Annexe : `sai/annexe.md`

## Objectif et périmètre
Outiller commerciaux et administrateurs sur les données sociales servies par SAA à SAH (`apps/backoffice`, charte KEO Emerald) :
- modèle tranché (`sai/modele.md`, `architecte`) : famille de chaque alerte `AL66`–`AL72` (technique `D60`, d'état, d'événement), portes, journal, resynchro, classement `T6` ;
- écrans et textes (`sai/ecrans.md`, `expert-ux`) : bloc social de la fiche créateur, panneau « Connecteurs sociaux et quotas », libellés d'alerte, scores de la recherche identifiée ;
- migration `0466` (I-4) : définitions `AL66`–`AL72`, lecture nominative journalisée, resynchro demandée par un agent, classement d'anomalie `aal2` ;
- évaluation des alertes par le worker (cadence `D108`) et routes `/v1/bo/social/*` ;
- fiche créateur, `/sante-technique` (`admin` seul), accueil, recherche identifiée ; preuves en base.

**Ne change pas :** `packages/domain/src/scoring/` et `weights.ts` (aucun calcul côté backoffice) ; Couche A et écrans `apps/web` (SAH) ; connecteurs et worker de synchro hors évaluation des alertes ; aucun parcours Playwright (E2E backoffice : `SAJ-05`, +0 s) ; migrations `0413`–`0465` immuables ; aucune variable d'environnement ni dépendance ; `D48`, `D78`, `D11`.

## Invariants
1. **Lecture privilégiée journalisée (`CLAUDE.md` §5 r. 5, `SA1-JOURNAL`, `SAGS-5`)** : toute lecture backoffice de `social.connections`, relevés, `score_snapshots` ou `anomaly_signals` passe par une porte qui écrit une ligne du registre dans la même transaction ; journal en échec = rien servi.
2. **`aal2` et rôles** : routes `/v1/bo/social/*` réservées à `agent` et `admin` en `aal2` ; le panneau santé et quotas à `admin` seul (refus d'un `agent` journalisé, comme `ops.read_health`).
3. **Aucune sanction automatique (`15` RG65, `D125`)** : aucune alerte ne suspend, ne retire un badge ni ne change une note ; seul le classement humain `T6` fait entrer la déduction (`SAFS-2`, `reviewed_actioned`).
4. **Classement typé et unique** : un signal se classe une fois, motif fermé, auteur et date journalisés ; aucune double validation (`D84`).
5. **Resynchro demandée** : journalisée avec son auteur, bornée (débit par agent, file existante, quota `AL66` respecté), jamais un appel fournisseur dans la requête HTTP.
6. **Alertes (`15` RG63–RG70, `D108`)** : code, seuil en table, destinataire nommé, action ; aucune PII, ni handle, ni URL, ni jeton dans une alerte, un e-mail ou un journal ; rien vers Brevo ni Apollo.
7. **Chiffres exacts en vue identifiée seulement** : la fiche et la recherche identifiée montrent valeurs et provenance (`official_api`, constaté, déclaré) ; aucune tranche recopiée, aucun score recalculé.
8. **Jetons jamais servis** : aucune colonne chiffrée ni identifiant OAuth dans une réponse backoffice (T11, T13).
9. **Front sans logique métier** : règles d'affichage dans des modules `*-view.ts` purs et testés ; schémas `@influx/contracts` ; tokens seuls, WCAG AA, état écrit, jamais la couleur seule.

## Lectures
Le détail par ligne est dans le champ **Tranches** de chaque prompt (`J brief sai <n>`).
- **01 (modèle)** : `02` (social-apis) l. 307–322 ; `15` RG63–RG70, RG165 ; `D125+`, `D108`, `D84` ; `0460` l. 197–245, 380–400 ; `0147` l. 120–150 ; `0439` l. 181–306 ; `0415` l. 986–1130 ; `sag/annexe.md` l. 33–37.
- **02 (écrans)** : `sai/modele.md` ; `17b` §3.6, §3.15 ; `AccountCreatorBlocks.tsx`, `HealthScreen.tsx`, `HomeAlerts.tsx`, `alert-words.ts`, `IdentifiedResults.tsx`.
- **03 (base)** : `sai/modele.md` ; `0439`, `0147`, `0415`, `0460` ; `expected-rights.ts`, `elevated-operations.ts`.
- **04 et 05 (API)** : `worker-monitor.ts`, `technical-alerts.ts`, `safety/repository.ts`, `event-alerts-routes.ts`, `ops-health.ts`, `verification-badges-routes.ts`.
- **06 à 08 (écrans)** : `sai/ecrans.md` ; composants et `*-view.ts` cités.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | — *(arbitrage `architecte`)* | `sai/modele.md` : famille et évaluation de chaque alerte, portes, journal, resynchro, motifs de classement, contrats. |
| 02 | — *(arbitrage `expert-ux`)* | `sai/ecrans.md` : emplacements, états et textes des quatre écrans (FR, clés EN si le backoffice en porte). |
| 03 | `feat(db): register AL66-AL72 alert definitions and backoffice social doors` | `0466` (I-4) : définitions, lecture journalisée, resynchro agent, `social.review_anomaly_signal()` en `aal2`, `expected-rights.ts`. |
| 04 | `feat(api): evaluate AL66-AL72 in the worker monitor` | Conditions des alertes techniques et ouverture des alertes d'événement selon `sai/modele.md`, cadence `D108`. |
| 05 | `feat(api): expose /v1/bo/social routes` | Santé sociale (`admin`), social d'un compte, resynchro, classement d'anomalie ; schémas de `@influx/contracts`. |
| 06 | `feat(backoffice): display OAuth state, sync history, scores and anomalies on creator sheet` | Bloc social de la fiche : état OAuth, synchros, écarts, scores exacts, « Resynchroniser », « Classer l'anomalie ». |
| 07 | `feat(backoffice): add social connectors health and API quotas panel in HealthScreen` | Panneau quotas et erreurs par fournisseur sur `/sante-technique` ; libellés `AL66`–`AL72` de l'accueil. |
| 08 | `feat(backoffice): display Trust and Performance scores in identified creator search` | Scores exacts et provenance par résultat, lus par la porte journalisée de la recherche. |
| 09 | `test(api): add backoffice social routes, aal2 enforcement and AL66-AL72 tests` | `backoffice-social.test.ts` : `aal2`, journal, `agent`/`admin`, levée et clôture de chaque alerte, éclats `shards.ts`. |
