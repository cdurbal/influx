# RUG-A — Arbitrage `architecte` : architecture
> 2026-12-07 · F0 « oui à tout » (Q4 a, Q8) · P `modele-po.md` · `CA` `W/campaign`, `U` `W/member/ui`, `M` `W/member`.

**Bornes.** Aucune route, aucun champ, aucune migration, aucune adresse ; `packages/domain` intact (exception F0 Q8 non
employée, §2) : aucune ligne `fondateur`.

## 1. `?step=` (E07-Q8, Q21, E18-Q8, RU-32)
- `1` à `5`, `verifier` · `review` : lus par `stepOfQuery(v, 5)`, écrits par `stepQueryOf` (`lib/member-paths.ts:248-271`) ;
  `memberStepPath`, `memberStepHref` (`:274-289`) prennent un `segment` facultatif, toujours `campaign.id` servi. Source :
  `useSearchParams` ; `page.tsx` FR et EN (`:29`) ne passent plus `initialStep` ; `stepOfParameter`
  (`campaign-view.ts:50-56`) part en 02.
- Geste : `pushState` ; résolution : `replaceState`. Segments, colonne, C20, « Modifier » de C42, « Voir ce qu'il
  reste » : liens simples (`useSamePageLinks`) ; Continuer, Précédent attendent `flush()` (D97 (7)). `use-campaign.ts`
  expose `flush()` (= `runSave`, `:282-300`), appelé sans attente à chaque changement d'écran, retour compris.
- Résolution pure `campaignScreenOf` (`CA/campaign-steps.ts`) :

| État | sans `?step` | `?step=n` | `verifier` |
|---|---|---|---|
| `draft` | 1re étape avec manque, sinon E07.6 | étape n | E07.6 |
| `rejected` | E18, motif, « Corriger » (02 à 06 : comme `draft`) | étape n | E07.6 |
| `pending_review` | E18 ; E07.7 une fois après l'envoi | E18 | E18 |
| `published`, `paused`, `closed` | E18 | E18 | E18 |

  Étape résolue écrite, `?step` effacé sur E18 ; valeur illisible = absente. E07.7 : drapeau en mémoire posé par l'envoi
  réussi, adresse nue ; rechargée ou quittée : E18 (E07-Q21). Mode correction venu de E07.6 (« Revenir à la
  vérification ») : en mémoire, jamais dans l'adresse (`BrandProfileScreen.tsx:318-327`).
- « Corriger » : E18 → `campaignResumeOf(missingRequired)` (1re étape avec manque, sinon `verifier`) ; E12 →
  `?step=verifier`, la liste ne servant que `missingCount` (`campaign.ts:505`), E07.6 nomme chaque manque en lien
  (EC-RUG-A-1, `R06b` §7).
- Focus : `h2` par C41 au changement d'étape, jamais au chargement ; champ de C20 ensuite
  (`BrandProfileScreen.tsx:379-384`) ; E07.7, E18 : `h1`.
- Aperçu `?from=` (`campaign-preview-view.ts:17-42`) : lu par `stepOfQuery`, écrit `verifier` par E07.6 ; `from=<n>`
  (`CampaignBudgetFields.tsx:159-164`) part en 04, `from=list` (`CampaignListScreen.tsx:192-195`) en 06.

## 2. Table étape par champ (`E07c` l. 79-81, RUG-T2)
- (a) Domaine (`required.ts:67-97`, produit → 4) : casse `campaign-required.test.ts:79-85` et `:310-320`, sauf à
  réordonner `CAMPAIGN_REQUIRED_FIELDS`, figé par la parité avec 0305 (`campaign-parity.test.ts:263-295`) sans
  migration : assertion retirée (invariant 15). (b) `apps/web`, comme RUF : aucun test touché. **Retenu : (b).**
- `CA/campaign-steps.ts` : `STEP_OF_KEY` (`campaign-view.ts:116-153`) déplacé, exhaustif sur `DraftKey` (clés du `PATCH`
  moins `totalBudgetMinor`, EC-L3B-10-1) ; `STEP_OF_REQUIRED` exhaustif sur `CampaignRequiredField`, lu par
  `missingOfStep` (`:590-595`) ; `campaign-domain.ts` ne réexporte plus `CAMPAIGN_REQUIRED_FIELD_STEP`.

| Étape | Champs (replis) | Manques |
|---|---|---|
| 1 | title, campaignType, publicSummary, brief, productDescription, productSector (keyMessages, restrictions ; C24 : internalReference) | title à productSector, keyMessages |
| 2 | deliverables, usageRights, usageRightsDuration, usageRightsTerritoryScope, usageRightsTerritories, exclusivity, contentReviewDelay | les mêmes, territoire en `usageRightsTerritory` |
| 3 | audienceCountries, audienceLanguages, audienceTopics (audienceBands, audienceAgeBands, audienceGender) | les trois premiers |
| 4 | productIsSent, creatorKeepsProduct, shippingCostsBorneBy, remunerationKind, creatorsWanted ; C24 : currency, productValueBand, budgetBand (RU-31) | les huit |
| 5 | applicationsCloseOn, contentDueOn, startsOn, endsOn (requestedItems, maxApplications) | applicationsCloseOn, startsOn, endsOn |

- Devise à l'étape 4 seule : cas particuliers de `isKeyOfStep` (`:697-706`) et `invalidFields` (`:667-685`) retirés en 02.
- Manques affichés par étape, puis dans l'ordre d'écran (`DRAFT_KEYS`) : `missingRequired` jamais recalculé, ordre servi
  intact.
- RUG-T2 (`tests/campaign-steps.test.ts`, 02) : clés de `createCampaignBodySchema.shape` (champs du `PATCH`) = clés de
  `STEP_OF_KEY` + `totalBudgetMinor` ; codes = `CAMPAIGN_REQUIRED_FIELD_CODES` ;
  `STEP_OF_REQUIRED[c] = STEP_OF_KEY[missingKeyOf(c)]` ; produit à 4. Rendu par étape : e2e de 02 à 04, entier en 04.
- Écart `R06b` §7 : le domaine garde les blocs de L3B (lus par ses tests), à aligner à la prochaine migration de 0305.

## 3. Colonne (F0 Q4 a, D97) et X1
- X1 : `M/wizard-steps.ts`, générique : `wizardStepStatesOf(steps, current, hasMissing, started?)`, `stepsToCompleteOf`,
  `minutesLeftOf(steps, minutes, current)`, `wizardColumnOf` (`columnStepsOf` identiques :
  `creator-profile-steps.ts:350-364`, `brand-profile-steps.ts:234-248`). Types de `lib/member-nav.ts:94-106` renommés
  `WizardStepState`, `WizardColumnSteps`. Les `*-profile-steps.ts` gardent leurs exports en enveloppes (tests
  inchangés) ; sans `started`, sortie constante. `campaign-steps.ts` : troisième appelant (02).
- Campagne (P E07-Q8) : `started` = un champ de l'étape renseigné au brouillon ; « faite » = aucun manque (chaque étape a
  un champ obligatoire sans condition) ; minutes 5, 3, 2, 2, 3 (E07a S16).
- Étapes et « Vérifier et envoyer » quand l'écran est une étape ou E07.6 d'une campagne `draft` ou `rejected` ; rien sur
  E07.7 ni E18. Campagnes n'a qu'une page (`member-nav.ts:83-92`) et `/campagnes/[id]` y vaut l'entrée
  (`member-paths.ts:187`) : `MemberNav` accroche `steps` à l'entrée sans sous-entrée de page `steps.page`
  (`MemberNavEntry.page`, `MemberShell.tsx:417-431`), entrée ancêtre, `aria-current` sur l'étape seule
  (`MemberNav.tsx:199-225`), même `StepList`. C41 : segments masqués dès 1 024 px. EC-RUG-A-2 : l'entrée se nomme
  « Campagnes » (`member.json:8`).

## 4. Transition (invariant 12)
- **02** : cadre C41, colonne, E07.1 ; étapes 2 à 5 = composants actuels dans le cadre, bloc produit
  (`CampaignOfferFields.tsx:164-232`) à l'étape 4 au-dessus de `CampaignBudgetFields`. `verifier` : page transitoire =
  `CampaignSubmitPanel` tel quel (manques en liens, RG85, envoi unique), atteinte par Continuer de l'étape 5. États figés :
  fiche transitoire (`PageHeader`, état, `CampaignLifecyclePanel`, `form.locked`, cinq étapes en lecture), `Submitted`
  une fois après l'envoi.
- **03, 04** : étapes refondues en place ; 04 retire le bloc produit transitoire. **05** : E07.6 à la même adresse,
  E07.7, « À corriger ». **06** : E12.1. **07** : E18 remplace la fiche transitoire, `rejected` nu → E18. **08** : E08.1,
  E08.2, `CampaignReadBody` refondu (E08.2 et l'aperçu actuel). **09** : aperçu C66, liens de E07.6 et E18.
- E18 ne rend pas `CampaignReadBody` (seule entrée : `creator-view`, RG102) : vue pure `brandRecordViewOf` de
  `GET /v1/me/campaigns/:id` dans la mise en page C40, C39 de E08.2 ; le reste se lit à l'aperçu (P E18-Q6). Le risque
  « trois écrans » tombe à deux.
- Carte de E07.6 (E07-Q19) : `campaign` et `brand` de `GET …/creator-view` (`campaign-creator-view.ts:123-127`), relus à
  chaque arrivée sur E07.6 après `flush()` (`use-campaign-preview.ts:42-64`), logo par `readBrandLogo` si `hasLogo`.
  `brand` nul : aucune reconstitution ; nom `preview.brandUnpublished` (`CampaignReadBody.tsx:93-95`), sans logo ni
  badge. Props de C48 par `feedCardOf` pur (`open-campaigns-view.ts`, choix de `open-campaigns.ts:56-78`), créé en 05
  (RG15 amendée), repris par le fil en 08 (d'ici là, carte du pilote) ; `href` : l'aperçu, `?from=verifier`.
- « Ce qui vous concerne » : absent de l'aperçu (aucun `comparedFacts` dans `creator-view`).

## 5. C53 membre (RU-18)
`U/Timeline.tsx` + `timeline-classes.ts`, planche `state-board` (07) ; copie de
`apps/backoffice/src/components/ui/Timeline.tsx:13-31`, sans import croisé. Props de `R02c` l. 83 moins `reads`
(backoffice seul) et `actor` (RU-37), variante « brand ». Lignes par `campaignHistoryOf` pur (`createdAt`, `reviews`,
`pausedAt` + `pauseOrigin`, `campaignClosedAt`, `campaign.ts:461-477`) ; aucune reprise (non servie).

## 6. Retraits, règles, attributs
| Commit | Supprimés · `TRANSITIONAL_COPIES` (`catalogue-data.ts:100-162`) · `data-*` |
|---|---|
| 02 | `Steps`, copie `SaveStatus`, `SubmitBarButton`, `StepErrors` (→ C19), classes de grille et de colonne, `ACTION_BAR_CLASSES`, `SAVE_STATUS_CLASSES` (`brand-profile-classes.ts:38`, `:44`), `stepOfParameter` · `CampaignFormScreen` sort de « SaveStatus », « `<details>` », « ErrorNotice » · `data-step` sur la `section` de C41, `data-action-bar` sur son pied, `data-internal-box` sur chaque C24 |
| 03 | `DeliverablesField`, `formatsOfNetwork`, `newDeliverable` sans appelant |
| 04 | bloc produit transitoire, bloc « Ce que voit un créateur », RG80, `CountField` sans appelant ; `DateField` quitte `UNCALLED_MODULES` · `data-creator-box` |
| 05 | `CampaignSubmitPanel` (`useSubmission` repris), `Submitted`, page transitoire ; `FeedCard` quitte `UNCALLED_MODULES` · « ErrorNotice » sans lui · `data-submit-panel` → `data-review` |
| 06 | cartes de liste |
| 07 | fiche transitoire, panneau « Vie de la campagne » (→ C39, replis) |
| 08 | `CampaignFeedCard` · `data-feed-card`, `data-closed` par C48 ; `data-feed-brand` sur son nom, `data-feed-notice` sur la ligne de la mention |
| 09 | modules de l'aperçu sans appelant · `data-preview-banner` sur C66 |

« Région vivante » : entrée retirée avec la dernière occurrence (au plus tard : formulaire 05, liste 06, fil et fiche
08, aperçu 09). Les autres attributs des §7 restent.

## 7. RUBS-5
Liens bâtis sur `campaign.id` servi, l'étape et la langue ; logos `data:image/webp` (`brand-profile.ts:508`) ; aucun
texte saisi en lien ; site jamais servi au créateur (`campaign-creator-view.ts:5-15`) ; liens de l'aperçu inertes (B).
