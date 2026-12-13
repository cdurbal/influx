# RUH, recette du fondateur, retour 7 : images absentes de l'aperçu avant validation (2026-12-13)

Verbatim :
1. « j'ai noté une autre anomalie. Lorsque je m'inscris en tant que créateur et que je l'envoie pour validation les
   images n'apparaissent pas dans l'aperçu tant qu'elles ne sont pas validées. »
2. « Je valide une mention "en examen" sur les images (ou autre wording). »

## Lignes

- **R7a, fix (`dev-react-node`).**
  - **Diagnostiquer d'abord** : quel aperçu (« Mon profil » avant validation, puis après l'envoi d'un profil neuf),
    quelle lecture d'API, quelle politique ou quel filtre retient les images en attente. Écrire la cause dans le corps
    du commit. La reproduire par un test rouge avant de corriger.
  - **Attendu** : le créateur voit **ses propres** images dans **son** aperçu dès l'envoi, et avant l'envoi si elles
    sont déposées. Même règle pour une image ajoutée à un profil déjà publié, si la cause est la même.
  - **Mention** : chaque image en attente de validation porte un badge court (2 mots au plus, icône et mots), avec le
    terme déjà employé par l'application pour cet état (« En examen » ou « En relecture » selon ce que sert le
    modèle), FR et EN, sans parenthèses ; détail en infobulle seulement si une phrase existante le permet. Une image
    refusée garde son traitement actuel.
  - **Invariants, non négociables** : une image non validée n'est servie à **personne d'autre** que son propriétaire
    (et aux agents au backoffice, comme aujourd'hui) : ni marque, ni recherche, ni page anonyme (D45, D46) ; adresse
    signée ou route du propriétaire comme pour les lectures existantes, jamais d'objet rendu public ; RLS et droits non
    élargis ; rien dans les journaux (D60). Un test prouve qu'un autre membre ne la lit pas.
  - Jumeaux du backoffice figés (G8). **Arrêt si** la correction exige d'affaiblir une politique de lecture, de publier
    un objet avant validation, ou contredit une règle écrite sur la modération.
  - La marque : si son aperçu a le même défaut (logo, photos), le **signaler** sans le corriger ici.

## Contrôles communs

`pnpm check:fast` ; base touchée : `test:db` (toute la suite base si migration ou RLS) ; spec e2e du profil créateur ;
tokens seuls ; FR et EN dans le même commit et `ruh/textes.md` ; planchers relevés, jamais baissés.
