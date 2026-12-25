# L4E-fix-4 — `fix(backoffice): every proposal reason warns it is read as written`
Grille `dev-react-node`. Skill : `design-system-influx`. Constat L4ES-1 (jalon, revue R), à valider par le fondateur.
**Tranches :** `apps/backoffice/src/messages/fr.ts:5655-5665` · `apps/backoffice/src/components/ProposalPanel.tsx:395-455` · `apps/backoffice/src/components/ProposalPanel.tsx:578-608` · `apps/backoffice/tests/proposal-view.test.ts:1-60` · `apps/backoffice/tests/proposal-view.test.ts:340-366`
**Code :** `messages/fr.ts`, `ProposalPanel.tsx` (`PersonalReason`), `tests/proposal-view.test.ts`, `tests/case-floors.ts` (l. 38).
**Livrer :**
- `reasonHint` complété : lu tel quel par la marque et par chaque créateur ; ni nom réel, ni pseudo de réseau, ni
  coordonnée, ni montant (D45, D46, D78) ;
- sous chaque champ « Motif pour {alias} », une phrase `personalWarning(alias)` : lu tel quel par la marque et par
  {alias}, mêmes quatre interdits ; reliée au champ par `aria-describedby` (`useId`), en `PANEL_MUTED_CLASSES` ;
- aucun mot sous la garde l. 364 (`€|EUR|[Tt]arif|commission|net créateur|⚑`) ; FR seul (D36) ; classes existantes,
  aucune valeur visuelle neuve.

**Ne pas toucher :** bornes 10 à 1 000, contrat, API, base (second contrôle serveur : L4ES-2, reliquat) ; `personalHelp`
garde son sens ; le reste du panneau (fix-1 à fix-3).
**Prouver :** `describe("L4E-U2 L4ES-1: …")` dans `proposal-view.test.ts`, +1 cas : `reasonHint` et
`personalWarning("x")` nomment la marque, disent « tel quel » et les quatre interdits ; plancher relevé (annexe § Tests,
ligne L4E-U2) ; `pnpm --filter @influx/backoffice test -- tests/proposal-view.test.ts --reporter=dot` ;
`pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test backoffice-identified-search --reporter=line`
(écran touché, aucune assertion neuve : budget du jalon dépassé).
**Arrêt si :** la phrase exige un composant ou une valeur visuelle sans token.
