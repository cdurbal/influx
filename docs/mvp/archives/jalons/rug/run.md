# Exécution du jalon RUG
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| F0 | F0.md | fondateur | — | — | fondateur | fait | 2026-12-07 : « oui aux 4 points » (Q4 a, Q6, Q8, Q9) puis « oui à tout » (Q1, 2, 3, 5, 7, 10) ; Q11 pile locale active (constat) |
| P | P.md | arbitrage | sonnet | high | product-owner | fait | modele-po.md : 29 lignes, aucun délai chiffré, aucune route ni champ ; S : date du badge de la carte, clé « relecture plus attentive » |
| A | A.md | arbitrage | opus | xhigh | architecte | fait | modele-archi.md : table étape par champ en apps/web, domaine intact ; colonne sous « Campagnes » ; E18 hors CampaignReadBody ; aucune route ni champ |
| B | B.md | arbitrage | sonnet | high | expert-ux | fait | modele-ux.md : colonne sous « Campagnes » ; carte sans marque ; EC-RUG-B-1 (bascule Aperçu retirée) ; aucun token neuf, aucune route ni champ |
| S | S.md | arbitrage | opus | xhigh | expert-cybersecurite | fait | modele-secu.md : aucun veto ; 8 clés gelées ; date du badge gardée (RG53) ; nature publique hors C24 ; I-4 : 02 04 05 07 08 09 |
| 00 | 00.md | commit | sonnet | medium | product-owner | fait | D98 écrite, D86 réalisée ; RG15 badge daté, S-1, S-3, S-8 ; EC-RUG-A-1, A-2, B-1 en R06b §8 (F1) ; règles F0 en §7 ; aucun texte réglementaire |
| 01 | 01.md | commit | sonnet | high | expert-marketing | fait | textes.md : 184 nouvelles, 21 modifiées, 9 gelées intactes ; EC-RUG-01-1 à 7 à P ; aucun délai chiffré, aucun nom de commercial, aucune promesse du Lot 4 |
| X1 | X1.md | commit | sonnet | high | dev-react-node | fait | member/wizard-steps.ts : états, compte, minutes, colonne ; enveloppes gardées, tests inchangés ; started reporté à 02 |
| 02 | 02.md | commit | opus | high | dev-react-node | fait | C41, ?step= résolu, colonne sous Campagnes ; table étape/champ en apps/web, domaine intact ; E07.1 pli + C24 ; RUG-T1 8 clés ; écarts T4 soumis à F1 ; I-4 dû |
| 03 | 03.md | commit | sonnet | high | dev-react-node | fait | C46 par réseau avec quantités ; format décoché jamais envoyé, gardé en session (RUG-T3) ; C23 pays, langues, thèmes ; écarts etape-2 et 3 soumis à F1 |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | E07.4 : nature et nombre publics, devise et tranches en C24 ; E07.5 : C47 quatre dates, repli facultatif ; aperçu D78 reporté ; écarts soumis à F1 ; I-4 dû |
| 05 | 05.md | commit | opus | high | dev-react-node | fait | E07.6 : C20 permanent, carte C48 de creator-view, RG85 jamais pré-cochée, D86 sans bouton ; E07.7 une fois ; 4 couples soumis à F1 ; I-4 dû |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | E12.1 : 3 groupes C06, motif typé, `contact` sans « Corriger », notice D86 par état, création ouverte ; CA2-bis en base (4 profils) ; 4 couples soumis à F1 |
| 07 | 07.md | commit | sonnet | high | dev-react-node | fait | E18.1 : lecture C40, encadré C39 sans nom, historique C53 (Timeline), cycle inchangé, Reprendre si pause marque ; form.locked retiré ; 5 couples F1 ; I-4 dû |
| 08 | 08.md | commit | opus | high | dev-react-node | fait | E08.1 grille C48 sans filtre, délai en jours ; E08.2 C40 partagé avec l'aperçu, faits servis ; aucun montant ni contact ; 3 couples F1 ; I-4 dû |
| 09 | 09.md | commit | sonnet | high | dev-react-node | fait | C66 avant le h1, réplique inerte S-6 + phrase ; from=list, previewSectionsOf, clés mortes retirés ; aucun montant ni site ; budget non mesuré ; I-4 dû |
| U | ux.md | ux | sonnet | high | expert-ux | fait | Lecture du code seule, rien vu au rendu : 0 bloquant, 2 jalon (fix-1, fix-2), 8 avant production, 4 plus tard ; annexe § Revue UX |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | Fondateur 2026-12-08 : en-tête E07 sorti (P9), budget ~+5 s accordé ; wrap-anywhere sur titre, brief, marque, présentation, C48 ; cas E08.1/E08.2/E18.1 |
| fix-2 | fix-2.md | fix | opus | high | dev-react-node | fait | J2 prouvé (CDP : color-contrast à 0,15 et 0,4) ; axe.ts attend les animations finies, 5 s, échec nommé ; 10/10 avant et après ; CI rouge à l. 569 couvert |
| fix-3 | fix-3.md | fix | opus | high | dev-react-node | fait | Calendrier C27 (APG) en fin des 4 dates de E07.5, saisie gardée, même PATCH ; DateField endSlot, jumeau identique (G8) ; bornes prouvées planche ; aucun token |
| fix-4 | fix-4.md | fix | opus | high | dev-react-node | fait | Marqué à la sortie d'un champ saisi ou d'une étape ; missingRequired lu après la réponse, jamais recalculé ; aucun appel neuf ; e2e non déclaré (accordé +3 s) |
| fix-5 | fix-5.md | fix | opus | xhigh | dev-react-node | fait | 0339 : withdrawn_at et auteur, porte withdraw_own_campaign, entrée file 7 withdrawn ; POST …/withdraw puis 404 partout ; D99, 09, 04, 03 ; 14 cas ; I-4 dû |
| fix-6 | fix-6.md | fix | opus | high | dev-react-node | fait | « Supprimer » sous le titre (EC-RUG-fix-6-1 : grille sans colonne d'action), draft/rejected/pending_review seuls ; C27, un POST, 404 = retiré ; 11 clés |
| fix-7 | fix-7.md | fix | opus | xhigh | expert-database | fait | 0340 : campaign_photos (clé campaign/<id>.webp, seau portfolio), 5 portes de la marque, gel, quotas partagés, purge, export ; 11 cas ; I-4 dû ; EC 1 à 8 |
| fix-8 | fix-8.md | fix | opus | xhigh | dev-react-node | fait | PUT, DELETE, GET image sous …/photos ; campaign/<id>.webp dans portfolio ; ré-encodage, quotas des visuels ; photos [{id,position}] ; 17 cas ; relais à fix-11 |
| fix-9 | fix-9.md | fix | opus | xhigh | dev-react-node | fait | 0341 : photos {id, position} dans la vue créateur et l'instantané ; porte créateur au régime du logo ; agent journalisé, verrou ou fiche ; 12 cas ; I-4 dû |
| fix-10 | fix-10.md | fix | sonnet | high | dev-react-node | fait | Bloc « Photos (n) » file 7 et fiche : un bouton par photo, lecture au geste, une ligne de registre ; échec dit ; CreatorVisual + texts ; aucun motif |
| fix-11 | fix-11.md | fix | sonnet | high | dev-react-node | fait | Photos au pli de l'étape 1 (3 au plus) : PortfolioGrid, C27, retrait confirmé ; relais 8 Mio ; récap E07.6 ; RUG-T3 ; e2e non déclaré (accordé +3 s) |
| fix-12 | fix-12.md | fix | sonnet | high | dev-react-node | fait | C34 sous l'en-tête de E08.2 et de l'aperçu ; 1re photo en tête de C48 ; une lecture par image ; MediaGallery intact ; e2e non déclaré (accordé +3 s) |
| fix-13 | fix-13.md | fix | opus | xhigh | — | fait | Fondateur 2026-12-09 : photos juste après le résumé public, hors du pli, « (facultatif) » ; pli à 3 ; couples E07.1 réécrits ; e2e 0 s |
| fix-14 | fix-14.md | fix | opus | xhigh | — | fait | Fondateur 2026-12-09 : galerie C34 sur la fiche E18.1 et sur E07.6, une lecture par photo ; e2e non déclaré (+2 s hors budget accordé) |
| F1 | F1.md | fondateur | — | — | fondateur | fait | 2026-12-10 : recette sur staging validée par le fondateur (Q1 à Q5 : oui) après fix-3 à fix-14 ; retours 1 à 5 soldés, aucune action R2 |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 2026-12-10 : 0 bloquant ; 4 jalon → fix-15, 16, 19, 20 ; 5 avant prod. (RUGS-2 → fix-18, arbitrage A/B) ; 12 plus tard ; aucun veto |
| fix-15 | fix-15.md | fix | sonnet | high | testeur | fait | Rouge prouvé en base locale (4 lignes au lieu de 2), puis vert x2 sur les 4 fichiers photos (54 cas) ; lecture bornée à CAMPAIGN_IDS.a et b ; aucun code |
| fix-16 | fix-16.md | fix | sonnet | high | testeur | fait | Rouge prouvé à Etc/GMT+12 (11 au lieu de 10), vert aux deux fuseaux ; délai attendu du jour civil du navigateur ; civilDateIn gardé serveur ; fix-1 2,3 s, fix-12 7,3 s |
| fix-17 | fix-17.md | fix | sonnet | high | testeur | fait | Rouge non reproduit sous charge (0/30) ; cas Brevo : délai 300 ms, doublure 2 s, vi.waitFor sur la réception ; plancher relay à 81 (81 exécutés) ; src intact |
| fix-18 | fix-18.md | fix | opus | xhigh | expert-database | ignoré | Fondateur 2026-12-10 : photos affichées sans clic dans la refonte des écrans backoffice ; RUGS-2 au reliquat avant production |
| fix-19 | fix-19.md | fix | sonnet | high | testeur | fait | 179 écarts RUG granted, 13 causes, borne 179, garde rouge x3 ; couples E18.1, E03.7, fil stabilisés ; 2 passes vertes de suite non obtenues (bruit 1440) |
| fix-20 | fix-20.md | fix | sonnet | medium | testeur | fait | Budget e2e en un tableau (annexe § Tests) : ~+41 s accordé, fix-14 +2 s en sus ; chiffres sans corps = non déclaré ; mesure de C décrite dans cloture.md |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | RUG clos 2026-12-10 ; budget e2e et 2 passes visuelles non démontrés (§ Mesures de clôture) ; I-4 au corps du commit ; RUGS-2 avant production |

## Mesures de clôture (C, 2026-12-10)
- **`pnpm check`** complet, en une passe : vert (4114 tests base, tous les unitaires). `pnpm check:fast` rejoué après `2a3dfeac` : vert.
- **`pnpm test:e2e`** (pile locale) : 350/355 ; 2 rouges `member-shell.spec.ts` (en-tête à 320 px, libellé INFLUXX), corrigés par `2a3dfeac` (`member-shell` 24/24).
  Le fondateur a interdit tout rejeu complet à la clôture.
- **Budget e2e : NON MESURÉ en médiane.** `apps/web/test-results/e2e-report.json` a disparu (effacé par les passes suivantes) : aucune médiane de
  rapports n'est calculable (`sum-e2e-durations.ts`) sans rejouer la suite. Seules les mesures locales isolées des lignes fix tiennent :
  fix-1 1,7 s, fix-3 12,2 s, fix-4 4,5 s, fix-6 5,2 s, fix-10 3,0 s, fix-11 7,5 s, fix-12 7,3 s (somme 41,4 s) ; 02 à 09 et fix-14 : aucune mesure.
  Accordé ~+41 s (fix-14 +2 s en sus) contre le run 47750672053 (320 s). **Entérinement écrit du fondateur requis** (chiffre non démontré).
- **`E2E_VISUAL=app` à deux passes vertes de suite : critère NON atteint.** Le fondateur renonce à le rejouer à la clôture. Reste : rouges isolés
  à 1440 px (~4,81 px) non reproduits seuls ; E01.0 et les couples dont le libellé dépend de INFLUXX à recaler ; maquette figée non modifiée ;
  ni masque ni tolérance. Cause « renommage INFLUXX » accordée (2026-12-10, option 1, `RENAME_CAUSES`, 62 écarts, 39 couples) ; ses garde-fous
  (`visual-compare.test.ts`) sont verts, **les deux passes visuelles n'ont pas été rejouées** avec elle.
- **I-4** : `check-security-review.ts` sur la plage du jalon, après le commit de clôture (résultat dans la note de la ligne C).
