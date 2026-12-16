# Audience de tous les réseaux : arbitrage d'anonymat — `expert-matching`

Réponse au point B5 de `ux-audience-carousel.md` (2026-12-15). Décision du fondateur : le profil ouvert par une marque et
l'aperçu du créateur servent l'audience (pays, âges, genre, en tranches) de **chaque** ligne de réseau. Elle rouvre
EC-L2D-9 et EC-RUD-9 (`archives/jalons/rud/modele-archi.md` l. 79). Aucun code ici ; validation : `product-owner`.

**Verdict : GO sous conditions (C1 à C7).** Le risque marginal de ré-identification est **faible** : les dimensions
qu'on peut observer publiquement sont déjà servies pour chaque ligne ; celles qu'on ajoute sont privées sur les réseaux.
Aucun seuil neuf n'est nécessaire.

## 1. Risque de ré-identification

| Donnée | Déjà en couche A, par ligne | Ajoutée par ligne | Observable hors INFLUXX |
|---|---|---|---|
| Réseau, abonnés (5 tranches), portée, rythme, commentaires, date des chiffres, badges datés | oui (`0345` l. 98-126) | — | **oui** (compte public) |
| Pays principal + part (3 tranches), 4 autres pays au plus ≥ 10 % (3 tranches), âges (4 × 3 tranches), genre (3 valeurs) | principal seul | **oui** | **non** : statistiques privées du réseau, seulement estimées par des outils payants (bruit souvent supérieur à la largeur d'une tranche) |

- **Croisement entre réseaux.** Le lien « même créateur sur Instagram, TikTok, YouTube » est **déjà servi** par
  « Réseaux » (ensemble des réseaux × tranche d'abonnés × rythme × commentaires), et le plus souvent public (lien en
  bio). C'est déjà le quasi-identifiant le plus fort. L'audience par ligne n'ajoute qu'une **empreinte de
  confirmation**, et seulement pour un attaquant équipé d'un estimateur. Elle ne crée aucun oracle tant qu'aucune
  facette ne la lit (C4). Collecte en masse : bornée par le plafond de 60 profils ouverts par jour et par le journal
  (`10` l. 736, RG68).
- **Cas où l'empreinte pèse plus** (risque résiduel, aucun seuil proposé) : (a) pays principal différent d'une ligne à
  l'autre (Instagram FR, YouTube US), (b) pays d'audience rare, (c) tranches `macro` ou `mega` sur un réseau rare
  (Twitch, Pinterest, LinkedIn, Threads). Pour (c), le créateur est **déjà** quasi identifiable par ses seules tranches
  d'abonnés et sa thématique : ce risque, accepté au Lot 2, n'augmente pas sensiblement.
- **Pas de reconstitution arithmétique** : chaque ligne est une population distincte, sans somme commune. Une part
  masquée (< 10 %) d'une ligne ne se déduit pas des autres lignes, **à condition** de ne servir ni reliquat ni agrégat
  (C1).
- **Différence dans le temps** : en rouvrant le profil, on peut voir une tranche franchir une borne. Ce risque existe
  déjà pour le principal ; il est inchangé et accepté.
- **Petite communauté** : ce n'est pas un risque d'identification (la population externe des petits comptes est
  immense). Sous les seuils de RG58, les tiers restent agrégés (RG62). **Aucun plancher de communauté** n'est retenu.

## 2. Règles de dérivation (par ligne servie)

- **D1. RG58 telle quelle, par les trois fonctions existantes** : `main_audience_share_band`, `audience_share_band`
  (< 10 % : null, donc non servie), `audience_gender_band` (`0218` l. 86-139). Aucune fonction de tranche neuve, aucun
  arrondi (un arrondi est une valeur exacte déguisée).
- **D2. Nombre de pays : 5 au plus par ligne**, déjà garanti par `creator_audience_countries_slot` (0 à 4, `0217`
  l. 327) et RG56. Pas de plafond neuf.
- **D3. Prédicat de service identique à celui de la ligne** : une ligne non listée d'un profil publié
  (`listed_at` nul) ne sert pas son audience (`0345` l. 129). Suppression de la ligne : cascade.
- **D4. Audience portée dans l'objet de la ligne** (B3) : ni `lineKey`, ni `social_account_id`, ni clé de jointure.
  Deux lignes d'un même réseau sont possibles (aucune contrainte d'unicité `(account_id, network_code)` dans `0217`) :
  `expert-ux` ne doit pas indexer les diapositives par le seul code du réseau.
- **D5. Le principal reste la source unique des champs du créateur** (`main_audience_*`, `audience_bands`) ; sa
  diapositive leur est **identique** (cohérence testée).
- **D6. Aucun champ dérivé entre lignes** : ni audience « tous réseaux », ni reliquat « autres » calculé, ni moyenne.

## 3. Extension de `t1-anonymisation` (et des tests de dérivation)

Jeu de données : un créateur à 3 lignes (Instagram principal, TikTok, YouTube) avec des parts distinctives sur chaque
ligne. Ces parts sont ajoutées aux marqueurs et aux valeurs exactes, pour que **tous** les balayages existants (T1.1,
T1.4, T1.6, C-1, T1-W) les couvrent.

1. **AC-1** Profil ouvert par une marque : aucune part exacte d'aucune ligne, à aucune profondeur (`exactFiguresIn`),
   y compris sous la forme « 72 % ».
2. **AC-2** Bornes, ligne secondaire : 9 % → pays absent de tout le corps (code propre à cette ligne) ; 10 → `10_25` ;
   25 et 50 → `25_50` ; 51 → `gt_50` ; genre 59/41 → `mixed`, 60 → `female_majority` ; part principale 79 → `50_80`,
   80 → `ge_80`.
3. **AC-3** Schéma strict : l'objet d'audience d'une ligne n'a que `mainCountry`, `mainShareBand`, `genderBand`,
   `bands[]` ; aucune clé `lineKey`, `socialAccountId`, `share`, `sharePercent`, `percent`, ni aucune clé de RG48.
4. **AC-4** Ligne non listée d'un profil publié : audience absente ; présente après la mise en liste.
5. **AC-5** Diapositive du principal identique aux champs du créateur ; une ligne sans valeur servie → `audience: null`.
6. **AC-6** Cartes de recherche, listes de sélection et résumés : **aucune** audience par ligne (C3) ; une recherche F6
   sur le seul pays principal d'une ligne secondaire ne fait pas ressortir le créateur, et les raisons sont inchangées
   (C4).
7. **AC-7** Droits : nouvel objet sans `GRANT` à `influx_advertiser` ; fonction de dérivation sans `EXECUTE` pour
   personne ; tables `creator_audience_*` toujours sans droit annonceur.
8. **AC-8** Dérivation : modifier une ligne secondaire ne rederive que ses tranches ; changer de principal déplace les
   champs du créateur, et les lignes restent cohérentes ; deux lignes du même réseau restent distinctes, sans clé.
9. **AC-9** Aperçu (RG104) : l'onglet « avant » est égal, ligne à ligne, à ce que la marque reçoit ; les parts exactes de
   l'onglet « après » ne sont servies qu'au propriétaire ; une marque n'y accède pas (T1.6).
10. **AC-10** Journaux (C-1, D60) : aucune part exacte d'une ligne secondaire dans pino, `ops` ni `audit`.
11. **AC-W** Témoin : une route qui ajoute `sharePercent` sur une ligne secondaire fait échouer le balayage.

Migration incluse : toute la suite base (D76).

## 4. Conditions du GO

- **C1** D1 à D6 appliquées.
- **C2** Mêmes objets et mêmes droits que `creator_public_audience` (P5, trois lignes de défense).
- **C3** Seulement sur le **profil ouvert** et sur l'**aperçu**, jamais sur la carte ni dans les listes. Il y a un
  précédent : la région (L3F-03). `product-owner` amende RG50 en conséquence.
- **C4** Aucune facette, aucun tri, aucune raison, aucune alerte, aucun pré-remplissage ne lit une ligne secondaire.
  F6 reste sur le principal ; F7, F9 et F10 restent fermées. Toute ouverture future demande sa propre revue
  (oracle k).
- **C5** Fidélité : la diapositive d'une ligne ne laisse jamais croire que son audience est vérifiée parce que le
  principal l'est (RG63 par ligne ; `expert-ux`, `product-owner`).
- **C6** AC-1 à AC-W verts, en local puis en CI.
- **C7** Information des créateurs : l'audience de tous leurs réseaux est désormais visible sous forme anonymisée
  (A12). Textes revus par `expert-conformite-rgpd` au Lot 6.

**À relire par `expert-cybersecurite`** (veto sur `production` seulement, D71 ; marqueur I-4 sur les commits) :
migration (objet, `GRANT`, fonction `SECURITY DEFINER` appartenant à `influx_identity_definer`, `search_path` vide,
déclencheurs par ligne, prédicat `listed_at`, cascade) ; `creator_layer_a()` et `search.open_creator_profile()` ;
`search_creators` inchangé ; schémas zod stricts et absence de clé de ligne ; route de l'aperçu (égalité RG104,
parts exactes réservées au propriétaire) ; résultats AC-1 à AC-W ; adéquation du plafond de 60 profils par jour avec
un profil plus riche ; acceptation écrite du risque résiduel du §1 (a, b, c).

**Mesure** : part des demandes de mise en relation émises après consultation d'une diapositive autre que le principal
(utilité) ; alertes AL21 et RG68 avant et après la mise en service (contournement).
