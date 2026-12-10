# Jalon RUF — Profils créateur et marque en assistants
> Source : `lot3bis-plan.md` l. 31, `22-refonte-ux-ui/08-plan-de-developpement.md` l. 111-123 · 2026-12-05 · Statut : à valider · Annexe : `ruf/annexe.md`

## Objectif et périmètre
Refondre en assistants, écran entier par écran entier et comparés à leur maquette (`proto-profil`,
`proto-profil-marque`), les **15 écrans** des deux profils, à l'adresse partagée `/compte/profil` · `/account/profile`
et son `?step=` (RU-32) : créateur E03.1 à E03.5 (cinq étapes), E03.6 vérifier et publier, E03.7 « Mon profil », E03.8
modifier ; marque E10.1 à E10.3 (trois étapes), E10.4 vérifier et envoyer, E10.5 envoyé, E10.6 « Mon profil de
marque », E10.7 modifier. Composants livrés avec leur écran : C44, C45, C46 ; réutilisés : C41, C42, C06, C08, C18,
C20, C21, C23, C24, C25.
**Ne change pas :** API, base, contrats, domaine (lectures servies par RUD, dont `me/brand-profile/creator-view`) ;
enregistrement automatique (600 ms, nouvelle tentative 5 s) ; soumission et envoi ; règles de gestion hors amendements
de 00 ; textes réglementaires (RU-30) ; backoffice ; vitrine.
**Hors périmètre :** accueils (RUE ; seule la cible de leurs liens vers le profil change) ; « Mes vérifications » et
parcours « Marque vérifiée » (RUI) ; aperçu créateur E15 (RUH, lien gardé) ; assistant de campagne (RUG, qui reprend
C46) ; décisions d'agent (RUJ).

## Invariants
1. Aucun code avant la réponse F0, mot pour mot dans la note de `run.md`.
2. Diff vide : `apps/api` (sauf cas `db-tests` de preuve accordés par F0 et S, RUBS-4), `supabase`,
   `packages/contracts`, `packages/domain`, `apps/backoffice/src` ; `packages/ui` : aucun token sans décision de B ;
   aucune adresse neuve (`WEB_PAGE_MODELS` intact) sans exception écrite du fondateur.
3. Vitrine : `vitrine-*.json` intacts, `vitrine-unchanged` vert.
4. **Aucun champ perdu** : chaque champ et chaque geste de la table « Contrôle champ par champ » (`E03a` l. 24-46) et
   des « À préserver » de E03a, E03b, E03c, E10a, E10b a sa place dans une étape (RU-26) ; preuve RUF-T2.
5. **Serveur inchangé** : mêmes appels, mêmes charges (`PATCH` au fil de la saisie, `PUT` audience, portfolio, logo,
   `POST …/submit`, `PUT …/visibility`) ; un format décoché n'est pas envoyé (RU-32) ; manques = `missingRequired`,
   jamais recalculés (RU-33) ; bouton d'envoi jamais désactivé, manques nommés en liens (`07` RG4, RG90) ; RUF-T3.
6. Textes réglementaires mot pour mot et visibles (RU-30) : clés gelées listées par S (couches, zone interne,
   consentement de marque, visage, badge D34, visibilité RG8), FR et EN inchangés (RUF-T1).
7. Ni tarif, ni montant, ni net, ni taux, ni « € » côté créateur (D48, D78) ; `data-net-creator` et
   `data-advertiser-share` absents (`creator-profile.spec.ts:650`) ; aucun délai chiffré (D94).
8. Champs « Visible par INFLUXX seulement » (C24 : identité légale et contact du créateur ; site et interlocuteur de la
   marque) jamais dans une lecture de l'autre partie, preuve serveur citée ou ajoutée (RUBS-4, RUF-T6) ; site jamais
   montré à un créateur (RU-23) ; nom du fichier d'un logo ou d'un visuel jamais montré.
9. Badge par réseau, daté, jamais la couleur seule (`08` RG4, RG13) ; « Compte vérifié » requis nommé et relié à
   E14.1 (E03-Q1) ; aucun chiffre saisi à la place d'un agent.
10. Étape dans l'adresse, reprise à la première étape incomplète, navigation libre (RU-32, D89) ; ancres
    `#creator-section-*` et `brand-profile-<code>` remplacées dans le commit qui retire leur dernier lien.
11. À chaque commit, la page servie est entière et la soumission possible (forme de transition de A) ; chaque « à
    préserver » garde un test vert ; spec e2e adaptée dans le commit de la structure qu'elle lit ; FR et EN dans le
    même commit (`R08` §1.4, §1.5).
12. Composant nouveau : `member/ui/Nom.tsx` + `nom-classes.ts`, propriétés de `R02c`, section de planche ; un ancien
    composant part avec son dernier appelant (liste de A) ; aucune logique métier dans un composant.
13. Tokens seuls, icônes par `icons.ts` ; aucune dépendance ; ni `transition: all`, ni hauteur animée (AN-4).
14. Aucune assertion retirée ni assouplie, aucun plancher baissé ; assertion remplacée listée dans le corps du
    commit ; attributs `data-*` de `E03a` l. 186, `E03c` l. 81, `E10a` l. 139, `E10b` l. 128 conservés ou renommés
    selon A.
15. axe 0 à 375 et 1 440, FR et EN ; cible 44 px ; focus visible et posé au changement d'étape ; mouvement réduit
    (AN-1) ; « à compléter » jamais dit par la seule couleur (1.4.1).
16. N1 à N3 pour chaque état de maquette (7 de `proto-profil`, 9 de `proto-profil-marque`, plus `etape-2` et
    `etape-4` par l'ancre) en local (`E2E_VISUAL=app`) ; tolérances et masques intacts ; aucune image committée ;
    écart corrigé ou soumis en F1.
17. e2e : +20 s au plus pour le jalon (budget par commit dans son prompt) ; éclats ≤ 7 min 30, job ≤ 8 min.

## Lectures
`R..` = `docs/mvp/22-refonte-ux-ui/` ; `E03a`, `E03b`, `E03c`, `E10a`, `E10b`, `E07a` = `R../ecrans/E03a-…` (209,
153, 103, 169, 153, 193 l.) ; `W` = `apps/web/src/components` ; `CP` = `W/creator-profile` (35 fichiers) ; `BP` =
`W/brand-profile` (15) ; `U` = `W/member/ui` ; `V` = `W/verification` ; maquettes `docs/audit-ux-ui/prototypes/`.
Communes : fiche ; modèles P, A, B, S dès leur ligne faite ; `ruf/textes.md` dès 01 ; `R05` §3, §5 à §8 (l. 26-96) ;
`18` §12.8 (l. 1918-2038). Chaque commit de code : `pnpm check:fast`, la spec de l'écran, `charter-headings`,
`charter-rendering`, `keo-tokens` (RUET-12), `E2E_VISUAL=app` de ses couples.
| # | Tranches (le prompt complète) |
|---|---|
| P | `E03a` l. 200-209 ; `E03b` l. 142-153 ; `E03c` l. 96-103 ; `E10a` l. 154-169 ; `E10b` l. 141-153 ; `R06a` l. 63, 64, 69, 70 ; `17` §4.2, §5.2 (l. 701-822, 1363-1469) ; `07` §A, §I ; `06` §A, §F |
| A | `E03a` l. 5-47, 188-198 ; `E03b` l. 5-20, 129-140 ; `E10a` l. 4-17, 141-153 ; `E10b` l. 4-18, 130-140 ; `R08` l. 7-35 ; `rue/modele-archi.md` l. 92-99 ; `CP/`, `BP/`, `campaign/campaign-view.ts` l. 49 |
| B | `E03a` l. 48-64, 135-147 ; `E03b` l. 21-28, 76-99 ; `E03c` l. 13-18, 53-63 ; `E10a` l. 18-26, 102-109 ; `E10b` l. 19-25, 84-101 ; `E07a` l. 19-33, 117-130 ; `R02b` l. 65-90 |
| S | modèles P, A, B ; `E03a` l. 9-22 ; `E10a` l. 11-16 ; `07` §B, §H ; `06` §D, §E ; `18` T1, TM11 ; `rub/annexe.md` l. 126-133 ; `rue/modele-secu.md` l. 79 |
| 02 | `E03a` (cadre, E03.1) ; `CP/CreatorProfileScreen.tsx`, `CreatorProfileFields.tsx`, `creator-profile-view.ts` ; `U/Wizard.tsx`, `SaveStatus.tsx`, `InternalZone.tsx` |
| 03 | `E03a` (E03.2) ; `CreatorProfileFields.tsx` (`EditorialFields`), `creator-profile-options.ts` ; `U/TagPicker.tsx` |
| 04 | `E03a` (E03.3) ; `CreatorNetworksFields.tsx`, `creator-networks-view.ts` ; `V/VerificationLineState.tsx` |
| 05 | `E03c` (E03.4) ; `CreatorAudienceFields.tsx`, `creator-audience-view.ts` |
| 06 | `E03c` (E03.5) ; `CreatorOfferFields.tsx`, `CreatorPortfolioBlock.tsx`, `PortfolioItemCard.tsx` |
| 07 | `E03b` ; `CreatorPublicationCard.tsx`, `creator-publication-view.ts`, `CreatorTrustBlock.tsx` ; `U/Recap.tsx` |
| 08 | `E10a` ; `E07a` §2, §5 ; `BP/BrandProfileScreen.tsx`, `ProfileFields.tsx`, `LogoField.tsx`, `brand-profile-view.ts` |
| 09 | `E10b` ; `BP/ProfileStateNotice.tsx`, `AccountStateBlock.tsx` ; `V/BrandVerificationBlock.tsx` |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| F0 | fondateur | Démarrage, RU-14, recette, places RU-26, règles amendées, « à compléter », aperçu de marque, serveur, budget. |
| P | `docs(mvp): RUF arbitration, rules` | `ruf/modele-po.md` : questions `product-owner` de E03, E10 ; part de RU-33 ; AP4. |
| A | `docs(mvp): RUF arbitration, architecture` | `ruf/modele-archi.md` : `?step=`, table étape par champ, transition, C44 à C46, retraits. |
| B | `docs(mvp): RUF arbitration, UX` | `ruf/modele-ux.md` : états sans maquette, places, étiquettes, C44 à C46, RUET-13. |
| S | `docs(mvp): RUF arbitration, security` | `ruf/modele-secu.md` : clés gelées, RUBS-4, RUBS-5, logo et visuels, I-4. |
| 00 | `docs(mvp): specifications amended for RUF (D96)` | `17`, `07`, `06`, `18`, `R06a`, `R06b` ; D96. |
| 01 | `docs(mvp): RUF texts in French and English` | `ruf/textes.md` : clés FR et EN des écrans du jalon (RU-14), EC-L2C-15-1. |
| 02 | `feat(web): the creator profile wizard and its first step` | Cadre C41, `?step=`, reprise, E03.1, zone interne. |
| 03 | `feat(web): the editorial step of the creator profile` | E03.2 ; résidence, langue, déplacements en repli. |
| 04 | `feat(web): the networks step of the creator profile` | E03.3, C44 ; chiffres datés, ligne d'état de vérification. |
| 05 | `feat(web): the audience step of the creator profile` | E03.4 ; un réseau à la fois, autres pays. |
| 06 | `feat(web): the offer and portfolio step of the creator profile` | E03.5, C45 ; aucun montant. |
| 07 | `feat(web): review, publish and my creator profile of the Lot 3bis` | E03.6 à E03.8 ; visibilité, états sans maquette. |
| 08 | `feat(web): the brand profile wizard and its three steps` | E10.1 à E10.3, C46 ; L2BT-4, L2BT-5. |
| 09 | `feat(web): review, sent and my brand profile of the Lot 3bis` | E10.4 à E10.7 ; huit états, ligne du badge, aperçu. |

Ordre de fin : 09, U (`expert-ux`), F1 (recette `staging`), R (revue groupée, I-4 selon S), C (clôture). Aucun commit
« dette » : chaque reliquat repris est rattaché à son écran (`lot3bis-plan.md` l. 42-48 ; annexe § Écarts).
