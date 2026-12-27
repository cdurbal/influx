# L4H-fix-5 — `docs(mvp): agent block and lift carried to Lot 5`
Constat : L4HU-J3 (annexe § Revue : proposition et motif, validés par le fondateur). Aucun code.
**Tranches :** `docs/mvp/jalons/l4h/ux.md:42-48` · `docs/mvp/jalons/l4h/modele.md#6.` · `docs/mvp/jalons/l4h/modele.md#8.` · `docs/mvp/jalons/l4h/cloture.md`
**Livrer :**
- annexe § Écarts, une puce `L4HU-J3` : « Blocage posé et levé par un agent depuis le fil : routes `POST /v1/bo/conversations/:id/block` et `…/block/lift` (`modele.md` §8, non livrées), gestes d'en-tête du fil agent, motifs `influx` et `lift_reason_code` ; portes 0440 prêtes (L4H-T3) ; d'ici là, un blocage `influx` n'est levable par personne dans l'application. Échéance : Lot 5. » ;
- `cloture.md` étape 4 : cette puce reportée au §8 de `21`, mot pour mot, échéance « Lot 5 ».
**Ne pas toucher :** code, `modele.md`, `lot4-plan.md`, `21`.
**Prouver :** documentation seule, rien à rejouer.
**Arrêt si :** le motif écrit au § Revue ne tient plus (une route backoffice de blocage existe déjà).
