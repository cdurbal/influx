# Jalon RUH — Recherche, profil anonyme, sélections, aperçu créateur
> Source : `lot3bis-plan.md` l. 33, `22-refonte-ux-ui/08-plan-de-developpement.md` l. 139-151 · 2026-12-09 · Statut : à valider · Annexe : `ruh/annexe.md`

## Objectif et périmètre
Refondre, écran entier par écran entier et comparés à leur maquette (`proto-recherche`, `proto-profil-anonyme`,
`proto-selections`, `proto-apercu`), les **6 écrans** : marque E02.1 recherche, E02b.1 profil anonyme, E09.1 « Mes
sélections », E09.2 « Ma sélection » (cartes, tableau, notes), E09.3 demande à l'équipe dans la sélection ; créateur
E15.1 « Ce que voit une marque », corps de l'aperçu de « Mon profil » (D97 (4)) ; plus la page sans maquette
`/createurs/demande-de-selection` (E09 §10). Composants livrés : C54, C55 ; réutilisés : C05, C06, C08, C09, C17, C18,
C22, C26, C28, C30 à C40, C45, C66.
**Extension, demande groupée (fondateur, 2026-12-10, F0 Q12) :** le créateur n'attend plus ses badges de réseau pour
demander la validation de son compte ; à la fin de l'assistant, **un seul clic** envoie le profil (file 2) et, pour
chaque réseau, la demande de propriété et, si une capture est déposée, celle d'audience. Le code de propriété s'affiche
dans l'étape « Réseaux », où le créateur le colle et dépose ses captures (lignes 11 et 12).
**Extension, réseaux en pages (D100, fondateur, 2026-12-10, « je voudrais ajouter cette fonctionnalité au jalon ruh ») :** l'étape « Réseaux »
devient une liste, une page par réseau (`?step=3&network=<code>`, aucun quatrième niveau, enregistrement D96 inchangé) ;
spécification `rur-reseaux-en-pages.md` (RG120 à RG139, CA75 à CA94) ; ligne 11b, avant la 12, qui pose code et captures
sur la page du réseau.
**Ne change pas :** hors des lignes 11 et 12, API, base, contrats, domaine (le front lit pour la première fois `lastAddedAt`, `visuals` de RUD-06
et envoie `shortlistId` de RUD-08) ; une ouverture de profil = un décompte et un journal (RG66) ; critères dans
l'adresse ; neuf états de la recherche ; bornes et refus des sélections ; textes réglementaires (RU-30) ; vitrine (sauf son survol sur écran tactile, D104, R3j).
**Hors périmètre :** mise en relation (Lot 4) ; `cible-equipe` (E09-Q3) ; aperçu de marque d'E10.6 (D97 (5), selon
F0) ; recherche identifiée du backoffice (RUC-07, RUK) ; vérification de marque ; écrans du backoffice de la file 7
(l'agent y voit les demandes groupées comme des demandes ordinaires).

## Invariants
1. Aucun code avant la réponse F0, mot pour mot dans la note de `run.md` ; RUG clos avant l'ouverture.
2. Diff vide : `apps/api`, `supabase`, `packages/contracts`, `packages/domain`, `apps/backoffice/src` (sauf la ligne 10
   si F0 Q5 = a, la ligne 11 dans les seuls fichiers que nomme A, la ligne 09c dans ceux de `ruh/modele-anciennete.md` §5,
   et, D103, R3c à la source du filtre F17 si son défaut est prouvé, R3d et R3e dans les fichiers que nomme
   `ruh/recette-fondateur-3.md` § Arbitrage R3a, et, D104, R3j dans `apps/backoffice/src/app/globals.css`, et, D105, R4b
   et R4c dans les fichiers que nomme `ruh/recette-fondateur-4.md` § Arbitrage R4a, et, D106, R4g dans les fichiers que
   nomme `ruh/recette-fondateur-4b.md` § Arbitrage R4f, migration `0349` et `member/ui/BrandHero.tsx` compris) ; `packages/ui` : aucun token sans B ; aucune adresse neuve (`WEB_PAGE_MODELS` intact ; le paramètre `network` de D100 n'en est pas une).
3. Vitrine : `vitrine-*.json` intacts, `vitrine-unchanged` vert.
4. **Anonymat** (D45, D46, `17` §7.1, RG65) : ni nom, pseudonyme, initiale, avatar, ville non servie, lien de réseau, ni
   `alt`, titre, adresse ou `data-*` porteur d'identité (RUBS-3) ; l'alias, seul segment dynamique, répété par la seule
   pastille `aria-hidden` de la tête d'E02b et d'E15, d'un aspect unique ; ancienneté : le seul mois servi
   (`firstPublishedMonth`), en tête d'E02b et d'E15, jamais un jour (fondateur, 2026-12-11 ; S2,
   `ruh/modele-secu-anciennete.md`) ; T1 et TM11 verts ; RUH-T2.
5. **Serveur inchangé** : mêmes appels et charges (`POST /v1/creator-search`, profil, visuels, sélections, notes,
   `POST /v1/me/selection-requests`) ; seul ajout : `shortlistId`, jamais un alias (CA39.5) ; une recherche par
   application, une lecture par alias jamais rejouée (RG66) ; RUH-T3. Exceptions : la demande groupée (19) ; le champ
   `firstPublishedMonth` de la couche A (09c, A2 ; F0 Q9 amendée, 2026-12-11), sans route ni appel neuf ; D103 : F1 en
   liste (R3d) et `pageCount` (R3e), dans le même appel ; D105 : F6 en liste (R4b) et la clé additive
   `references.publicationLanguages` de la lecture du profil de marque (R4c), dans les mêmes appels ; D106 (R4g) : le
   champ `tagline` du profil de marque (saisie, lecture, révision modérée) et les clés additives `tagline` et
   `firstPublishedYear` de la vue publique de la marque, dans les mêmes appels, sans route.
6. Images : lectures par page bornées selon A (2e et 3e visuels de carte au premier geste) sous le débit de
   `member-rate.ts:39` ; un visuel en échec disparaît (RUH-T3).
7. **Aucun montant** (D48, D78, `17` §7.3) : ni tarif, budget, taux, net ni « € » sur les six écrans ; T16 vert.
8. Textes réglementaires mot pour mot et visibles (RU-30) : clés gelées de S, FR et EN (RUH-T1) ; badge daté partout,
   sauf l'icône de la carte photo (D88, RU-02).
9. Jamais de nombre de résultats (RG59) ; le nombre de pages servi `pageCount`, plafonné à `max_pages`, s'affiche
   depuis D103 (R3e) ; ni export, ni « tout sélectionner », ni notification au créateur
   (RG63, CA52) ; deux actions seulement (RG51, RG55).
10. Aperçu : l'écran dessine la réponse de l'API et rien d'autre (RG104) ; décor inerte annoncé (RU-43), non
    focalisable, contraste AA (RU-09) ; bloc « Publier » et « Modifier » de D97 intacts, hors du bouton du bloc,
    qui devient l'envoi groupé à la ligne 12.
11. Demande à l'équipe atteignable dans chaque état et à chaque largeur (RG61, E02.1-CA02) ; sélection jointe cochée
    par défaut, décochable, absente si vide (RG61.1).
12. À chaque commit, la page servie est entière ; spec e2e adaptée dans le commit de la structure qu'elle lit ; FR et
    EN dans le même commit.
13. Composant nouveau : `member/ui/Nom.tsx` + `nom-classes.ts`, propriétés de `R02c`, section de planche ; un ancien
    composant part avec son dernier appelant (`CreatorCardView`, `SelectionPanel`, `ShortlistsLink`…), sa règle
    `TRANSITIONAL_COPIES` (`tests/catalogue-data.ts:99`) réduite d'autant ; aucune logique métier dans un composant.
14. Tokens seuls, icônes par `icons.ts`, aucune dépendance ; ni `transition: all`, ni hauteur animée (AN-4).
15. Aucune assertion retirée ni assouplie, aucun plancher baissé ; assertion remplacée listée dans le corps du commit ;
    `data-*` conservés ou renommés selon A.
16. axe 0 à 375 et 1 440, FR et EN ; cible 44 px ; focus visible ; recherche → profil → sélection au clavier seul
    (RUH-T6) ; mouvement réduit (AN-1) ; aucun état dit par la seule couleur.
17. N1 à N3 des 16 états (3 `proto-recherche`, 3 `proto-profil-anonyme`, 6 `proto-selections` sans `cible-equipe`,
    4 `proto-apercu`) en local (`E2E_VISUAL=app`) ; tolérances et masques intacts ; aucune image.
18. e2e : +29 s au plus pour le jalon (+20 s, plus +4 s pour la ligne 11b et +5 s pour la ligne 12), par spec contre le run de clôture de RUG,
    corrigé du bruit (méthode de RUF).
19. **Demande groupée** (lignes 11, 12) : un clic, une requête, une transaction ; **tout ou rien** (un refus d'une
    demande ou du profil n'envoie rien et dit lequel) ; double clic sans double envoi. Aucune visite n'ouvre une demande
    ni un code (D95) : le code naît d'un geste dans l'étape « Réseaux » ; nom de fichier jamais lu ; RG12 amendée au
    **dépôt** seulement, l'agent examine toujours la propriété avant l'audience ; RG14, RG21 à RG23, RG60 et le
    journal de chaque demande intacts ; clés gelées `verif.*` (D95) intactes ; aucun montant.

## Lectures
`R..` = `docs/mvp/22-refonte-ux-ui/` ; `E02`, `E02t`, `E02b`, `E09`, `E09t`, `E15` = `R../ecrans/` `E02-recherche.md`
(248 l.), `E02-recherche-textes.md` (58), `E02b-profil-anonyme.md` (260), `E09-selections.md` (248),
`E09-selections-textes.md` (55), `E15-apercu.md` (149) ; `W` = `apps/web/src/components` ; `CS` = `W/creator-search`
(22 fichiers) ; `CP` = `W/creator-profile` ; `U` = `W/member/ui` ; `AJ` = `docs/mvp/archives/jalons` ; maquettes
`docs/audit-ux-ui/prototypes/`.
Communes : fiche ; modèles P, M, A, B, S dès leur ligne faite ; `ruh/textes.md` dès 01 ; `R05` §3, §5 à §8 (l. 26-96) ;
`18` §12.8 (l. 1918-2053). Chaque commit de code : `pnpm check:fast`, la spec de l'écran, `charter-headings`,
`charter-rendering`, `keo-tokens`, `E2E_VISUAL=app` de ses couples.
| # | Tranches (le prompt complète) |
|---|---|
| P | §9 des quatre fiches ; `R06a` l. 47, 71, 79, 88, 89 ; `10` §E, §F (l. 515-678) ; `17` §4.4 (l. 968-1097), §7.1 (l. 2199-2298) |
| M | §8 « Données requises » des fiches ; `10` §D à §F (l. 415-650) ; `07` RG48, RG113 ; `AJ/rud/modele-matching.md` §4 |
| A | §1, §8 des fiches ; `AJ/rud/modele-archi.md` §6, §8 ; D97 (`decisions-detail.md` l. 1114-1136) ; `CS`, `CP` |
| B | §2, §3, §5 des fiches ; `R02a` l. 193-200 ; `R02b` l. 8-62, 85 ; `AJ/rug/modele-ux.md` ; `AJ/rub/modele-ux.md` §8 |
| S | `10` §G (l. 679-751) ; `17` §7.1, §7.3 ; `18` T1, T9, TM11, TM12 ; `AJ/rud/modele-secu.md` ; `tests/frozen-keys.test.ts` |
| 02, 03 | `E02` ; `CS/CreatorSearchScreen.tsx`, `SearchFiltersForm.tsx`, `creator-search-view.ts` ; `U/FiltersDialog.tsx`, `FilterBar.tsx`, `PhotoCard.tsx` |
| 04, 05 | `E02b` ; `CS/AnonymousProfileScreen.tsx`, `shortlists-view.ts` ; `CP/CreatorCardView.tsx`, `creator-preview-view.ts` ; `U/MediaGallery.tsx` à `ReadingLayout.tsx` |
| 06 à 08 | `E09`, `E09t` ; `CS/ShortlistsScreen.tsx`, `ShortlistScreen.tsx`, `ShortlistForm.tsx`, `SelectionRequestScreen.tsx`, `use-shortlist*.ts` |
| 09 | `E15` ; `CP/CreatorMyProfile.tsx`, `CreatorPreviewTabs.tsx` ; `U/PreviewFrame.tsx`, `SegmentedControl.tsx` |
| 11, 12 | `08` §B, §C, §D, §G (l. 212-386, 506-546) ; `07` RG4, RG88 ; `supabase/migrations/0222_verification_member_doors.sql` (`submit_own_request`) ; `apps/api/src/domains/verification/`, `profiles/creator/routes.ts` ; `CP/CreatorNetworksFields.tsx`, `use-creator-publication.ts` ; `W/verification/OwnershipScreen.tsx`, `AudienceScreen.tsx` |
| 11b | `rur-reseaux-en-pages.md` §4 à §9 ; D100 ; `E03a` (E03.3) ; `R02b`, `R02c` (C44) ; `CP/CreatorNetworksFields.tsx`, `creator-networks-view.ts`, `use-creator-networks.ts`, `creator-profile-steps.ts`, `CreatorProfileScreen.tsx` ; `U/NetworkAccordion.tsx`, `Wizard.tsx` |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| F0 | fondateur | Démarrage, RU-14, recette, RU-44, sélection jointe en file 9, aperçu (D97), règles amendées, serveur, budget, demande groupée, réseaux en pages. |
| P | `docs(mvp): RUH arbitration, rules` | `ruh/modele-po.md` : questions `product-owner` de E02, E02b, E09, E15. |
| M | `docs(mvp): RUH arbitration, matching` | `ruh/modele-matching.md` : tranches, libellés courts, badge de photo, vigilance. |
| A | `docs(mvp): RUH arbitration, architecture` | `ruh/modele-archi.md` : sélection active, visuels, lectures de RUD, transition, couples. |
| B | `docs(mvp): RUH arbitration, UX` | `ruh/modele-ux.md` : états sans maquette, C54, C55, encadré, aperçu inerte. |
| S | `docs(mvp): RUH arbitration, security` | `ruh/modele-secu.md` : clés gelées, anonymat, RG66, images, I-4. |
| 00 | `docs(mvp): specifications amended for RUH (D101)` | `10`, `17`, `07`, `18`, `R06a`, `R06b` ; D101 ; amendements de D100. |
| 01 | `docs(mvp): RUH texts in French and English` | `ruh/textes.md` : clés FR et EN des écrans du jalon (RU-14). |
| 02 | `feat(web): the creator search filters in pills and a dialog` | E02.1 : C30, C28 ; adresse inchangée. |
| 03 | `feat(web): the creator search results in photo cards` | C31, cœur, barre, C09, C08, C32 ; `SelectionPanel` retiré. |
| 04 | `feat(web): the anonymous profile, its head, gallery and figures` | E02b.1 : titre, C34, C35. |
| 05 | `feat(web): the anonymous profile, its reading and its box` | C36 à C40, choix de liste, fin de page sous 1 024. |
| 06 | `feat(web): my selections of the Lot 3bis` | E09.1 : C06, C45, C05 replié ; dernier ajout. |
| 07 | `feat(web): my selection in cards and a comparison table` | E09.2 : C31, C54, C55, notes. |
| 08 | `feat(web): the request to the team within the selection` | E09.3, `shortlistId` ; page §10. |
| 09 | `feat(web): what a brand sees on my profile` | E15.1 sur le corps de E02b, C66 ; `CreatorCardView` supprimé. |
| 10 | `feat(backoffice): the joined selection in the team selection entry` | Si F0 Q5 = a : créateurs joints en file 9. |
| 11 | `feat(api): the creator profile and its verifications sent at once` | Envoi groupé, tout ou rien ; RG12 au dépôt ; ordre d'examen. |
| 11b | `feat(web): the networks step as a list, one page per network` | D100 : E03.3 en liste, E03.9 page du réseau. |
| 12 | `feat(web): the networks step prepares the checks, one click sends all` | Code et captures dans l'étape « Réseaux » ; bouton unique. |

Ordre de fin : 09, 10, 11, 11b, 12, U (`expert-ux`), F1 (recette `staging`), R (revue groupée, I-4 selon S), C (clôture). Aucun
commit « dette » : le reliquat de `21` §8 visant RUH (RUB U-8, RUBS-3) se solde avec son écran (annexe § Écarts).
