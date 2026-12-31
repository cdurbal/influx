# SAE fix-3 — budget e2e du jalon (SAET-3), choix du fondateur
Grille `testeur`.
**Question au fondateur :** budget mesuré 20,5 s (E1 0,5 + E2 11,0 + E3 9,0) pour 20 s au plus (fiche, invariant 11), alors que les plafonds par fichier font 25 s (2 + 13 + 10). **A** : relever le total du jalon à 25 s. **B** : garder 20 s et réduire `SAE-E2`. Le choix est dans la note de la ligne F3 (`/jalon-run sae valider`) ; ni A ni B : `ETAT: arret fondateur`.
**Tranches :** `docs/mvp/jalons/sae/annexe.md#Tests` · `docs/mvp/jalons/sae/annexe.md#Revue` · `docs/mvp/jalons/sae-fiche.md#Invariants` · `apps/web/e2e/social-screens.spec.ts`
**Code :** A : `sae-fiche.md` (invariant 11), `sae/annexe.md` (§ Tests, puce « Budget E2E »). B : `e2e/social-screens.spec.ts` (ouvertures de page fusionnées, second passage « hub en anglais » du cas 1 retiré), même puce.
**Livrer :**
- A, commit `docs(mvp): raise the SAE e2e budget to 25 s` : invariant 11 et puce à 25 s, « accord fondateur <date> » ; rien d'autre.
- B, commit `test(e2e): trim the SAE social screens journey under the jalon budget` : couverture de `SAE-E2` au § Tests entière (`axe` FR/EN, trois états du bloc, quatre du panneau, clavier, titres) ; puce cohérente (plafonds par fichier, total de 20 s qui fait foi).
- B : mesurer d'abord, après F2 ; total déjà ≤ 20 s sur trois passes : la puce seule change, commit `docs(mvp): state the SAE e2e budget per file and in total`.
**Ne pas toucher :** autres parcours, attendus, planchers (`SAE-E2` ≥ 3 cas).
**Prouver :** B : trois passes des trois fichiers sociaux, rapports JSON copiés hors du dépôt, `sum-e2e-durations.ts` sur `SAE-E1` à `SAE-E3` ≤ 20 s ; code touché : `pnpm check:fast`.
**Arrêt si :** B ne tient 20 s qu'en retirant un état ou une langue de `SAE-E2` : `ETAT: arret decision`.
