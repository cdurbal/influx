# Jalon RUE — Entrée, accueils, compte
> Source : `lot3bis-plan.md` l. 29, `22-refonte-ux-ui/08-plan-de-developpement.md` l. 97-109 · 2026-12-02 · Statut : ouvert (validé le 2026-12-02) · Annexe : `rue/annexe.md`

## Objectif et périmètre
Refondre, écran entier par écran entier et comparés à leur maquette (`proto-entree`, `proto-accueils`,
`proto-compte`), les **16 écrans** de l'entrée (E11.1 à E11.7), des deux accueils (E01.1, E01.2) et du compte
(E20.1 à E20.7), plus les écrans sans maquette de leur périmètre (E11b §10, E20b §10), avec les composants
C43, C50, C65 livrés avec leur écran. Premier jalon d'écrans membres : premier câblage des composants de RUB.
**Ne change pas :** API, base, contrats (sauf décision écrite de A pour RUBS-5), backoffice, vitrine, règles de
gestion, textes réglementaires en vigueur (RU-30, D87), parcours serveur du code, de l'adresse et de l'effacement.
**Hors périmètre :** profils (RUF), campagnes (RUG), recherche (RUH), vérifications (RUI) ; « Session expirée » et
destination mémorisée (A3, hors refonte) ; compteurs de relations et de messages (Lot 4).

## Invariants
1. Aucun code avant la réponse F0, mot pour mot dans la note de `run.md`.
2. Diff vide : `apps/api`, `supabase`, `packages/contracts`, `packages/domain`, `apps/backoffice/src`, sauf décision
   écrite de A (RUBS-5) ; `packages/ui` : aucun token sans décision de A ou B.
3. Vitrine : `vitrine-*.json` intacts, `vitrine-unchanged` vert.
4. Textes réglementaires mot pour mot et visibles (RU-30) : mention RG6 non repliée, `consent.*.label` envoyé comme
   preuve (RG32), `code.sent` neutre (RG112), `sessions.help` entier (RG143), `data.danger.warning`, `export.how`,
   durées et phrase RG70 ; FR et EN : aucune valeur de ces clés changée (`git diff` des locales).
5. Réponse identique quelle que soit l'adresse (RG46, RG113) ; aucun écran ne dit si un compte existe avant le code.
6. CGU et consentement non pré-cochés, séparés par un filet (RG23), décochés au changement de porte et de langue
   (RG4, D66) ; 18 ans au créateur seul ; la marque n'envoie aucun champ hors `advertiserSignupBodySchema`.
7. Ni taux, ni montant, ni net, ni « € », ni score côté membre (D11, D48, D78) ; « Votre commercial INFLUXX » sans nom
   avant attribution (RU-37).
8. Chaque fonctionnalité « à préserver » du §1 des six fiches garde un test vert ; spec e2e adaptée dans le commit de
   la structure qu'elle lit ; FR et EN dans le même commit ; jamais un écran à moitié ancien (`R08` §1.4, §1.5).
9. Composant nouveau : `member/ui/Nom.tsx` + `nom-classes.ts`, propriétés de `R02c`, section de planche ; un ancien
   composant est supprimé dans le commit qui retire son dernier appelant ; aucune logique métier dans un composant.
10. Tokens seuls, icônes par `icons.ts` ; aucune dépendance (AN-3) ; ni `transition: all`, ni hauteur animée (AN-4).
11. Aucune assertion retirée ni assouplie, aucun plancher baissé ; une assertion sur un élément retiré par la
    maquette (`signup.success`, `auth.goToSpace`, `meter`…) est remplacée par celle du nouveau comportement, listée
    dans le corps du commit.
12. axe 0 à 375 et 1 440 ; cible 44 px ; focus visible ; couleur jamais seule ; vert jamais porteur d'état ; mouvement
    réduit (AN-1).
13. N1 à N3 pour chaque état de maquette de l'écran (`E2E_VISUAL=app`, local) ; tolérances et masques intacts ; aucune
    image committée ; écart corrigé ou soumis en F1, jamais inscrit en `R06b` §7 sans accord.
14. Code et effacement inchangés côté serveur : code frais 300 s, deux codes 24 h (RG57, RG58), mot à taper puis code
    `account_deletion` sans approbation (D72) ; sessions sans pays (RG143).
15. e2e : +20 s au plus pour le jalon (budget par commit dans son prompt) ; éclats ≤ 7 min 30, job ≤ 8 min.

## Lectures
`R..` = `docs/mvp/22-refonte-ux-ui/` ; `E..` = `ecrans/E...md` ; `17` = parcours membres ; `05` = inscription ;
`W` = `apps/web/src/components` ; `U` = `W/member/ui` ; maquettes `docs/audit-ux-ui/prototypes/`. Fiches d'écran :
§1 routes et existant, §2 à §6 structure à CA, §7 tests, §8 écart, §9 questions. Communes : fiche ; modèles P, A, B,
S dès leur ligne faite ; `rue/textes.md` dès 01 ; `R05` §3, §5 à §8 (l. 26-96) ; `18` §12.8 (l. 1918-1990).
Chaque commit de code : `pnpm check:fast`, la spec e2e de l'écran, `E2E_VISUAL=app` de ses couples.
| # | Tranches (le prompt complète) |
|---|---|
| P | §9 des six fiches ; `R06a` l. 34, 46, 61, 62, 70 ; `17` §2.4, §2.5, §3.4, §3.5, §4.1, §5.1, §6.3, §6.7 |
| A | §1, §8 des six fiches ; `rub/annexe.md` l. 116-134 ; `21` l. 258-267 ; `R08` l. 1-35 |
| B | §5, §9 (arbitre `expert-ux`) des six fiches ; E11b §10, E20b §10 ; `R06a` l. 49, 59 |
| S | modèles P, A ; `05` F, G (l. 322-455) ; `17` §3.2, §6.1, §6.3, §6.4 (l. 418-464, 1815-1939) |
| 02 | E11a §1 à §8 (l. 4-176) ; `05` A, L (l. 127-169, 716-775) ; `17` §3.1 (l. 361-417) ; `R02c` l. 69 |
| 03 | E11a (E11.4) ; `05` F, G ; `17` §3.2, §3.3 (l. 418-495) ; `R02c` l. 68, 70 |
| 04 | E11b §1 à §9 (l. 4-167) ; `05` B à E (l. 170-321) ; `17` §3.4, §3.5 (l. 496-578) |
| 05 | E01a §1 à §9 (l. 4-206) ; `17` §4.1 (l. 629-672) ; `R02b` l. 79 ; `R02c` l. 18, 62 |
| 06 | E01b §1 à §9 (l. 4-163) ; `17` §5.1 (l. 1273-1322) |
| 07 | E20a (E20.1, E20.2), E20b (E20.4, E20.5) ; `17` §6.1, §6.2, §6.4 (l. 1815-1857, 1930-1939) |
| 08 | E20a (E20.3) ; `17` §6.1 (l. 1815-1828) ; `R02c` l. 68, 70 |
| 09 | E20b (E20.6, E20.7, §10), E11b §10 ; `17` §6.3, §6.7 (l. 1858-1929, 1962-1977) ; `R02b` l. 109 |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| F0 | fondateur | Démarrage, RU-14 (EN), recette, fils, pile locale. |
| P | `docs(mvp): RUE arbitration, rules` | `rue/modele-po.md` : questions `product-owner` des six fiches, RU-29, RU-38. |
| A | `docs(mvp): RUE arbitration, architecture` | `rue/modele-archi.md` : liens, enregistrement au fil, retraits, RUBS-4/5, RUAT-3. |
| B | `docs(mvp): RUE arbitration, UX` | `rue/modele-ux.md` : questions `expert-ux`, écrans sans maquette. |
| S | `docs(mvp): RUE arbitration, security` | `rue/modele-secu.md` : relecture P, A ; E11-Q6, Q8, Q22 ; adresse, effacement ; I-4. |
| 00 | `docs(mvp): specifications amended for RUE (D94)` | `17`, `05`, `20`, `18`, `R06a`, `R06b` ; D94. |
| 01 | `docs(mvp): RUE texts in French and English` | `rue/textes.md` : clés FR et EN des 16 écrans (RU-14). |
| X1 | `refactor(web): member components render the localized link` | Dette RUBT-7 selon A ; RUBS-5 si A le place ici. |
| 02 | `feat(web): the door, the e-mail and the sign-in of the Lot 3bis` | E11.1 à E11.3, C50. |
| 03 | `feat(web): the code step and its help of the Lot 3bis` | E11.4, C49, C51. |
| 04 | `feat(web): the signup details, the other role and the direct arrival` | E11.5 à E11.7, C20, C21. |
| 05 | `feat(web): the brand home of the Lot 3bis` | E01.1, C43, C06 ; D86 (brouillon). |
| 06 | `feat(web): the creator home of the Lot 3bis` | E01.2. |
| 07 | `feat(web): the account hub, details, preferences and sessions` | E20.1, E20.2, E20.4, E20.5. |
| 08 | `feat(web): the e-mail change of the Lot 3bis` | E20.3. |
| 09 | `feat(web): the data, the deletion and the screens without mockup` | E20.6, E20.7, E11b §10, E20b §10, C65 ; L2AT-2, L2AT-3. |

Ordre de fin : 09, U (`expert-ux`), F1 (recette `staging`), R (revue groupée, I-4 : 03, 08, 09), C (clôture).
