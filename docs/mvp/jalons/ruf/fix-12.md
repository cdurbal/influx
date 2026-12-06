# RUF-fix-12 — `feat(web): make the preview the "My profile" page with edit links`
Grille `dev-react-node`. Skill : `design-system-influx`. Extension RUF-X, D97 (1), (4), (8) ; créateur seul (aperçu de marque
après RUF) ; aucune route ni lecture d'API neuve, aucun champ, aucun token.
**Lire :** D97 (l. 1123, 1126, 1130) ; maquette : § 1 et A2, A3 (l. 433-440, 537-665), § 1 bis (l. 673-705), § 2 (l. 711-715),
hypothèses 10 à 15 (l. 420-425), § 4 (l. 989-996, 1018), § 5 (l. 1046-1055), § 7 points 1, 2, 4 (l. 1100-1103) ;
`modele-secu.md` §3 ; ce que fix-11 a livré (source de la colonne) ; code (`apps/web/src/components/`) :
`creator-profile/creator-profile-steps.ts` l. 208-258, `CreatorProfileScreen.tsx` l. 296-439, 491-576, 646-770,
`CreatorReview.tsx`, `CreatorMyProfile.tsx` l. 120-268, `CreatorPreviewScreen.tsx`, `CreatorCardView.tsx` l. 170-254,
`CreatorPublicationNotices.tsx`, `CreatorVisibility.tsx`, `use-creator-preview.ts`, `creator-recap.ts`,
`CreatorRecapValue.tsx`, `creator-review-view.ts`, `CreatorHome.tsx` l. 204, 579 ; `account/AccountProfilePreviewScreen.tsx` ;
specs `creator-portfolio.spec.ts` (parcours de publication), `creator-preview.spec.ts`, `member-shell.spec.ts` l. 754, 836.
**Livrer :**
- résolution pure (`creator-profile-steps.ts`) : en attente, suspendu → aperçu gelé, `?step=` ignoré ; brouillon avec manque
  → étape (moment 1 ; sans `?step=`, première avec manque), `?step=review` (FR `verifier`) → aperçu avec manques ; brouillon complet, refusé,
  publié → aperçu (moment 2), `?step=n` → étape seule (moment 3). Le moment se calcule à chaque geste de navigation
  (arrivée, `popstate`, lien, bouton après `flushAll`) sur l'état serveur de l'instant et tient jusqu'au suivant : une réponse
  de `PATCH` ne le change jamais ; aucune mémoire hors de la page ;
- aperçu = « Mon profil » à `/compte/profil` : `h1` `page.title`, alias et badge, notices existantes (`status.published`,
  `publish.submitted`, `frozen.*`, `PendingChangesNotice`, `PublicationRefusal`, `trust.missing`) ; brouillon et refusé :
  bloc « Publier » en tête (`h2` masqué `wizard.review.title`, `review.intro`, compte vérifié, interrupteur, `publish.failed`,
  « Publier mon profil »), liste C20 (`data-publish-missing`) et bouton `aria-disabled` tant qu'il manque ; interrupteur
  (RG8) hors du bloc en attente et publié, inerte suspendu ; puis « Ce que voit une marque », onglets inchangés ;
- un « Modifier » par étape (cinq, même vide) vers `?step=n`, nom « Modifier : <section> » (`recap.edit` + complément
  masqué) ; aucun en attente et suspendu ; liens passés à `CreatorCardView` par une prop facultative : carte vue par une
  marque (recherche, profil anonyme, liste) inchangée ;
- moment 3 : retour « ‹ Mon profil » (`preview.back`) et pied « Revenir à mon profil » vers l'aperçu, focus rendu au
  « Modifier » d'origine ; colonne : moment 2 sans étapes, entrée de revue courante sur l'aperçu avec manques ; si fix-11 lit
  `?step=` dans le shell, passer à la publication par l'écran ;
- `/compte/profil/apercu` et `/en/account/profile/preview` : un créateur est redirigé (`replace`, adresse fixe) vers
  « Mon profil », la marque garde son aperçu ; liens de `CreatorHome.tsx` vers « Mon profil » ;
- supprimés avec leurs tests : `CreatorReview`, la liste d'E03.7, `CreatorPreviewScreen` et ce qui reste sans appelant
  (`creator-recap.ts`, `profileLineStateOf`…) ; `ProfileStateBadge` gardé ; clés `lines.*`, `recap.*` (sauf `recap.edit` et les
  clés encore lues, dont `recap.toComplete`), `wizard.profileAnnounce` retirées FR et EN si rien ne les lit ; liste ;
- aucun champ interne dans l'aperçu (identité légale, e-mail, ville, secteurs refusés : relus dans leur étape ; RUBS-4) ;
  aucun `href` ni `src` issu d'une saisie (RUBS-5) ; aucun montant.
**Ne pas toucher :** clés gelées (RUF-T1) ; textes existants ; écrans de marque ; C44 ; `apps/api`, `packages/*`,
`supabase/**` ; `e2e/visual/**`, `e2e/support/visual/**` (couples d'E03.6, E03.7 listés, recalés à C).
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-portfolio.spec.ts
e2e/creator-preview.spec.ts e2e/creator-profile.spec.ts e2e/member-shell.spec.ts e2e/brand-profile.spec.ts
e2e/verification-creator.spec.ts --reporter=line` ; unitaires de la résolution et du moment tenu (moment 3 vidant un champ :
reste 3, puis « Revenir à mon profil » : aperçu avec manques, pas l'assistant ; brouillon complété au moment 1 : reste 1
jusqu'au geste) ; parcours de publication e2e réécrit sur l'aperçu (FR
375 : manques, bouton inactif, « Modifier », retour et focus, publication ; EN 1 440 : refus, « Modifier », publication,
interrupteur), chaque assertion d'E03.6 et E03.7 reportée sans être assouplie, liste dans le corps ; redirection FR et EN ;
en attente : ni « Modifier » ni bloc ; champs internes semés absents ; `main a[href^="http"]` à 0 ; chaque ajout rouge sans
le correctif, une fois ; axe 0 sur l'aperçu FR 375 et EN 1 440. Planchers relevés. Budget e2e ≤ +4 s mesuré avant et après
(`--workers=1`), dit dans le corps. Relecture de sécurité : ligne S-12, sur le diff de ce commit.
**Arrêt si :** un élément nécessaire à la publication (compte vérifié, visibilité, manques, envoi, refus) n'a pas de place sur
l'aperçu ; une lecture d'API, un champ ou un texte neuf serait nécessaire ; une clé gelée changerait ; un test devrait être
assoupli ; budget dépassé.
