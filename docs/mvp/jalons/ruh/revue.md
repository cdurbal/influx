# RUH-R — revue groupée (`testeur` + `expert-cybersecurite`)
**Plage :** du commit d'ouverture du jalon à `HEAD` (après F1). **Lire :** fiche, annexe, `run.md`, modèles P, M, A,
B, S ; le diff de la plage (`git diff <ouverture>..HEAD -- apps packages`).

## Pour `testeur`
- Chaque identifiant de l'annexe § Tests existe au niveau annoncé et échoue sans le code ; table `CA` → test (E02,
  E02b, E09, E15).
- Invariants 12 et 15 : aucune assertion retirée ni assouplie (diff de `brand-creator-search.spec.ts`,
  `brand-creator-shortlists.spec.ts`, `creator-preview.spec.ts`, `creator-profile.spec.ts`,
  `backoffice-team-selection.spec.ts` ; remplacements listés dans les corps de commit, dont `data-selection-member` et
  `data-selection-toggle`) ; `data-*` présents ou renommés selon A ; planchers relevés.
- Invariant 16 : RUH-T6 (clavier seul) couvre filtres, carte, profil, ajout, note, demande ; focus rendu.
- Invariant 17 : couples N1 à N3 des 16 états ; `E03.7:profil` intact ; aucune tolérance ni masque changé ; aucune image.
- Invariant 18 : budget e2e mesuré par spec, corrigé du bruit ; éclats et job dans leurs bornes.
- `CreatorCardView`, `SelectionPanel`, `ShortlistsLink` et règles `TRANSITIONAL_COPIES` retirés ; aucun module en double ;
  C54, C55 avec leur planche.

## Pour `expert-cybersecurite`
- Invariants 2, 4 à 11 : diff vide des chemins serveur (hors ligne 10 selon F0 Q5 et ligne 11 selon A) ; RUH-T1
  (clés gelées) ; RUH-T2 (anonymat sur la charge rendue et le DOM : `alt`, titre, adresse, `data-*` ; RUBS-3) ; T1 et TM11 verts ; RUH-T3 (une
  lecture par alias, RG66 ; lectures d'images sous la borne de A ; `shortlistId`, jamais d'alias, CA39.5) ; RUH-T7 et
  T16 (aucun montant) ; RG59, RG63, RG104.
- Lignes 11, 12 (invariant 19) : migration relue (rôles, `SECURITY DEFINER`, `EXECUTE`, RLS) ; tout ou rien ; RG12
  au dépôt seulement (aucune audience examinée avant la propriété) ; T14 ; code au seul geste ; nom de fichier jamais
  lu ; journal de chaque demande ; RUH-T8, T9.
- Ligne 10 : aucune donnée de la marque (nom de liste, notes) ni du créateur hors fiche ; lecture de la fiche
  journalisée (RG40) ; aucune donnée personnelle de plus dans les journaux (D60).
- **I-4** : commits qui exigent `security-reviewed:` (liste de S) ; attestation `security-reviewed: <date> covers
  <sha>…` préparée pour la clôture.

## Format
Rapport de 10 Ko au plus, dans l'annexe § Revue : `RUHT-n`, `RUHS-n`, gravité « bloquant », « jalon », « avant
production », « plus tard ». Détail complet (fichier, ligne, scénario, correctif) pour les seuls « bloquant » et
« jalon », une ligne pour les autres. Chaque « bloquant » ou « jalon » devient une ligne `fix-n` de `run.md`, à
valider par le fondateur avant exécution.
