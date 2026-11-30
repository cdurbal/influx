# RUC-A — `docs(mvp): RUC arbitration, architecture`
Grille `architecte`.
**Lire :** fiche ; `R02a` §0 (l. 7-20) ; `R02b` §3, §4 (l. 112-156) ; `17b` §1.7 (l. 264-304),
§7.1-7.3 ; `packages/test-kit/src/guards.ts` l. 1872-2020 ; `charter-data.ts` l. 485-530 ;
code : `MU` (modules membres), `B/bo-classes.ts`, `shell-classes.ts`, `B/components/ui/` (absent).
**Livrer :** `ruc/modele-archi.md` qui tranche, par écrit :
- **Mapping catalogue → commit** : pour chacune des 38 entrées de `SHARED_CATALOGUE`, la ligne RUC qui
  la livre (`delivered`), en couvrant l'écart EC-RUC-1 (badges C14-C17, C33, C38 absents des listes `08`).
- **Forme des jumeaux** (EC-RUC-2) : le `.tsx` reste identique au membre (G8) ; d'où vient la densité —
  jeton `-bo-` lu par le `*-classes` membre via `[data-theme]`, ou `*-classes` BO séparé ? Un seul choix.
- **Composants BO propres** : C53, C57 (shell), C58, C59, C60, C61, C62, C63, C67 — fichiers cibles,
  ce qui est R/E/N, ce qui est supprimé et dans quel commit (dernier appelant retiré).
- **Cadre unique C59** : comment fusionner `ClaimedEntryFrame`, `BrandReviewEntryScreen`,
  `VerificationEntryScreen` sans déplacer verrou, échéance figée (D81) ni journal ; effets sur les
  écrans RUJ/RUK non migrés (liste exacte, à accorder en F0 Q4).
- **RU-20** (08) : la garde sans `matchMedia`, la page déjà montée masquée, le jeton de seuil.
- **Gardes** : évolutions de `guards.ts`/`charter-data.ts` (G3, G8, `SHARED_CATALOGUE`), chacune avec
  cas négatif ; chemins `SECURITY_PREFIXES` éventuellement touchés (I-4).
**Ne pas toucher :** code applicatif ; un seul fichier `.md` livré.
**Prouver :** le modèle cite fichier et ligne ; aucune hypothèse non tranchée ne reste pour 01-08.
**Arrêt si :** F0 Q4 (effets écrans non migrés) non accordée ; un jumeau ne peut rester identique.
