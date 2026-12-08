# Jalon RUG — Campagnes : assistant, liste, fiches, fil
> Source : `lot3bis-plan.md` l. 32, `22-refonte-ux-ui/08-plan-de-developpement.md` l. 125-137 · 2026-12-07 · Statut : à valider · Annexe : `rug/annexe.md`

## Objectif et périmètre
Refondre, écran entier par écran entier et comparés à leur maquette (`proto-campagne`, `proto-mes-campagnes`,
`proto-campagne-marque`, `proto-campagnes-createur`), les **11 écrans** des campagnes et l'aperçu sans maquette : marque
E07.1 à E07.5 (assistant, `/campagnes/[id]?step=`), E07.6 vérifier et envoyer, E07.7 envoyée, E12.1 « Mes campagnes »
(D86), E18.1 fiche de campagne ; créateur E08.1 fil, E08.2 fiche ; aperçu « Ce que voit un créateur » (E18 §10).
Composant livré : C53 côté membres (RU-18) ; réutilisés : C06, C20, C23, C24, C36, C39 à C42, C46 à C48, C66.
**Ne change pas :** API, base, contrats, domaine (lectures servies par RUD-05 et RUD-07) ; enregistrement automatique
(600 ms, 5 s) ; création, envoi, pause, reprise, clôture ; lecture journalisée de la fiche (RG22) ; règles hors
amendements de 00 ; textes réglementaires (RU-30) ; backoffice ; vitrine.
**Hors périmètre :** candidature et `fiche-lot4` (Lot 4) ; filtres du fil (RU-35, D87) ; modifier ou dupliquer une
campagne publiée ; page de marque (RUI ; lien seul, posé en 08) ; accueils (RUE).

## Invariants
1. Aucun code avant la réponse F0, mot pour mot dans la note de `run.md`.
2. Diff vide : `apps/api` (sauf `db-tests` accordés par F0 : CA2-bis, preuves de S), `supabase`, `packages/contracts`,
   `packages/domain` (sauf table étape par champ si F0 Q8 et A), `apps/backoffice/src` ; `packages/ui` : aucun token
   sans B ; aucune adresse neuve (`WEB_PAGE_MODELS` intact). **Levé pour `fix-5` à `fix-12`** (D99, fondateur
   2026-12-08 : retrait, photos ; annexe § Recette du fondateur).
3. Vitrine : `vitrine-*.json` intacts, `vitrine-unchanged` vert.
4. **Aucun champ perdu** : chaque champ du `PATCH` de campagne et chaque « À préserver » de E07a, E07b, E07c, E12,
   E18, E08 a sa place et un test vert (RU-26) ; RUG-T2.
5. **Serveur inchangé** : mêmes appels et charges (`PATCH` au fil de la saisie, `POST` de création, `…/submit`,
   `…/pause|resume|close`, `GET /v1/open-campaigns…`) ; format décoché jamais envoyé (RU-32) ; manques =
   `missingRequired`, jamais recalculés ; envoi refusé si une saisie attend ou est refusée, un seul à la fois ; RUG-T3.
   Seuls appels neufs admis : ceux de D99 (retrait, photos ; fix-5 à fix-12).
6. **Brouillon avant publication (D86)** : création quel que soit l'état du profil ; envoi refusé par le serveur tant
   que le profil n'est pas publié (CA2) ; CA2-bis prouvé par un test base (RUG-T6).
7. **Aucun montant côté créateur** (D48, D78) : ni budget, tranche, valeur de produit, taux, net ni « € » sur E08 et
   l'aperçu ; T16 vert ; côté marque, valeur du produit, devise, tranche et référence interne dans C24, nature et nombre
   de créateurs hors de l'encadré (RU-31).
8. Textes réglementaires mot pour mot et visibles (RU-30) : clés gelées de S (déclaration RG85 jamais pré-cochée,
   notices RG32 et RG40, D48, étiquettes de couche), FR et EN inchangés (RUG-T1).
9. Commercial sans nom avant la relation (RU-37) ; aucun contact de la marque montré au créateur (RG81) ; site jamais
   montré à un créateur (RU-23) ; nom de fichier d'un logo jamais montré ; aucun délai chiffré (RU-29, D94).
10. Fiche créateur : inconnue, en pause, close, marque suspendue = même réponse (RG24, T14), sauf amendement de F0 ;
    `CampaignReadBody` partagé : l'aperçu montre exactement ce que lit le créateur (RG102).
11. Étape dans l'adresse, reprise à la première étape incomplète, navigation libre (RU-32, D89), focus jamais au premier
    chargement ; colonne selon F0 Q4 (D97).
12. À chaque commit, la page servie est entière et l'envoi possible (transition de A) ; spec e2e adaptée dans le commit
    de la structure qu'elle lit ; FR et EN dans le même commit.
13. Composant nouveau : `member/ui/Nom.tsx` + `nom-classes.ts`, propriétés de `R02c`, section de planche ; un ancien
    composant part avec son dernier appelant, sa règle `TRANSITIONAL_COPIES` (`tests/catalogue-data.ts:100`) réduite
    d'autant ; aucune logique métier dans un composant.
14. Tokens seuls, icônes par `icons.ts`, aucune dépendance ; ni `transition: all`, ni hauteur animée (AN-4).
15. Aucune assertion retirée ni assouplie, aucun plancher baissé ; assertion remplacée listée dans le corps du commit ;
    attributs `data-*` conservés ou renommés selon A.
16. axe 0 à 375 et 1 440, FR et EN ; cible 44 px ; focus visible ; mouvement réduit (AN-1) ; aucun état dit par la
    seule couleur.
17. N1 à N3 des 21 états (9 `proto-campagne`, 4 `proto-mes-campagnes`, 5 `proto-campagne-marque`, `fil`, `vide`,
    `fiche` ; `fiche-close` selon F0) en local (`E2E_VISUAL=app`) ; tolérances et masques intacts ; aucune image.
18. e2e : +20 s au plus pour le jalon, par spec contre le run 47750672053 (95 · 111 · 114 = 320 s), corrigé du bruit
    par les specs non touchées (méthode de la clôture de RUF).

## Lectures
`R..` = `docs/mvp/22-refonte-ux-ui/` ; `E07a`, `E07b`, `E07c`, `E08`, `E12`, `E18` = `R../ecrans/E…` (193, 149, 90,
163, 128, 172 l.) ; `W` = `apps/web/src/components` ; `CA` = `W/campaign` (37 fichiers) ; `U` = `W/member/ui` ;
maquettes `docs/audit-ux-ui/prototypes/`.
Communes : fiche ; modèles P, A, B, S dès leur ligne faite ; `rug/textes.md` dès 01 ; `R05` §3, §5 à §8 (l. 26-96) ;
`18` §12.8 (l. 1918-2045). Chaque commit de code : `pnpm check:fast`, la spec de l'écran, `charter-headings`,
`charter-rendering`, `keo-tokens`, `E2E_VISUAL=app` de ses couples.
| # | Tranches (le prompt complète) |
|---|---|
| P | §9 des six fiches ; `R06a` l. 70, 73, 76 ; `09` §A, §H, §J (l. 150-246, 641-686, 792-833) ; `17` §4.3, §4.9, §5.5 |
| A | §1, §8 des six fiches ; `R08` l. 7-35 ; `ruf/modele-archi.md` §1 ; `packages/domain/src/campaign/required.ts` l. 19-95 ; `lib/member-nav.ts` l. 98-136 |
| B | §2, §3, §5 des six fiches ; `R02a` l. 163-180 ; `R02b` l. 32-57, 65-91, 114 ; `ruf/modele-ux.md` ; `rub/modele-ux.md` §2, §3 |
| S | modèles P, A, B ; `09` §I (l. 687-791) ; `11` §D (l. 365-411) ; `18` T1, T14, T16, TM11 ; `ruf/modele-secu.md` ; `tests/frozen-keys.test.ts` |
| 02 | `E07a` ; `CA/CampaignFormScreen.tsx`, `CampaignOfferFields.tsx`, `use-campaign.ts`, `campaign-view.ts` ; `U/Wizard.tsx` |
| 03 | `E07a` (E07.2, E07.3) ; `CampaignWorkFields.tsx`, `DeliverablesField.tsx`, `CampaignAudienceFields.tsx` ; `U/DeliverablesPicker.tsx` |
| 04 | `E07c` ; `CampaignBudgetFields.tsx`, `CampaignCalendarFields.tsx`, `campaign-domain.ts` ; `U/DateField.tsx`, `InternalZone.tsx` |
| 05 | `E07b` ; `CampaignSubmitPanel.tsx`, `CampaignFeedCard.tsx` ; `U/Recap.tsx`, `ErrorSummary.tsx` |
| 06 | `E12` ; `CampaignListScreen.tsx`, `CampaignStatusText.tsx` ; `U/RowList.tsx` ; `apps/api/db-tests/campaigns-route.test.ts` |
| 07 | `E18` §1 à §9 ; `CampaignLifecyclePanel.tsx`, `CampaignReadBody.tsx` ; `U/StickyAside.tsx`, `ReadingLayout.tsx` |
| 08 | `E08` ; `CampaignFeedScreen.tsx`, `CampaignFeedCard.tsx`, `CampaignRecordScreen.tsx`, `open-campaigns-view.ts` ; `U/FeedCard.tsx` |
| 09 | `E18` §10 (l. 163-172) ; `CampaignPreviewScreen.tsx`, `campaign-preview-view.ts` ; `U/PreviewFrame.tsx` |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| F0 | fondateur | Démarrage, RU-14, recette, colonne (D97), règles amendées, fil, Lot 4, serveur, dette, budget. |
| P | `docs(mvp): RUG arbitration, rules` | `rug/modele-po.md` : questions `product-owner` de E07, E12, E18, E08. |
| A | `docs(mvp): RUG arbitration, architecture` | `rug/modele-archi.md` : `?step=`, table étape par champ, transition, colonne, carte, retraits. |
| B | `docs(mvp): RUG arbitration, UX` | `rug/modele-ux.md` : états sans maquette, C53 membre, cibles, formes de F0. |
| S | `docs(mvp): RUG arbitration, security` | `rug/modele-secu.md` : clés gelées, D78, RUBS-4, RG24, I-4. |
| 00 | `docs(mvp): specifications amended for RUG (D98)` | `17`, `09`, `11`, `18`, `R06a`, `R06b` ; D98. |
| 01 | `docs(mvp): RUG texts in French and English` | `rug/textes.md` : clés FR et EN des écrans du jalon (RU-14). |
| X1 | `refactor(web): the wizard step states shared by the member wizards` | RUFT-12, comportement constant. |
| 02 | `feat(web): the campaign wizard and its first step` | Cadre C41, `?step=`, reprise, E07.1 ; copie `SaveStatus` retirée. |
| 03 | `feat(web): the work and audience steps of the campaign` | E07.2 (C46 par réseau), E07.3 (C23). |
| 04 | `feat(web): the budget and calendar steps of the campaign` | E07.4 (C24, D78, RU-31), E07.5 (C47). |
| 05 | `feat(web): review, submit and sent of the campaign` | E07.6 (C42, C20, C48, RG85, D86), E07.7. |
| 06 | `feat(web): my campaigns of the Lot 3bis, a draft before the profile` | E12.1 (C06) ; D86 ; test base CA2-bis. |
| 07 | `feat(web): the campaign record of the brand` | E18.1 (C40, C39, C53) ; cycle inchangé ; sans nom. |
| 08 | `feat(web): the campaign feed and record of the creator` | E08.1 (C48), E08.2 (C40, C36) ; aucun montant. |
| 09 | `feat(web): the campaign preview on the creator record` | Aperçu (C66) sur la composition de E08.2. |

Ordre de fin : 09, U (`expert-ux`), F1 (recette `staging`), R (revue groupée, I-4 selon S), C (clôture). Commit « dette »
X1 : RUFT-12 (`21` §8) avant le troisième assistant ; autres reliquats rattachés à leur écran (annexe § Écarts).
