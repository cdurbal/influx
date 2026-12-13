# RUH-C — `docs(mvp): RUH closed, archived, reliquat recorded`
Grille `testeur`.
**Lire :** fiche ; annexe (critère, revue) ; `run.md` ; `21` §0 et §8 (ligne de clôture de RUG, modèle ; l. 270, 320) ;
`lot3bis-plan.md` l. 7, 33.
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) dans l'annexe ;
- `pnpm check`, puis `pnpm test:e2e` (pile Supabase locale) : totaux dans `run.md` § Mesures de clôture ; budget e2e
  par spec en CI contre le run de clôture de RUG, corrigé du bruit ; `E2E_VISUAL=app` à deux passes : couples, écarts
  (selon F1 Q8) ;
- tables écran → commit → spec et `CA` → test (RUHT-6, ci-dessous) ; composants supprimés ; tous les `EC-RUH-*` ;
- attestation I-4 : corps du commit de clôture, bloc § I-4 ci-dessous mot pour mot ;
  `packages/test-kit/scripts/check-security-review.ts` sur la plage du jalon : aucun commit sans marqueur ;
- `21` : ligne de clôture de RUH au §8 ; reliquat (RUH avant production, RUH plus tard), une ligne par groupe ; RUB U-8,
  U-11 (halo C68), RUBS-3, sélection jointe au backoffice (F0 Q5), aperçu de marque (F0 Q7) soldés ou reportés ; §0 et
  `lot3bis-plan.md` « Avancement » (RUH ✅, RUC suivant) ;
- `CLAUDE.md` §9 : D100 parmi les tranchées qui cadrent le travail courant, si 00 l'a créée ;
- fiche et dossier déplacés dans `archives/jalons/` (`ruh-fiche.md`, `ruh/`), références mises à jour ;
  `lot3bis-plan.md` reste ouvert (RUC, RUJ, RUK, RUL suivent).
**Ne pas toucher :** code de produit (un recalage de couples ou un identifiant ajouté à un titre de test : commit
`test(web)` séparé, avant celui de clôture).
**Prouver :** documentation seule pour le commit de clôture ; le hook régénère `INDEX.md`.
**Arrêt si :** une case reste sans preuve ; un constat « bloquant » ou « jalon » reste ouvert ; une ligne `fix-n` reste
`à valider` ; un commit signalé par S ou par la revue n'a pas de marqueur.

**Constats de la revue soldés ici (annexe § Revue, 2026-12-12).**
- **RUHT-6, table `CA` → test** dans `ruh/tables.md` (modèle : `archives/jalons/rug/tables.md` §2) : chaque `CA` d'E02,
  E02b, E09, E15 et chaque identifiant de l'annexe § Tests face au test qui le nomme ; 24 identifiants sur 50 sans trace
  littérale à la revue (dont `E02b.1-T08`, `T09`, `E09.2-T06` à `T08`, `E09.3-T03`, `T04`, `E02.1-T11`, `RUH-T4`,
  `RUH-T7`) : identifiant ajouté au titre du test qui le prouve, ou trou nommé au reliquat (avant production sans preuve,
  plus tard sans identifiant) ;
- **RUHT-7, règles remplacées par l'ordre du fondateur** (R1, `e95befa5`) : amender `07` RG49 (source non affichée avant
  la révélation), `08` RG10 (phrase en infobulle), `ruh/modele-matching.md` §7 (ordre), D102 (ci-dessous) et `21` §8 ;
  ligne au reliquat pour `expert-conformite-rgpd` (Lot 6) : le caractère « déclaré » des chiffres n'est plus affiché
  avant la mise en relation ;
- **D102 « nom daté »** : `decisions.md` l. 115, `decisions-detail.md` § D102 (1), `21` §8 l. 270 : l'icône « Profil
  vérifié » ne porte plus la date dans son nom ; badges de deux mots, date en infobulle (R1) ; la ligne 270 dit la revue
  faite (RUHS-1 à RUHS-3) ;
- **RUHS-3**, gardé dans la porte de `production` de `21` §8, à `expert-conformite-rgpd` et au juriste (D34) : mois servi
  aux marques dans l'information des créateurs (S2 §5, Lot 6) ; phrase RG10 en infobulle ; `ownership.affirm.not.authenticity`
  absent de la page de marque ; icône « Profil vérifié » face à `08` RG13 ; RUHS-1 au reliquat si `fix-7` est ignoré ;
- **`21` §8 l. 320** : « F0 en attente » est périmé ; la ligne d'ouverture devient la ligne de clôture (F0 « oui à tout »
  du 2026-12-10, réponse F1, fix faits ou ignorés, attestation, mesures) ;
- **EC** : une ligne chacun dans l'annexe, relevés des corps de commit (`git log <ouverture>..HEAD --format=%B`) et de
  `ruh/*.md` : `EC-RUH-01-1` à `-7`, `-02-1`, `-03-1` à `-4`, `-04-1`, `-05-1` à `-3`, `-06-1` à `-3`, `-07-1` à `-5`,
  `-08-1` à `-4`, `-09-1` à `-4`, `-12-1` à `-4`, `-A-1` à `-3`, `-A2-1`, `-B-1`, `-R2-1`, `EC-37`, ceux des fix ;
- **budget e2e** : +17 s mesurées en CI à la revue pour +29 s ; ajouter `fix-3`, `fix-4`, `fix-6` et re-mesurer.

**I-4 (revue R, `expert-cybersecurite`, 2026-12-12 : 0 bloquant, aucun veto).** Commits à attester : 02 `e3e955fc`, 03
`a21300a0`, 04 `cdfd543c`, 05 `25d9f3ee`, 06 `6e84b64c`, 07 `1d5261b5`, 08 `41817c9a`, 09 `72bc1ae1`, 09c `088fd60e`,
09b `0beaddd6`, 10 `5534f5fb`, 11 `ac75af56`, 12 `e230d93d`, R1 `e95befa5` ; hors plage, revue sensible faite :
`9c4e4d21` (renommage INFLUXX ; à retirer si le fondateur préfère une revue à part). `fix-7` (si validé) : I-4 dû, son SHA
ajouté seulement après sa relecture par `expert-cybersecurite`. Corps du commit C, mot pour mot :
```
security-reviewed: 2026-12-12
security-reviewed: 2026-12-12 covers e3e955fc a21300a0 cdfd543c 25d9f3ee 6e84b64c 1d5261b5 41817c9a 72bc1ae1 088fd60e 0beaddd6 5534f5fb ac75af56 e230d93d e95befa5 9c4e4d21
```
