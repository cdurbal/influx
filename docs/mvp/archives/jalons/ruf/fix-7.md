# RUF-fix-7 — `test(web): the RUF tests named by their identifiers, and the creator states without a mockup`
Grille `testeur`. **Révisé le 2026-12-06 (RUF-X)** : vise les écrans après fix-12 ; objectif RUFT-8 inchangé.
**Lire :** annexe § Tests (table), § Revue (RUFT-8), § Extension RUF-X ; `E03b` §5 (l. 76-99) ; `ruf/modele-ux.md` §2
(familles F1 à F8) ; maquette `maquettes/profil-definitif.html` § 4 (l. 994-996 : sans alias, chargement, hors ligne) ; corps
des commits fix-11 à fix-13 ; code (`apps/web/src/components/creator-profile/`, repérer par `Grep`) :
`CreatorProfileScreen.tsx` (`NoStorefront`, chargement, `page.unavailable`), aperçu de fix-12 (`preview.loading`,
`preview.unavailable`), `creator-publication-view.ts` (`refusalViewOf`) ; specs (`apps/web/e2e/`) : titres `test(` de
`creator-profile.spec.ts`, `creator-portfolio.spec.ts`, `creator-preview.spec.ts` (s'il existe encore), `brand-profile.spec.ts`,
`verification-brand.spec.ts`, `member-shell.spec.ts`, `visual/app.spec.ts`.
**Livrer :**
- chaque identifiant de l'annexe § Tests absent aujourd'hui (E03.4-T01, E03.5-T01, T02, E03.6-T01 à T03, E03.7-T01, T02 en
  e2e, E03.8-T01, E10.4-T01 à E10.7-T01, RUF-T4, RUF-T5) dans un titre de test ou de `test.step` ; E03.6-T0x et E03.7-T0x
  désignent désormais l'aperçu « Mon profil » (bloc « Publier », « Modifier », états), E03.8-T01 le moment 3 ; un
  identifiant dont le test a disparu en fix-12 sans remplaçant : constat ; aucun test scindé, aucune assertion déplacée ;
- trois cas courts dans `creator-portfolio.spec.ts` : sans alias (`page.noStorefront`, interrupteur inactif, aucune étape
  dans la colonne) ; modification refusée d'un profil publié (`refusalViewOf`, révision) lue sur l'aperçu, « Modifier »
  présents ; aperçu en chargement, indisponible (`preview.unavailable` et « Réessayer »), hors ligne (`account.offline`) ;
- dans le corps : table identifiant → test et `CA` → test, construites par `Grep`.
Changé par rapport à la version validée : la révision refusée et les trois états se lisent sur l'aperçu, plus sur E03.7 ;
rien de retiré.
**Ne pas toucher :** code de produit ; aucune assertion retirée ni assouplie.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-portfolio.spec.ts
e2e/creator-profile.spec.ts e2e/brand-profile.spec.ts e2e/verification-brand.spec.ts --reporter=line` (plus
`e2e/creator-preview.spec.ts` s'il existe encore) ; chaque cas ajouté rouge une fois sur un défaut injecté, non commité :
`EmptyState` de `page.noStorefront`, avis de la révision refusée, `ErrorNotice` de `preview.unavailable` retirés. Budget
≤ +3 s (`--workers=1`), dit dans le corps ; planchers relevés.
**Arrêt si :** un état diffère de `E03b` §5, de B ou de la maquette § 4 (constat) ; un identifiant n'a aucun test (constat,
rien d'inventé) ; budget dépassé.
