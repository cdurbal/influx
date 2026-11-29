# RUC-fix-3 — `fix(bo): the kept page names a claim only as possible`
Grille `dev-react-node`. U-J4 (annexe § Revue, règles communes ; `ux-constats.md` l. 40-44).
**Lire :** fiche ; `17b` §1.7 l. 345 (ligne « Composition », `Read` borné) ; `modele-ux.md` §7.2
(l. 58-60) ; code : `B/messages/fr.ts` l. 215-222, `BC/Shell.tsx` l. 196-206, 283-291 ;
`backoffice.spec.ts` l. 1153-1233.
**Reproduire d'abord :** lancer le cas RUC-T8 ; son pas « saisie seule » (l. 1224-1233) affiche `kept`
sans prise en charge = reproduit. Sinon : `ETAT: arret decision`.
**Livrer :** `shell.workstationOnly.kept` devient, au mot près : « Votre page reste ouverte derrière ce
message : votre saisie est conservée, ainsi que votre prise en charge éventuelle, jusqu'à son heure
d'expiration. Agrandissez la fenêtre pour reprendre. » La même phrase remplace l'ancienne dans `17b`
l. 345 et `modele-ux.md` l. 60, dans le même commit ; apostrophes de chaque fichier gardées
(typographiques dans `fr.ts`).
**Effets autorisés (liste fermée) :** 1. le texte de la page gardée de C67, tel quel. Tout autre effet
(autre chaîne, phrase d'arrivée, RU-20, montage, focus, mise en page) : `ETAT: arret decision` AVANT
tout commit.
**Ne pas toucher :** `ux-constats.md` (il cite l'ancienne) ; aucun texte EN (D36).
**Prouver :** les cas qui lisent `words.kept` verts, aucun attendu changé ; `Grep` : ancienne phrase
absente de `apps/`, de `17b` et de `modele-ux.md` ; `pnpm check:fast` ;
`pnpm --filter @influx/web exec playwright test backoffice.spec.ts --grep "RUC-T8" --reporter=line`.
**Arrêt si :** un test ou une garde fige l'ancienne phrase.
