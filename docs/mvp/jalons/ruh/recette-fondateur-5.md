# RUH, recette du fondateur, retour 5 : largeur de la recherche de créateurs (2026-12-13)

Verbatim : « sur l'écran de recherche (https://web-staging-6c2e.up.railway.app/fr/createurs) il faut utiliser toute la
largeur disponible à droite (et rajouter une 4e colonne sur grand écran) il s'agit d'un écart assumé par rapport à la
maquette. »

## Lignes

- **R5a, fix (`dev-react-node`), web seul.** `/fr/createurs` et `/en/creators` (recherche d'une marque) :
  - le contenu (barre de filtres, grille, pagination) occupe toute la largeur à droite de la colonne de navigation, avec
    les seules marges de page ;
  - **4 colonnes de résultats dès 1 440 px** de fenêtre ; en dessous, la disposition d'aujourd'hui ne change pas (375 px
    compris) ;
  - l'état de chargement suit la même grille ; aucun défilement horizontal ; l'image et la carte gardent leur
    proportion ;
  - aucun autre écran ne change (sélections, profil, page de demande) ; jumeaux du backoffice figés (G8) : si la grille
    vit dans un fichier jumeau, la surcharge passe par les classes de l'écran ;
  - taille de page servie, API et base inchangées ; si la taille de page laisse une dernière rangée incomplète à 4
    colonnes, le signaler sans la changer.

**Écart à la maquette, assumé par le fondateur** (ordre ci-dessus) : l'inscrire en `06b` §7 pour l'écran de recherche.
Cet ordre vaut accord écrit pour ré-enregistrer les écarts visuels **de ce seul écran** (`app-deviations.ts`), pas
ceux d'E10.1 ni d'E05b.1.

## Contrôles communs

`pnpm check:fast` ; spec `brand-creator-search` (nombre de colonnes à 1 440 px et en dessous, rouge d'abord) ; axe 0 à
375 et 1 440 px ; tokens seuls ; planchers relevés, jamais baissés ; couple visuel de la recherche relancé.
