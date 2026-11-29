# RUC-fix-1 — `fix(bo): the work zone scrolls under the band, the decision column bounded`
Grille `dev-react-node`. Skill : `design-system-influx`. U-J1, U-J2 (annexe § Revue, règles communes).
**Lire :** `ruc/modele-defilement.md` (A2) ; `modele-ux.md` §5.1 ; code `BC` : `shell-classes.ts`,
`Shell.tsx` l. 333-396, `ui/decision-layout-classes.ts` l. 35-52, rappels `ClaimedEntryFrame.tsx:91`,
`BrandReviewEntryScreen.tsx:84`, `VerificationEntryScreen.tsx:93` ; `backoffice-queue.spec.ts` l. 839-929.
**Reproduire d'abord :** (a) et (b) écrits et lancés avant toute classe : rouges = reproduit ; un vert :
rien n'est corrigé, `ETAT: arret decision`.
**Livrer :** l'option de A2, en CSS seul.
**Effets autorisés (liste fermée) :**
1. dès 1 024 px, la zone de travail défile sous la bande, pas la fenêtre (barre à sa droite) ;
   bande, bandeaux, rail en place ;
2. la colonne C59 reste sous la bande après défilement, bandeaux compris, au décalage de A2 ;
3. dès 1 024 px, la colonne a la borne de A2 et défile seule si elle dépasse ;
4. rappel des touches des trois adaptateurs : touche puis sens, `auto 1fr` ;
5. à constater, non visé : un élément focalisé de la zone ne passe plus sous la bande (U-P3) ;
6. E-a : la molette, pointeur sur le rail ou la bande, ne fait plus défiler la page ;
7. E-b : à l'arrivée par une adresse (focus nulle part), Espace, Page suivante et flèches ne défilent
   qu'après un clic ou un Tab dans la zone.
   6 et 7 : fondateur, 2026-11-29, mot pour mot : « /jalon-run ruc A2 oui, E-a et E-b acceptés » (D92).
Tout autre effet visible ou de comportement : `ETAT: arret decision` AVANT tout commit.
**Ne pas toucher :** sous 1 024 px ; textes, ordre, touches ; cartes de la colonne (U-T5) ; verrou, journal.
**Prouver :** RUC-T5, +2 e2e (≤ +4 s). (a) `page.route` `**/api/v1/bo/me`, réponse réelle,
`peerControlAvailable: false`, `secondFactor.method: "recovery_code"`, 1 024 × 600 et 1 440 × 700,
zone défilée : colonne sous la bande, chaque bouton focalisé non couvert. (b) 1 024 × 600, verrou,
hors délai, rappel ouvert : colonne dans la zone, `overflow-y: auto`, dernier élément atteint,
`dt` plus étroit que `dd`. Inchangés : haut de page après navigation, `j`/`k`, axe 0. Précisions de
A2 : `modele-defilement.md` §4.
`pnpm check:fast` ; `backoffice-queue.spec.ts`, `backoffice.spec.ts`.
**Arrêt si :** A2 non `fait` ; un attendu existant à changer.
