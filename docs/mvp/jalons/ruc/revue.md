# RUC-R — revue groupée
Rapport **10 Ko au plus** : détail complet (fichier, ligne, scénario, correctif) pour les seuls
constats **bloquant** et **jalon** ; **une ligne** pour « avant production » et « plus tard ». Plage :
du commit d'ouverture RUC à HEAD (`git log --oneline` borné). Constats : `RUCT-n` (testeur),
`RUCS-n` (sécurité). Non bloquant sur `main` ; exigé avant `production`.

## Pour `testeur`
Grille `testeur`. Skill : `test-strategy`.
**Lire :** fiche ; annexe § Tests, § Critère ; les tests livrés (`apps/backoffice/tests/`,
`apps/web/e2e/backoffice*.spec.ts`) ; `charter-data.ts` l. 485-530.
**Vérifier :**
- **G8 / `SHARED_CATALOGUE`** : 38 jumeaux `delivered` et identiques ; aucun `pending` sans report
  nommé ; cas négatif présent (un jumeau divergent échoue) ;
- aucun plancher baissé, aucune assertion retirée/assouplie ; garde modifiée nommée + cas négatif (TD1) ;
- **comportement serveur constant** : `git diff` vide sur `apps/api`, `supabase`, `packages/contracts`,
  `packages/domain`, et sur les services/journaux BO (C59, C62) ;
- cadre de décision : deux issues, motif avant décision, ouverture journalisée (RUC-T5) ;
- budget e2e : +20 s au plus pour le jalon (`R05` §7) ; éclats ≤ 7 min 30, job ≤ 8 min, relevés en CI ;
- axe 0 (RUC-AX), AN-1 à AN-4, aucune dépendance ajoutée (`package.json`, `pnpm-lock.yaml` intacts).

## Pour `expert-cybersecurite`
Grille `expert-cybersecurite`. Skill : `security-rgpd-audit`.
**Lire :** fiche (invariants 7, 10, 12) ; `03` I-4 ; `17b` §4.8-4.9 ; les commits 05, 06, 07.
**Vérifier :**
- **journal des lectures privilégiées** inchangé : ouverture d'écran de décision et lecture identifiée
  journalisées une seule fois, aucune route/service/`audit.*` touché (invariant 7) ;
- **vue identifiée** (D45, D46) : le violet et les identités n'existent que dans un contexte identifié ;
  aucune identité ne fuit par nom de carte, `alt`, initiales ou URL hors vue identifiée (RUC-T7) ;
- aucune donnée personnelle dans l'URL des files ni dans un journal superflu (`15` RG121, D60) ;
- **I-4** : un commit sur `audit.*`, une politique, un `GRANT`, `supabase/config.toml` ou un chemin de
  `SECURITY_PREFIXES` porte le marqueur `security-reviewed:` ; sinon « ok », aucune attestation requise ;
- aucun secret, aucune clé Supabase côté front ; FR seul, aucun EN ajouté (D36).

**Format de sortie :** `ReportFindings` si demandé par l'orchestrateur, sinon la table de `run.md`
(constat, verdict, sévérité) ; les lignes `fix-n` sont ajoutées par l'orchestrateur.
