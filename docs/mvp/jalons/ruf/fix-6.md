# RUF-fix-6 — `test(web): failed publication and sending, a step changed while typing, the history, the way back to the account`
Grille `testeur`. **Révisé le 2026-12-06 (RUF-X)** : vise le bloc « Publier » de l'aperçu (fix-12), l'étape seule et la
colonne à étapes (fix-11) ; objectifs RUFT-3, 5, 6 inchangés.
**Lire :** annexe § Revue (RUFT-3, 5, 6), § Écarts (risques, EC-RUF-07-6), § Extension RUF-X ; corps des commits fix-11 et
fix-12 ; code (`apps/web/src/components/`, repérer par `Grep`) : `creator-profile/use-creator-publication.ts` (409 puis
`failed`, interrupteur), bloc « Publier » de l'aperçu (`publish.failed`, `visibility.failed`), `CreatorProfileScreen.tsx`
(`moveTo`, `flushAll`, `goTo`), `brand-profile/BrandReview.tsx` (`submit.unavailable`), `BrandProfileScreen.tsx` (`moveTo`,
`flush`) ; `member/use-leaving-page.ts` ; `tests/client-links.test.ts` ; specs (`apps/web/e2e/`) : `creator-portfolio.spec.ts`
(parcours de publication réécrit en fix-12), `brand-profile.spec.ts`, `creator-profile.spec.ts`.
**Livrer :**
- RUFT-3, dans les parcours existants, par `page.route` : `POST …/creator-profile/submit` en 409 puis en échec réseau
  (`publish.failed`, dans le bloc « Publier »), `PUT …/visibility` en échec (`visibility.failed`), envoi de la marque en 503
  (`submit.unavailable`, E10.4) ; la route lâchée, le geste aboutit ;
- RUFT-5, créateur et marque : taper dans un champ, « Continuer » aussitôt (avant 600 ms), valeur en base (`expect.poll`) ;
  `goBack` : étape et valeur retrouvées ; `goForward` : étape suivante ; créateur au moment 3 : taper puis « Revenir à mon
  profil » aussitôt : valeur en base et lue dans l'aperçu ;
- RUFT-6, créateur et marque : « ‹ Compte » (375 px) cliqué juste après un changement d'étape : URL finale = page du compte ;
  à 1 440 px, une autre sous-entrée de la colonne (« Mes informations ») cliquée juste après un lien d'étape de la colonne :
  URL finale = cette page.
Changé par rapport à la version validée : échecs lus dans le bloc « Publier » au lieu d'E03.6 ; ajoutés, dans le même
budget : moment 3 (RUFT-5) et sous-entrée de colonne (RUFT-6) ; rien de retiré.
**Ne pas toucher :** code de produit ; aucune assertion retirée ni assouplie.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-portfolio.spec.ts
e2e/brand-profile.spec.ts e2e/creator-profile.spec.ts --reporter=line` ; chaque ajout rouge une fois sur un défaut injecté,
non commité : `ErrorNotice` de l'échec retiré (RUFT-3) ; `flushAll()` et `flush()` des gestes de changement d'étape retirés
(RUFT-5) ; `useLeavingPage` réduit à `false` (RUFT-6). Budget ≤ +5 s (`--workers=1`), dit dans le corps ; planchers
relevés.
**Arrêt si :** une saisie se perd ou l'historique trompe (défaut de produit : constat, pas de correctif ici) ; budget
dépassé.
