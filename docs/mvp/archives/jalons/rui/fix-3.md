# RUI-fix-3 — `fix(web): one contest link per contestable decision on the verification hub`
Grille `dev-react-node`.
**Lire :** `ux-constats.md` (fix-3) ; `E14` l. 107-113 ; code : `V/VerificationHubScreen.tsx` (l. 309-451, 590-619),
`verification-hub-view.ts` (l. 59-75, 161-292) ; `tests/verification-hub-view.test.ts`.
**Livrer :**
- retrait et refus tous deux contestables sur une ligne : deux liens `appeal.cta`, chacun avec `appeal.window` et
  `appeal.until` ; celui du retrait directement sous son bloc, celui du refus à sa place actuelle ;
- une seule décision : rendu inchangé (le couple `E14.1:hub` ne bouge pas) ;
- la liste des décisions et leur place décidées par `verification-hub-view.ts`, hors composant ;
- `data-contestable` et `data-appeal-link` gardés sur chaque lien.
**Ne pas toucher :** API ; textes et clés ; bandeau (`dueOf`) ; `VerificationLineState`, `DisputeNotice`.
**Prouver :** cas unitaires « RUI-fix-3 » (retrait seul, refus seul, les deux : deux cibles distinctes), plancher de
`tests/case-floors.ts` relevé ; couples visuels inchangés ; `pnpm check:fast` ;
`pnpm --filter @influx/web exec playwright test e2e/verification-hub.spec.ts e2e/verification-lifecycle.spec.ts --reporter=line`.
Budget e2e : +0 s (les +20 s du jalon sont répartis) : aucun cas ni parcours e2e neuf.
**Arrêt si :** une clé neuve est nécessaire ; le couple visuel change ; une assertion existante est à retirer.
