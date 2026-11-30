# RUD-A — `docs(mvp): RUD arbitration, contracts`
Grille `architecte`. Skill : `supabase-schema` (portes, index).
**Lire :** fiche ; F0 dans `run.md` ; `R06a` l. 51-55 ; `R06b` §5 (l. 65-122) ; les §9 des fiches
citées en `R06a` l. 51 (lignes en fiche, § Lectures) ; `03` §3.2, §3.3, §3.5 (l. 233-748), P5, P7
(l. 890-1144) ; code : `C/` et `D/` nommés par la fiche, `supabase/migrations/0325`, `0328`, `0330`.
**Livrer :** `rud/modele-archi.md` qui tranche, par écrit, pour chacune des 21 questions RU-21 et
E04-Q10, E05-Q08, E05-Q10, E05b-Q1, Q2, Q13, E10-Q17, E16-Q10, E21-Q05 :
- **servie** : route (nouvelle ou étendue), champs ajoutés au schéma zod, rôle Postgres, porte SQL
  existante ou nouvelle, événement de journal (ou « sans lecture identifiée », motivé), plafond, index ;
- ou **retirée de l'écran** (phrase pour `R06a`) ;
- **commit** qui la livre (01 à 08) ; migrations nécessaires, numérotées `0335`+ ;
- RU-24, part technique : route de page de marque, aperçu par la marque (E10-Q17), aperçus internes
  au backoffice en lecture seule (E06-Q05, E17-Q03) ;
- RU-40 : chemins d'API des « Mes vérifications » et des échecs (E14, E21) ;
- RU-22 selon F0 : contrat et migration de la sélection jointe.
**Ne pas toucher :** code ; un seul `.md`.
**Prouver :** chaque ligne cite fichier et ligne ; aucune hypothèse laissée à 01-08.
**Arrêt si :** une lecture n'est possible qu'en retirant ou renommant un champ ; une lecture membre
exige un droit sur une couche identifiante.
