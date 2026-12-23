# Jalon L4C — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Ligne |
|---|---|---|---|
| TM3.1 | base + intégration | Deux prises simultanées : une seule passe ; l'autre reçoit 409 avec le nom du titulaire et l'heure | 01, 02 |
| TM3.2 | base | Un verrou à 30 min (valeur lue en table) redevient prenable ; `introduction.claim_expired` écrit | 01 |
| TM3.5 | base | `sla_due_at` et le délai affiché suivent `backoffice.sla_policies` modifiée en test | 01, 02 |
| TM3.6 | intégration | Refus sans motif ou d'une autre liste : refusé ; refusé, l'initiateur lit le message neutre, la partie visée rien | 03 |
| T15.2 à T15.5 | intégration | 429 sur la liste et l'ouverture, par compte et par adresse, journalisé avec le compte | 02 |
| L4C-M1 | base | RG35 : un agent détenteur d'un compte partie ne voit l'entrée ni en liste ni en compteur, ni par identifiant | 01 |
| L4C-M2 | base | Mesures RG107 sur un jeu daté : médiane, 9ᵉ décile, part hors délai, refus par motif, par agent et semaine | 01 |
| L4C-R1 | intégration | Deux acceptations : valider sans confirmation ⇒ `reveal_confirmation_required`, rien écrit ; sans R frais ⇒ 403 | 03 |
| L4C-R2 | intégration | Réattribution : motif typé exigé, `other` sans commentaire refusé, historique à deux lignes | 03 |
| L4C-L1 | intégration | Une ouverture = une ligne `introduction.reviewed` ; la liste n'en écrit aucune et ne sert aucun nom réel ni pseudo | 02 |
| L4C-E1 | e2e | Deux agents, une entrée : un seul décide ; délai affiché ; l'initiateur lit le refus motivé, l'autre partie rien | 07 |
| T16 | unitaire | Aucun champ de montant, tarif ou taux dans les schémas de réponse de L4C | 02, 03 |

Planchers : TM3.1, TM3.2, TM3.5, TM3.6 chacun nommé dans un titre ; T15 sur chaque route de liste et d'ouverture ;
aucun attendu antérieur affaibli (`matching-intro-claims`, `matching-intro-decisions`, `t2-rls-matrix`, `t4-roles`).
**Budget e2e : 20 s pour le jalon** (05 et 06 : un cas chacun ; 07 : le parcours à deux agents), mesuré par 07.

## Critère de fin
- [ ] Deux agents, une entrée : un seul décide — L4C-E1 vert, TM3.1 vert (sortie des deux suites).
- [ ] Délai affiché — capture FR et EN de la liste et de l'écran de décision ; TM3.5 vert.
- [ ] Refus motivé reçu par son seul auteur — L4C-E1 et TM3.6 verts ; e-mail : rendu en L4D (EC-L4B-1).
- [ ] Tableau de bord mesuré — L4C-M2 vert, capture.
- [ ] Script `staging` `--decide` : prise par deux agents, une décision, lecture par l'auteur ; sortie collée dans
      `run.md`.
- [ ] `pnpm check` puis `pnpm test:e2e` verts ; CI du dernier commit de code verte, éclats sous 7 min 30.

## Écarts, décisions ouvertes, risques
- **D78 contre `17b` §3.1 et `13` RG32, RG33 :** blocs « tarifs exacts », « tarif proposé », alerte « écart
  tarifaire » et colonne de fourchette retirés ; A le consigne (aucun tarif créateur n'existe en base).
- **Maquette :** aucune maquette de la décision d'une mise en relation ; référence = écrans 5, 16 et 4 validés (D109)
  plus `17b` §3.1. Si A juge qu'une maquette s'impose, A ajoute une ligne `fondateur` avant 04 : arrêt.
- **Alertes :** A1 à A3 seulement (A4 à A9 : L4D à L4J ; A10 : mesure au tableau de bord, alerte plus tard, à
  trancher par A) ; escalade administrateur à J+1 (D49) par le mécanisme existant des files, à confirmer par A.
- **Historique de bloc 2 et 3** (mises en relation ouvertes, affaires, refus, taux) : définitions fixées par A ; rien
  qui expose à la marque une donnée du créateur (`13` RG84).
- **E-mail de refus :** mis en file par `reject_introduction` (L4A) ; rendu L4D. L4C prouve la réception à l'écran.
- **Script `staging`** : exécution soumise aux règles de l'environnement qui lance la clôture (`CLAUDE.local.md`
  interdit `staging` sur le VPS de développement) ; à défaut, la case reste ouverte avec motif.
- **Risque D45 :** liste et dossier montrent aux agents deux identités non révélées : journal (invariant 5), RG35,
  débit (T15).

## Revue
(rempli par `/jalon-run` : L4CT-n, L4CS-n, L4CU-n, une ligne chacun)
