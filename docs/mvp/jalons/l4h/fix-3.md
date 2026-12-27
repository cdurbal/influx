# L4H-fix-3 — `fix(web): report and block reachable from the thread header`
Grille `dev-react-node`, `expert-ux`. Constat : L4HU-J4 (annexe § Revue). Skill : `design-system-influx`.
**Tranches :** `docs/mvp/jalons/l4h/ux.md:50-55` · `apps/web/src/components/conversations/ThreadScreen.tsx:300-345` · `apps/web/src/components/conversations/ThreadScreen.tsx:515-570` · `apps/web/src/locales/fr/conversations.json:165-180` · `apps/web/src/locales/en/conversations.json:165-180`
**Code :** `ThreadScreen.tsx`, `SafetySection.tsx`, locales fr/en ; test `apps/web/tests/thread-view.test.ts`.
**Livrer :**
- dans l'en-tête de chaque fil qui porte aujourd'hui la section de sécurité, un lien « Un souci ? » / « A problem? », visible à 375 px : il ouvre la fiche et porte le focus sur le titre « Un souci avec cet échange ? » ;
- « Voir la fiche » inchangé (sélecteurs existants intacts) ; aucun droit décidé par l'écran.
**Ne pas toucher :** dialogues de 08, compositeur, API.
**Prouver :** test de vue (+1), plancher relevé ; `pnpm --filter @influx/web exec playwright test conversations.spec.ts --reporter=line` ; `pnpm check:fast`.
**Arrêt si :** l'en-tête n'a pas la place à 375 px sans retirer un élément existant.
