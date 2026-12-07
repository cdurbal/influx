# RUF-C — `docs(mvp): RUF closed, archived, reliquat recorded`
Grille `testeur`.
**Lire :** fiche ; annexe (critère, revue, § Extension RUF-X) ; `run.md` (notes de S-12) ; `21` §0 et §8 (ligne de clôture de
RUI, l. 309, comme modèle).
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) dans l'annexe ;
- `pnpm check`, puis `pnpm test:e2e` (pile Supabase locale) : totaux dans `run.md` § Mesures de clôture ; budget
  e2e mesuré par spec en CI contre la clôture de RUI (run 47510731311, étapes Playwright 337 s) ;
  `E2E_VISUAL=app` : couples et écarts ;
- table écran → commit → spec (E03.6 et E03.7 remplacées par l'aperçu « Mon profil », fix-12, D97) ; table `CA` → test ;
  table « aucun champ perdu » (champ → étape → test) ; liste des composants supprimés ;
- couples visuels du profil créateur et marque **aux trois moments** (assistant, aperçu, étape seule ; E10.1 à E10.7) rejoués
  après fix-11 à fix-13 : **deux passes `E2E_VISUAL=app`**, la seconde un autre jour (vaut aussi pour RUFT-7, fix-4) ;
  sélecteurs devenus caducs (E03.6, E03.7, `data-network-summary`) recalés dans `e2e/support/visual/couples.ts`, écarts nés de
  D97 accordés par cause, borne épinglée relevée et motivée ; ni image, ni tolérance, ni masque changés ; commit `test(web)`
  séparé, avant celui de clôture ;
- attestation I-4 (exigée par R) : corps du commit de clôture, lignes de l'annexe § Revue « À la clôture » mot pour mot,
  **étendues** aux commits de fix-11 à fix-13 qui touchent l'aperçu ou le shell : fix-12 (relu par S-12) ; fix-11 (shell) et
  fix-13 s'il touche l'un ou l'autre, après une relecture `expert-cybersecurite` du format de S-12, sinon listés « avant
  production » (D71) ; `packages/test-kit/scripts/check-security-review.ts` sur la plage du jalon : aucun commit sans marqueur ;
- même section : `modele-secu.md` §4 reformulé (RUFS-2) ;
- écarts : tous les `EC-RUF-*` (`Grep "EC-RUF-"`) listés dans `run.md` § Mesures de clôture ;
- `21` : ligne de clôture de RUF au §8 ; reliquat (RUF avant production, RUF plus tard), une ligne par groupe ;
  L2BT-4, L2BT-5, EC-L2C-15-1, RUBS-4, RUBS-5, `SaveStatus`, `ErrorNotice`, « à compléter », AP4, RUET-13 soldés ou
  reportés ; §0 et `lot3bis-plan.md` « Avancement » mis à jour (RUF ✅, RUG suivant) ;
- reliquat **« ouvert avant production », juriste (D34)** : textes `creatorProfile:networks.verif.requested` et
  `networks.verif.resume`, FR et EN ; logo du réseau près de « Compte vérifié » (certification par le réseau ?) ; LinkedIn
  (repli `Globe`, kit officiel après avis) ; taille des glyphes, 20 px contre 29 px minimum d'Instagram ; couleur (Meta noir
  ou blanc, Snapchat sans contour) ; mention « marques de leurs titulaires » en pages légales ; plus les textes neufs de
  fix-11 (relecture D48) ;
- `CLAUDE.md` §9 : D96 parmi les tranchées qui cadrent le travail courant, si 00 l'a créée ;
- fiche et dossier déplacés dans `archives/jalons/` (`ruf-fiche.md`, `ruf/`), références mises à jour ;
  `lot3bis-plan.md` reste ouvert (RUG, RUH, RUC… suivent).
**Ne pas toucher :** code de produit (les couples : commit `test(web)` séparé ci-dessus).
**Prouver :** documentation seule pour le commit de clôture ; le hook régénère `INDEX.md`.
**Arrêt si :** une case reste sans preuve ; un constat « bloquant » ou « jalon » reste ouvert (S-12 compris) ; un commit
de fix-11 à fix-13 touchant l'aperçu ou le shell n'a ni relecture ni ligne « avant production ».
- **Attestation I-4 définitive (S-12 et S-13, `expert-cybersecurite`, 2026-12-07 : 0 bloquant, aucun veto)** : les deux lignes du commit de
  clôture, mot pour mot, avec la date du jour de la clôture :
  `security-reviewed: <date>` puis
  `security-reviewed: <date> covers 7a228796 06f5f040 cf622b28 424bbff6 dac9f6ee 9d3b7efe eefe95ad 3d104f0f d71d8ad1`.
  Plus tard : RUFS-7 (`constructor` dans `NO_GLYPH` du test `network-icon.test.ts`, preuve seulement) ; avant production : RUFS-4
  (Apollo, D33), RUFS-8 (juriste D34 : marques, taille, LinkedIn, clés `networks.verif.*`).
- **Mesure à faire** : budget e2e cumulé en CI (≤ 357 s) sur le run vert du dernier push ; estimé ≈ 331 s par fix-8, non mesuré.
