# RUI-fix-1 — `fix(web): no met ownership condition on an account to reconfirm`
Grille `dev-react-node`.
**Lire :** `ux-constats.md` (fix-1) ; `08` RG78 (l. 611-617) ; code : `V/AudienceScreen.tsx` (l. 128-251),
`verification-view.ts` (l. 94-101, 520-553), `BadgeLine.tsx` ; `tests/verification-view.test.ts`.
**Livrer :**
- la ligne « badge daté, condition remplie » seulement si `isOwnershipEstablished(line)`, à toutes les étapes ;
- compte `to_reconfirm` avec demande d'audience ouverte (brouillon ou envoyée) : à sa place, `BadgeLine
  warning="state"` du badge du compte (phrase gelée et consigne), sans « condition remplie » ;
- la règle en fonction pure de `verification-view.ts`, hors composant.
**Ne pas toucher :** API ; textes et clés ; `audienceJourneyOf` (étapes inchangées) ; étape verrouillée.
**Prouver :** cas unitaires « RUI-fix-1 » (compte actif ; à reconfirmer avec brouillon, avec demande envoyée ; sans
badge), plancher de `tests/case-floors.ts` relevé ; couples visuels inchangés ; `pnpm check:fast` ;
`pnpm --filter @influx/web exec playwright test e2e/verification-creator.spec.ts --reporter=line`.
Budget e2e : +0 s (les +20 s du jalon sont répartis) : aucun cas ni parcours e2e neuf.
**Arrêt si :** une clé neuve est nécessaire ; une assertion existante est à retirer ; le correctif exige l'API.
