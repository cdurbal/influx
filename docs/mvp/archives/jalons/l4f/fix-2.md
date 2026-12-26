# L4F-fix-2 — `docs(mvp): L4F annex traces each acceptance criterion to its test`
Grille `testeur`. Constat L4FT-1 (jalon, revue R), à valider par le fondateur.
**Tranches :** `docs/mvp/archives/jalons/l4f/annexe.md:1-35` · `12:862-906` · `12:981-1023` · `12:1462-1527`
**Code :** `l4f/annexe.md`, section « CA → test » neuve après § Tests ; titres lus par `Grep "L4F-[A-Z][0-9]"` dans
`apps/api/db-tests/`, `apps/api/tests/`, `apps/web/` (`e2e/`, tests unitaires).
**Livrer :**
- un tableau `| CA | Preuve (identifiant) ou renvoi | Note |`, une ligne par CA de la case du critère de fin (CA17 à
  CA19, CA26 à CA28, CA47 à CA53, CA55 à CA57, CA59 à CA65, CA69 à CA75) ;
- point de départ, chaque identifiant vérifié par le titre de son test : CA17 → L4F-S3 ; CA18 → L4F-T2 ; CA19 → base
  seule, identifiant à trouver (routes : L4FT-6, reliquat) ; CA26 → L4F-R1 ; CA27 → à établir (L4F-T3, L4F-S2
  probables) ; CA28 → L4G ; CA47, CA48, CA53, CA73, CA74 → L4F-R2 ; CA49, CA50 → L4F-T4 ; CA51 → Lot 5 ; CA52 → Lot 5
  (fondateur, 2026-12-26) ; CA55 à CA57 → L4F-S4 ; CA59 à CA65, CA69 à CA72, CA75 → L4F-T1, L4F-T2, L4F-R1 ou L4F-R3
  (T19), un identifiant par CA ;
- un CA sans preuve ni jalon d'accueil : ligne « non prouvé » avec ce qui manque, et `note … suite` pour la clôture ;
  rien ne s'invente.

**Ne pas toucher :** code et tests ; les autres sections de l'annexe (dont § Revue).
**Prouver :** documentation seule, aucun test (D76) ; chaque identifiant cité existe sous ce nom (`Grep`).
**Arrêt si :** un CA renvoyé à un jalon qui ne le porte pas dans `jalons/lot4-plan.md` : `ETAT: arret decision`.
