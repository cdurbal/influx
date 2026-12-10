# Jalon RUG — tables de clôture (C, 2026-12-10)
Preuves lues dans le dépôt ; e2e sous `apps/web/e2e/`, unitaires sous `apps/web/tests/`.

## 1. Écran → commit → spec
| Écran | Commit | Spec e2e | Unitaire |
|---|---|---|---|
| E07.1 à E07.5, cadre C41 | `b5086126`, `afd2fdd2`, `bbcb2a22` | `brand-campaign.spec.ts` (RUG-T2, RUG-fix-3, -4, -11) | `campaign-steps`, `campaign-view`, `campaign-deliverables`, `wizard-steps` |
| E07.6, E07.7 | `0123dbc5` | `brand-campaign.spec.ts`, `campaign-review.spec.ts` | `campaign-review-view`, `campaign-preview-view` |
| E12.1 | `c3a7cdcb` | `brand-campaign-states.spec.ts` | `campaign-list-view` ; base : `campaigns-route.test.ts` (CA2-bis) |
| E18.1 | `e0e59a10` | `brand-campaign-states.spec.ts`, `state-board.spec.ts` | `campaign-record-view` |
| E08.1, E08.2 | `d271056c` | `creator-campaigns.spec.ts` | `open-campaigns-view`, `campaign-read-view` |
| Aperçu créateur | `ca5f1e15` | `brand-campaign.spec.ts` | `campaign-preview-view` |
| Retrait (D99) | `b03a522c`, `9def80d0` | `brand-campaign-states.spec.ts` | base : `campaigns-withdrawal` |
| Photos (D99) | `36ff72e2`, `dc69c9be`, `f3fd1b34`, `c4be8eaa`, `ab80945e`, `9519d72b`, `1523aae0`, `05efd365` | `brand-campaign.spec.ts` (RUG-fix-11), `creator-campaigns.spec.ts` (RUG-fix-12), `backoffice.spec.ts` | base : `campaigns-photos.test.ts` |
Visuel : couples N1 à N3 dans `e2e/visual/app.spec.ts` (RUG-T4). Composants retirés avec leur dernier appelant : copie `SaveStatus` de E07, `ErrorNotice` de E07.6 (02, 05) ; règles `TRANSITIONAL_COPIES` réduites (`catalogue-data.ts`).

## 2. CA → test
Identifiants cités dans les tests : 69 sur 95 (E07 : 34 sur 48, E12 : 10 sur 12, E18 : 8 sur 16, E08 : 17 sur 19).
Sans nom d'identifiant dans un test (liés aux cas T du même écran, **preuve CA par CA non établie**) :
- E07.1-CA01, 02, 07, 09 à 13, 16 ; E07.2-CA04 ; E07.6-CA01, 04, 10, 12
- E12.1-CA02, 08 ; E08.1-CA04 ; E08.2-CA03
- E18.1-CA02, 04, 07, 08, 09, 12, 13, 16
Les autres CA : `grep "<E..-CAnn>" apps/web/e2e apps/web/tests apps/api/db-tests`. Reporté (RUGT-C-1, `21` §8).

## 3. Champ → étape → test
Table `STEP_OF_KEY` (`components/campaign/campaign-steps.ts`), prouvée par RUG-T2 (e2e, un contrôle par champ du `PATCH`) et `campaign-steps.test.ts`.
| Étape | Champs |
|---|---|
| 1 | title, campaignType, publicSummary, brief, productDescription, productSector, keyMessages, restrictions, internalReference (photos : fix-11) |
| 2 | deliverables, usageRights, usageRightsDuration, usageRightsTerritoryScope, usageRightsTerritories, exclusivity, contentReviewDelay |
| 3 | audienceCountries, audienceLanguages, audienceTopics, audienceBands, audienceAgeBands, audienceGender |
| 4 | productIsSent, creatorKeepsProduct, shippingCostsBorneBy, remunerationKind, creatorsWanted, currency, productValueBand, budgetBand |
| 5 | applicationsCloseOn, contentDueOn, startsOn, endsOn, requestedItems, maxApplications |

## 4. Micro-écarts `EC-RUG-*`
- EC-RUG-A-1 (« Corriger » mène à « Vérifier »), A-2 (entrée « Campagnes »), B-1 (bascule « Aperçu » retirée) : `06b` §7-§8.
- EC-RUG-01-1 (textes) ; EC-RUG-02-1 à 4 et EC-RUG-03-1 : corps de `b5086126` et `afd2fdd2` ; EC-RUG-fix-1-1 à 3 : corps de `9efb54c7`.
- EC-RUG-fix-6-1 : grille de « Mes campagnes » sans colonne d'action, « Supprimer » sous le titre.
- EC-RUG-fix-16-1 : la graine de test (`campaign-calendar.ts`) n'est pas déplacée ; l'attente suit le jour civil du navigateur.
- fix-7 : huit choix numérotés « EC 1 à 8 » dans la note de `run.md`, sans identifiant `EC-RUG-fix-7-n` en clair (corps de `36ff72e2`).
