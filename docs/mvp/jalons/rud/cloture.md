# RUD-C — `docs(mvp): RUD closed, archived, reliquat recorded`
Grille `testeur`.
**Lire :** fiche ; annexe (critère, revue) ; `run.md` ; `21` §0 et §8 (ligne RUC, l. 150 environ, comme modèle).
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) dans l'annexe ;
- `pnpm check`, puis `pnpm test:e2e` (pile Supabase locale) : sorties et totaux dans `run.md` § Mesures
  de clôture ; budget e2e mesuré (attendu 0 s) ;
- migration éventuelle : « Migrate staging » vert et `staging` lu en lecture seule ;
- attestation `security-reviewed: <date> covers <sha>…` des commits I-4 si la revue est soldée ;
- `21` : ligne de clôture de RUD au §8, reliquat « avant production » et « plus tard » repris (une ligne
  par groupe), §0 et `lot3bis-plan.md` « Avancement » mis à jour (RUD ✅, RUE suivant) ;
- `CLAUDE.md` §9 : D93 parmi les tranchées qui cadrent le travail courant, si 00 l'a créée ;
- fiche et dossier déplacés dans `archives/jalons/` (`rud-fiche.md`, `rud/`), références mises à jour ;
  `lot3bis-plan.md` reste ouvert (RUE à RUL suivent).
**Ne pas toucher :** code.
**Prouver :** documentation seule ; le hook régénère `INDEX.md`.
**Arrêt si :** une case reste sans preuve ; un constat « bloquant » ou « jalon » reste ouvert.
