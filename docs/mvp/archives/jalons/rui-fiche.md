# Jalon RUI — Vérifications, page de marque
> Source : `lot3bis-plan.md` l. 34, `22-refonte-ux-ui/08-plan-de-developpement.md` l. 153-162 · 2026-12-04 · Statut : à valider · Annexe : `rui/annexe.md`

## Objectif et périmètre
Refondre, écran entier par écran entier et comparés à leur maquette (`proto-verifications`, `proto-marque`), les
**5 écrans** des vérifications du créateur (E14.1 « Mes vérifications », page nouvelle ; E14.2 propriété ; E14.3
audience ; E14.4 contestation) et de la page de la marque vue d'un créateur (E05b.1, route nouvelle), plus le
parcours « Marque vérifiée » sans maquette, au gabarit de E14 (E18 §10). Composants livrés avec leur écran : C52,
C64 ; réutilisés : C65, C68, C35, C36, C39, C40.
**Ne change pas :** API, base, contrats, domaine (RUD a servi les lectures, D93), backoffice, vitrine, règles de
gestion, textes réglementaires du badge (RU-30, D34), droits et seau de la page de marque (S-3 de RUD).
**Hors périmètre :** ligne d'état du réseau et bloc « Marque vérifiée » du profil (E03.3, E10.6 : RUF) ; fiche de
campagne refondue (E08.2 : RUG-08) ; version soumise E05b.2 (RUJ-05) ; décisions d'agent (RUJ-08, RUJ-09) ;
candidature et contact (Lot 4).

## Invariants
1. Aucun code avant la réponse F0, mot pour mot dans la note de `run.md`.
2. Diff vide : `apps/api` (sauf un cas `db-tests` de RUDT-6 en 05 si A l'accorde), `supabase`, `packages/contracts`,
   `packages/domain`, `apps/backoffice/src` ; `packages/ui` : aucun token sans décision de B. Exception du
   fondateur (2026-12-04) : dans `packages/contracts/src/route-models.ts`, `WEB_PAGE_MODELS` seul, une entrée par
   adresse neuve (02 : `/fr/compte/verifications`, `/en/account/verifications` ; 05 : `/fr/campagnes/:id/marque`,
   `/en/campaigns/:id/brand`) ; aucun champ de contrat.
3. Vitrine : `vitrine-*.json` intacts, `vitrine-unchanged` vert.
4. Textes du badge mot pour mot et visibles (RU-30, D34) : quatre affirmations (`08` RG1), **toutes** les négations
   (RG2, E14-Q3), mention d'authenticité (RG10), « jamais votre mot de passe » (E14.2-CA05), libellés « Marque
   vérifiée » (`06` RG50, RG53) ; liste exacte des clés par S ; FR et EN inchangés (RUI-T1).
5. L'écran est l'état de l'API : étape déduite, relecture après chaque geste ; aucune demande créée par une simple
   visite (E14-Q2) ; seul un agent accorde un badge, aucun chiffre saisi par le créateur (RG9, RG25) ; réseau en
   `query`, jamais un identifiant de compte.
6. Nom du fichier jamais envoyé ni conservé (`18` T9.9, E14.3-CA04) ; affichage selon F0 et S (E14-Q5) ; un échec
   de pièce ne retire aucune autre pièce.
7. Badge par réseau, jamais global (RG13) ; daté partout (RG4, `06` RG53) ; jamais la couleur seule ; audience
   verrouillée sans propriété (RG12).
8. Page de marque lue sous une campagne visible seulement : même 404 pour invisible, inconnue ou dépubliée
   (E05b.1-CA14) ; ni site web, ni contact, ni prénom, ni identifiant de marque dans l'URL, le DOM ou le réseau
   (D46, RU-23, CA13, CA15) ; un seul appel `brand-campaigns` par affichage (seau `brand_page`) ; faits comparés lus
   de l'API, sans calcul React ni score (D11, RU-25).
9. Ni taux, ni montant, ni net, ni « € », ni score côté créateur (D11, D48, D78) ; « Votre commercial INFLUXX » sans
   nom (RU-37) ; aucun geste de contact ni de candidature.
10. Chaque « à préserver » du §1 de E14 et E05b garde un test vert ; spec e2e adaptée dans le commit de la
    structure qu'elle lit ; FR et EN dans le même commit ; jamais un écran à moitié ancien (`R08` §1.4, §1.5).
11. Composant nouveau : `member/ui/Nom.tsx` + `nom-classes.ts`, propriétés de `R02c`, section de planche ; un
    ancien composant part avec son dernier appelant ; `VerificationLineState` et `BrandVerificationBlock` restent
    (profils, RUF) ; aucune logique métier dans un composant.
12. Tokens seuls, icônes par `icons.ts` ; aucune dépendance ; ni `transition: all`, ni hauteur animée (AN-4).
13. Aucune assertion retirée ni assouplie, aucun plancher baissé ; assertion remplacée listée dans le corps du
    commit ; attributs `data-*` de E14 §7 (l. 148) conservés.
14. axe 0 à 375 et 1 440, FR et EN ; cible 44 px ; focus visible ; mouvement réduit (AN-1).
15. N1 à N3 pour chaque état de maquette (12 de E14, `createur` de E05b) en local (`E2E_VISUAL=app`) ; tolérances
    et masques intacts ; aucune image committée ; écart corrigé ou soumis en F1.
16. e2e : +20 s au plus pour le jalon (budget par commit dans son prompt) ; éclats ≤ 7 min 30, job ≤ 8 min.
    Dépassement de 02 accordé par le fondateur (« a », 2026-12-04 : environ +8 s corrigées pour +5 s) ; total du
    jalon mesuré à la clôture.

## Lectures
`R..` = `docs/mvp/22-refonte-ux-ui/` ; `E14` = `ecrans/E14-verifications.md` (`E14t` : ses textes, 39 l.) ;
`E05b` = `ecrans/E05b-page-marque.md` ; `E18` = `ecrans/E18-campagne-marque.md` ; `W` = `apps/web/src/components` ;
`V` = `W/verification` ; `U` = `W/member/ui` ; maquettes `docs/audit-ux-ui/prototypes/`. Communes : fiche ; modèles
P, A, B, S dès leur ligne faite ; `rui/textes.md` dès 01 ; `R05` §3, §5 à §8 (l. 26-96) ; `18` §12.8
(l. 1918-2026). Chaque commit de code : `pnpm check:fast`, la spec de l'écran, `charter-headings`,
`charter-rendering`, `keo-tokens` (RUET-12), `E2E_VISUAL=app` de ses couples.
| # | Tranches (le prompt complète) |
|---|---|
| P | `E14` l. 163-175 ; `E05b` l. 211-229 ; `E18` l. 163-172 ; `R06a` l. 36, 58, 61, 64, 71, 74 ; `17` §4.2, §5.3, §5.6 (l. 701-816, 1464-1539, 1665-1760) ; `08` l. 140-269 |
| A | `E14` l. 4-21, 150-161 ; `E05b` l. 4-19, 184-209 ; `rud/modele-archi.md` l. 75-119 ; `R08` l. 22-35 ; `lib/member-paths.ts`, `member-nav.ts` |
| B | `E14` l. 23-31, 79-104 ; `E05b` l. 21-36, 116-144 ; `E18` l. 163-172 ; `R02b` l. 28-33, 57-61, 103-110 ; `R02c` l. 54-55, 71-77 |
| S | modèles P, A ; `E14` l. 12-21 ; `E05b` l. 13-19, 146-169 ; `08` §I (l. 633-708) ; `18` T1 (l. 286-332), T9.9 (l. 662), TM11 (l. 1012-1020) ; `rud/modele-secu.md` l. 41-48, 99 |
| 02 | `E14` (E14.1, E14.2) ; `E14t` ; `17` §5.3 ; `R02b` l. 103-104 ; `V/OwnershipScreen.tsx`, `CodeBox.tsx`, `verification-view.ts` |
| 03 | `E14` (E14.3) ; `R02b` l. 106-107 ; `08` §D (l. 314-385) ; `V/AudienceScreen.tsx`, `use-audience-journey.ts` |
| 04 | `E14` (E14.4) ; `08` §H (l. 547-632) ; `V/AppealScreen.tsx`, `dispute-view.ts`, `use-appeal.ts`, `DisputeNotice.tsx` |
| 05 | `E05b` l. 4-209 ; `rud/modele-matching.md` l. 112-130 ; `06` l. 561-604 ; `packages/contracts/src/open-campaigns.ts` l. 109-202 ; `W/campaign/` |
| 06 | `E18` l. 163-172 ; `E14` §2, §3 ; `06` l. 401-464 ; `V/BrandVerificationScreen.tsx`, `brand-verification-view.ts` |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| F0 | fondateur | Démarrage, RU-14 (EN), recette, RU-30 (badge, nom de fichier), accès à E05b.1, budget, pile locale. |
| P | `docs(mvp): RUI arbitration, rules` | `rui/modele-po.md` : questions `product-owner` de E14, E05b, E18 §10 ; part de RU-40 et RU-02. |
| A | `docs(mvp): RUI arbitration, architecture` | `rui/modele-archi.md` : routes web, lectures composées, vues, C52, C64, retraits. |
| B | `docs(mvp): RUI arbitration, UX` | `rui/modele-ux.md` : navigation, E14-Q10, E05b-Q8, Q10, états, E18 §10. |
| S | `docs(mvp): RUI arbitration, security` | `rui/modele-secu.md` : E14-Q2, Q3, Q5, clés gelées, page de marque, I-4 ; relecture P, A. |
| 00 | `docs(mvp): specifications amended for RUI (D95)` | `17`, `08`, `06`, `18`, `R06a`, `R06b` ; D95. |
| 01 | `docs(mvp): RUI texts in French and English` | `rui/textes.md` : clés FR et EN des écrans du jalon (RU-14). |
| 02 | `feat(web): my verifications and the account ownership of the Lot 3bis` | E14.1 (route, sous-menu), E14.2, C52. |
| 03 | `feat(web): the audience verification of the Lot 3bis` | E14.3, C64 ; pièces sans nom de fichier. |
| 04 | `feat(web): the appeal of a verification decision of the Lot 3bis` | E14.4 ; quatre issues et « sans objet ». |
| 05 | `feat(web): the brand page under an open campaign` | E05b.1 ; accès selon F0 Q5 ; RUDT-6 selon A. |
| 06 | `feat(web): the verified brand journey in the form of E14` | E18 §10, textes D34 inchangés. |

Ordre de fin : 06, U (`expert-ux`), F1 (recette `staging`), R (revue groupée, I-4 selon S), C (clôture).
