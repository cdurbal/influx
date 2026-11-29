# RUC-fix-7 — `test(bo): the backoffice values of the primitives`
Grille `testeur`. Skill : `test-strategy`. RUCT-3 (annexe § Tests RUC-T1, § Revue, règles communes).
**Dérogation :** si la note de validation l'accorde, rien n'est écrit : la ligne passe à `ignoré` avec l'accord mot pour mot.
**Lire :** `modele-archi.md` §0 point 5, §1 (l. 17), §2 (l. 25-36) ; `R02a` l. 22-147 (chiffres « BO » de C01-C03, C05, C07,
C08, C10-C13, C16) ; `R02c` l. 3-7 ; `17b` §6.1 (l. 2130-2144), §6.3 (l. 2176-2188) ; code `BU` : les `*-classes.ts` de ces
composants et `pass-through.ts` ; modèle : `apps/backoffice/tests/bo-forms.test.ts` l. 1-37 ; `tests/case-floors.ts`.
**Livrer :** `apps/backoffice/tests/bo-ui.test.ts` (neuf), `RUC-T1` dans le `describe`, `renderToStaticMarkup`, sans jsdom,
18 cas au moins, imports des jumeaux de `BU` :
- C01 et C03 en variante `bo`, C02 (un seul `h1`), C05, C07, C08, C10 (`md` à `--size-bo-control`, densité 14 px), C11,
  C12, C13 : chaque valeur BO de `R02a` ou de `17b` §6.1 lue par son jeton (`-bo-` ou échelle KEO), jamais par un pixel ;
- là où `R02a` donne une valeur BO distincte, la classe BO diffère de celle du membre (`apps/web/src/components/member/ui/`) ;
- C16 en retard : rouge (D91 ; `feedback-error-text` aujourd'hui, RUCT-9 en changera le nom plus tard) et drapeau présent ;
- `data-*`, `id`, `aria-*` transmis (`R02c` l. 5-7) par chaque composant cité ;
- plancher `"tests/bo-ui.test.ts"` au nombre de cas livrés (18 au moins).
C04 n'a pas de jumeau : aucun cas.
**Effets autorisés (liste fermée) :** aucun ; test et plancher seuls, `src/` intact. Tout effet visible ou de comportement :
`ETAT: arret decision` AVANT tout commit.
**Ne pas toucher :** `src/` ; G8, G8b ; les autres planchers.
**Prouver :** `pnpm --filter @influx/backoffice test -- tests/bo-ui.test.ts --reporter=dot` ; `pnpm check:fast` ; e2e : 0 s.
**Arrêt si :** une classe BO contredit `R02a` ou `17b` §6.1 (défaut de 01, non corrigé ici) :
`ETAT: arret decision — <composant, attendu, lu>` ; une valeur BO sans jeton.
