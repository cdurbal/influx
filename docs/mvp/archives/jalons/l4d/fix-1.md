# L4D-fix-1 — `fix(web): keep the focus when the decline form opens and closes`
Grille `dev-react-node`. Skill : `design-system-influx`. Constat : `L4DU-1` (jalon, WCAG 2.4.3), validé par le fondateur.
**Tranches :** `apps/web/src/components/introductions/AcceptanceScreen.tsx:115-145` · `apps/web/src/components/introductions/AcceptanceScreen.tsx:436-536` · `apps/web/src/components/introductions/use-acceptance.ts:245-275` · `apps/web/e2e/introduction-acceptance.spec.ts:120-227`
**Cause :** « Refuser » démonte la rangée Accepter/Refuser pour monter `DeclineForm` sans déplacer le focus ; « Annuler »
démonte le formulaire : le focus tombe sur `body`.
**Code :** `AcceptanceScreen.tsx` (imiter `titleRef` et `focusTitle`, l. 121-143) ; `use-acceptance.ts` seulement si
l'état ne suffit pas ; spec `apps/web/e2e/introduction-acceptance.spec.ts`.
**Livrer :**
- ouverture du refus : focus sur le titre `h2` du formulaire (`tabIndex={-1}`, anneau de focus existant, tokens seuls) ;
- « Annuler » : focus rendu au bouton « Refuser » remonté ;
- envoi du refus inchangé (focus au titre de l'écran, déjà en place) ;
- aucune logique métier dans le composant ; libellés FR et EN inchangés.

**Ne pas toucher :** l'ordre des points de RG69, les libellés, l'API, le contenu de `DeclineForm` hors focus.
**Prouver :** dans le cas L4D-07, avant l'acceptation et sans envoyer : « Refuser » au clavier, `toBeFocused()` sur le
titre du formulaire ; « Annuler », `toBeFocused()` sur « Refuser » (1 s de plus au plus, aucun cas neuf) ;
`pnpm --filter @influx/web exec playwright test introduction-acceptance --reporter=line` ; `pnpm check:fast`.
**Arrêt si :** le focus ne peut être rendu sans changer la structure de `17` §7.2 (refus inline, sans modale).
