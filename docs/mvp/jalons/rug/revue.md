# RUG-R — revue groupée (`testeur` + `expert-cybersecurite`)
**Plage :** du commit d'ouverture du jalon à `HEAD` (après F1). **Lire :** fiche, annexe, `run.md`, modèles P, A, B,
S ; le diff de la plage (`git diff <ouverture>..HEAD -- apps packages`).

## Pour `testeur`
- Chaque identifiant de l'annexe § Tests existe au niveau annoncé et échoue sans le code ; table `CA` → test (E07,
  E12, E18, E08).
- Invariant 4 : RUG-T2 couvre chaque champ modifiable du `PATCH` de campagne ; « À préserver » des six fiches soldés
  ligne à ligne.
- Invariants 12 et 15 : aucune assertion retirée ni assouplie (diff de `brand-campaign.spec.ts`,
  `brand-campaign-states.spec.ts`, `creator-campaigns.spec.ts`, `member-shell.spec.ts` ; remplacements listés dans les
  corps de commit) ; `data-*` présents ou renommés selon A ; planchers relevés ; envoi possible à chaque commit.
- Invariant 17 : couples N1 à N3 des 21 états ; aucune tolérance ni masque changé ; aucune image.
- Invariant 18 : budget e2e mesuré par spec, corrigé du bruit ; éclats et job dans leurs bornes.
- X1 à comportement constant ; anciens composants et règles `TRANSITIONAL_COPIES` retirés ; aucun module en double.

## Pour `expert-cybersecurite`
- Invariants 2, 5 à 10 : diff vide des chemins serveur (hors exceptions de F0) ; RUG-T1 (clés gelées) ; RUG-T3
  (appels et charges inchangés, format décoché non envoyé, RG85) ; RUG-T6 (CA2-bis ; champs internes absents de la vue
  créateur, RUBS-4) ; RUG-T7 et T16 (aucun montant côté créateur) ; RG24, RG81, RG102 ; commercial sans nom ; site et
  nom de fichier jamais montrés.
- Exception `packages/domain` (si F0 Q8) : table étape par champ seule, ordre servi inchangé ; RUBS-5 ; aucune donnée
  personnelle de plus dans les journaux (D60).
- **D99** (fix-5 à fix-12) : retrait (porte, politiques, registre, file 7, export) ; photos (ré-encodage, R2 : compartiment `portfolio`
  réutilisé, clé `campaign/…` générée sans collision ni compte ni campagne, instantané, lecture créateur au régime du logo, lecture de l'agent journalisée, T14, D60, aucun montant).
- **I-4** : commits qui exigent `security-reviewed:` (liste de S, plus fix-5, fix-7, fix-9) ; attestation
  `security-reviewed: <date> covers <sha>…` préparée pour la clôture.

## Format
Rapport de 10 Ko au plus, dans l'annexe § Revue : `RUGT-n`, `RUGS-n`, gravité « bloquant », « jalon », « avant
production », « plus tard ». Détail complet (fichier, ligne, scénario, correctif) pour les seuls « bloquant » et
« jalon », une ligne pour les autres. Chaque « bloquant » ou « jalon » devient une ligne `fix-n` de `run.md`, à
valider par le fondateur avant exécution.
