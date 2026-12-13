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

- **R7b, fix (`dev-react-node`), demandé par le fondateur le 2026-12-13** (verbatim : « oui, corrige aussi l'aperçu de
  la marque »). Même défaut côté marque, signalé par R7a : `use-brand-preview` écarte le logo en attente, et
  `/fr/compte/profil/apercu` reçoit `brand: null` tant que le profil n'est pas publié.
  - **Attendu** : la marque voit **sa propre** page, logo et visuels compris, dès l'envoi et avant validation, avec la
    mise en page de R4e (la maquette) ; ce qui est en attente porte le même badge qu'en R7a (« En modération »), avec
    la phrase existante en infobulle, FR et EN.
  - **Invariants** : ceux de R7a, sans exception. Un créateur ne voit rien de plus avant la validation ; aucune
    valeur non validée n'est servie à un autre membre ; aucun objet publié, aucune politique élargie ; aucun jumeau.
    Un test prouve qu'un créateur ne lit pas la page ni le logo en attente. La lecture propre à la marque passe par ses
    routes existantes ; si une clé ou une route additive est indispensable, elle est réservée au propriétaire, écrite
    au corps du commit, et la base touchée est testée. **Arrêt si** une règle de modération ou d'anonymat s'y oppose.

- **R6f, fix, test rouge avant push.** `apps/web/e2e/verification-creator.spec.ts` (RUH-T9, autour de la ligne 1027) est
  rouge en local, identique sans les modifications d'écran de R6d : il vient de R6c ou de R7a (non poussés ; CI verte
  sur `51f1d417`). Cause probable à vérifier, pas acquise : « Envoyer mon profil » ignoré tant que la vérification
  charge (`CreatorMyProfile.tsx`, `verification.phase !== "loading"`). Diagnostiquer, corriger à la source (un bouton
  qui ignore un clic est un défaut du produit, pas du test) ; aucune assertion assouplie, aucune attente arbitraire.

- **R7c, fix (`dev-react-node`), demandé par le fondateur le 2026-12-13** (verbatim : « oui, affiche aussi les textes en
  attente dans l'aperçu de la marque »). Lève `EC-RUH-R7b-2`.
  - **Attendu** : sur une marque **publiée**, l'aperçu montre les valeurs **proposées** en attente de validation (nom,
    présentation, accroche, secteur, et tout autre champ public du profil que la page affiche), à leur place dans la
    page, chacune marquée « En modération » comme le logo en R7b, sans répéter la même infobulle inutilement. Un champ
    retiré en attente se voit comme retiré. Sans révision en attente, la page est inchangée.
  - **Invariants** : ceux de R7a et R7b. Champs publics seuls (ni site, ni contact, ni adresse de connexion) ; la page
    lue par un créateur garde les valeurs validées, prouvé par un test ; aucune politique élargie, aucun jumeau. La
    lecture propre à la marque passe par ses routes existantes ; une clé additive n'est permise que si elle est
    réservée au propriétaire et écrite au corps du commit. La garde de `brand-recap.test.ts` posée par R7b reste vraie
    ou est remplacée par une aussi forte.

## Contrôles communs

`pnpm check:fast` ; base touchée : `test:db` (toute la suite base si migration ou RLS) ; spec e2e du profil créateur ;
tokens seuls ; FR et EN dans le même commit et `ruh/textes.md` ; planchers relevés, jamais baissés.
