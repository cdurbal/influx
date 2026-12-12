# RUH, recette du fondateur, retours 4b (2026-12-12)

Verbatim du fondateur : « la page aperçu du profil marque (/fr/compte/profil/apercu) doit correspondre exactement à la maquette `docs/audit-ux-ui/prototypes/proto-marque.html`. La vérité est la maquette, elle surpasse toutes les autres règles écrites. »

## Constat : aperçu du profil de la marque aligné sur la maquette

Ordre permanent du fondateur : la maquette est la vérité, même contre une règle écrite (mémoire `mockup-is-truth-ruh.md`). Réserve : si la maquette heurte un invariant (anonymat D45/D46, aucun montant D48/D78, tokens, WCAG AA, FR/EN, dark theme), l'agent s'arrête avec la question précise ; il ne tranche pas seul contre un invariant.

## Arbitrage R4d

Réservé à la ligne R4d (`expert-ux`, lecture seule du code et de la maquette) : liste des écarts écran contre maquette (structure, ordre, textes FR/EN, composants, états vide, rempli et en erreur, tailles, tooltips, 375 et 1 440 px), classés ; ce qui heurte un invariant ; les exceptions de jumeaux figés éventuelles ; le prompt exact de R4e avec ses tests (planche d'états, e2e, axe, visuels).

## Contrôles communs

`pnpm check:fast` ; spec(s) touchées ; planchers relevés, jamais baissés ; axe 0 à 375 et 1 440 px ; aucun montant ni identité ; FR/EN ; aucun texte entre parenthèses à l'écran, aucun badge de plus de 2 mots, détails en infobulle ; tests existants inchangés sauf assertion remplacée et listée au corps du commit.
