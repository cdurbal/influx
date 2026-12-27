# L4H-fix-4 — `fix(web): the contact warning announces two sentences, not the draft`
Grille `dev-react-node`, `expert-ux`. Constat : L4HU-J5 (annexe § Revue). Skill : `design-system-influx`.
**Tranches :** `docs/mvp/jalons/l4h/ux.md:57-61` · `17:1299-1330` · `apps/web/src/components/conversations/Composer.tsx:85-200`
**Code :** `Composer.tsx` ; locales fr/en (`warning`) seulement si une phrase manque ; test `composer-view.test.ts` ou `contact-warning-view.test.ts`.
**Livrer :**
- panneau : `role="group"` et `aria-labelledby` sur son titre ; plus de `role="alert"` ;
- région `role="status"` masquée visuellement, deux phrases seulement : le titre et l'introduction avec ses types (« Avant d'envoyer. Votre message contient … ») ; jamais le brouillon ;
- focus comme aujourd'hui (`Composer.tsx:94-103`) ; le brouillon surligné reste lisible à la demande (groupe focalisable) ;
- textes existants réutilisés, FR et EN.
**Ne pas toucher :** texte de RG43, surlignage, jeton d'avertissement, deux actions.
**Prouver :** test (+1 : la région ne porte pas le brouillon), plancher relevé ; `pnpm --filter @influx/web exec playwright test conversations.spec.ts contact-report-block-journey.spec.ts --reporter=line` ; `pnpm check:fast`.
**Arrêt si :** l'annonce exige de changer le texte de RG43.
