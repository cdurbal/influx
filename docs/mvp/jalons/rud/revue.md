# RUD-R — revue groupée (`testeur` + `expert-cybersecurite`)
**Plage :** du commit d'ouverture du jalon à `HEAD` (après 08). **Lire :** fiche, annexe, `run.md`,
modèles A, S, M ; le diff de la plage (`git diff <ouverture>..HEAD -- apps/api packages supabase`).

## Pour `testeur`
- Chaque RUD-T01 à T14 existe, au niveau annoncé, et échoue sans le code (un cas négatif par lecture).
- Planchers : aucun baissé ; T1, T2, TM11, TM12, T14 relevés du nombre de cas ajoutés.
- Invariant 2 : aucune ligne `-` de champ de réponse dans `packages/contracts` hors `website` (07a).
- Invariant 3 et 14 : diff vide des composants, des écrans et des specs e2e hors 07a ; 0 s e2e.
- Chaque question RU-21 de `R06a` a une réponse (servie ou retirée) et, si servie, un test.

## Pour `expert-cybersecurite`
- Invariants 4 à 10 sur chaque route nouvelle : inventaire, rôle, refus par défaut, IDOR (autre compte,
  autre marque, autre créateur), énumération, plafond RG34.
- Journal : aucune lecture identifiée sans événement (RG40, `queue.*`) ; aucune donnée personnelle
  superflue dans les journaux (D60).
- Anonymat côté membre (P5, T1 sur la charge brute) ; page de marque : pas d'annuaire, pas d'adresse
  devinable, campagnes vues seulement ; site web absent de toute réponse créateur.
- Migration éventuelle : `REVOKE ALL`, porte relue, aucun `BYPASSRLS`.
- **I-4** : liste des commits qui exigent `security-reviewed:` (inventaire des droits, porte, `GRANT`,
  migration) ; attestation `security-reviewed: <date> covers <sha>…` préparée pour la clôture.

## Format
Rapport de 10 Ko au plus, dans l'annexe § Revue : `RUDT-n`, `RUDS-n`, gravité « bloquant », « jalon »,
« avant production », « plus tard ». Détail complet (fichier, ligne, scénario, correctif) pour les
seuls « bloquant » et « jalon », une ligne pour les autres. Chaque « bloquant » ou « jalon » devient une
ligne `fix-n` de `run.md`, à valider par le fondateur avant exécution.
