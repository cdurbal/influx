# RUC-fix-6 — `fix(bo): the identified results page by a group, never a second nav`
Grille `dev-react-node`. RUCT-2 (annexe § Revue, règles communes).
**Lire :** fiche, invariant 13 ; code : `apps/backoffice/tests/guards.test.ts` l. 841-905 (TN9) ;
`BC/IdentifiedResults.tsx` l. 341-372 ; `BC/ui/Pager.tsx` (C32, l. 36-61) et son appel `BC/QueueTemplate.tsx:445` ;
`B/messages/fr.ts` l. 4511-4522 ; `apps/web/e2e/backoffice-identified-search.spec.ts` l. 118-160 (L3G-E1).
**Voie :** celle de la note de validation ; aucune nommée : **P**.
**Reproduire d'abord :** (a) le négatif ci-dessous, ancien motif : rouge ; (b) L3G-E1, `getByRole("navigation")` compté 1 :
rouge (2). Un vert : `ETAT: arret decision — RUCT-2 non reproduit`.
**Livrer, un seul commit :**
1. TN9 : `/<nav(?![\w-])/` au lieu de `/<nav[\s>]/` (l. 857) ; dans le cas des l. 890-904, une source
   `'return (\n  <nav\n    aria-label="x"\n  >'` refusée ; commentaires toujours ignorés ; garde nommée et motivée dans
   le corps du commit (TD1) ;
2. `IdentifiedResults.tsx` l. 346-371 : **P** : C32 `Pager`, `kind="pages"`, `page`, `hasPrevious` (page > 1), `hasNext`
   (`nextPage` non nul), `summary` = `t.results.page(page)`, `label`, `previousLabel`, `nextLabel` de `t.results`, aucun
   `total` (non servi) ; **G** : même balisage, `<nav` devenu `<div role="group" aria-label={t.results.pages}>` ;
3. L3G-E1 (l. 118) : une seule navigation, résultats affichés.
**Effets autorisés (liste fermée) :**
1. (P, G) la pagination de la recherche identifiée n'est plus un repère `navigation` : un groupe nommé ;
2. (P) un sens sans page n'a plus de bouton (désactivé auparavant), sa place gardée ; boutons C10 `secondary` à chevron ;
3. (P) sans page voisine : plus de pied, « Page 1 » compris.
Tout autre effet visible ou de comportement : `ETAT: arret decision` AVANT tout commit.
**Ne pas toucher :** `Pager.tsx`, `pager-classes.ts`, `fr.ts` ; requête, journal des recherches, adresse ; cartes (RUC-07) ;
aucun texte EN (D36).
**Prouver :** TN9 vert ; plancher de `guards.test.ts` relevé si un cas s'ajoute ; `pnpm check:fast` ;
`pnpm --filter @influx/backoffice test -- tests/guards.test.ts --reporter=dot` ;
`pnpm --filter @influx/web exec playwright test backoffice-identified-search.spec.ts --reporter=line` (≤ +0,5 s).
**Arrêt si :** le motif corrigé prend un autre fichier que `IdentifiedResults.tsx`.
