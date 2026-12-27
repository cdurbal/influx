# L4H-fix-6 — `fix(web): the link warning says links are not clickable`
Grille `dev-react-node`. Constat : L4HU-J6 ; texte et cas arrêtés par A2 (sa note, `12` RG43).
**Tranches :** `12@RG43` · `apps/web/src/locales/fr/conversations.json:217-233` · `apps/web/src/locales/en/conversations.json:217-233` · `apps/web/src/components/conversations/Composer.tsx:150-200`
**Code :** `contact-warning-view.ts` (choix de la phrase), `Composer.tsx`, locales fr/en ; test `apps/web/tests/contact-warning-view.test.ts`.
**Livrer :**
- la phrase de A2, FR et EN mot pour mot, avant la règle de RG43, dans le seul cas fixé par A2 ;
- la règle de RG43 inchangée et toujours affichée ; autres types inchangés ; région `status` de fix-4 inchangée.
**Ne pas toucher :** détecteur, API, jeton, surlignage.
**Prouver :** +2 cas (`url` : phrase présente ; autre type : absente), plancher relevé ; `pnpm --filter @influx/web test -- contact-warning-view --reporter=dot` ; `pnpm --filter @influx/web exec playwright test conversations.spec.ts --reporter=line` ; `pnpm check:fast`.
**Arrêt si :** A2 n'a pas arrêté de texte.
