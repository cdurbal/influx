# RUH, recette du fondateur n° 2 : pastille et chiffres clés de l'aperçu (2026-12-12)

Ordre du fondateur (inchangé) : **la maquette est la vérité** ; en cas de doute que la maquette ne tranche pas, arrêt `fondateur` avec la question exacte.

## Constat

> Sur le prototype, l'avatar du profil n'est pas si gros. Respecte les proportions.

Élément visé dans l'application : `<span aria-hidden="true" class="inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-round bg-surface-active bg-pastille font-display text-sm font-extrabold tracking-heading text-text-primary">R4</span>` (pastille de l'alias, 3 rem).

## Constat 2 : chiffres clés, l'unité est répétée en grand (2026-12-12)

Captures du fondateur (hors dépôt) : `C:\Users\cdurb\AppData\Local\Temp\claude\debaf0d8a42fe0b4\7e58dfc7-a060-417b-b11c-eda815b894d1\images\1.png` (application, écart) et `...\images\2.png` (maquette, juste).

> En mode « après la mise en relation », tu répètes le wording « 1 000 000 abonnés » alors que « Abonnés » est déjà écrit. « publications en 30 jours » est en grand alors qu'il devrait être écrit en petit. Avant la mise en relation, il devrait y avoir quelque chose du style « publications par semaine », en petit, comme sur la maquette. De même « commentaires par publication » est écrit en gros alors qu'il est déjà écrit en petit. La maquette est la vérité.

Règle : **dans chaque case des chiffres clés, seul le chiffre (ou le mot du rythme, avant la mise en relation) est en grand ; le libellé est écrit une seule fois, en petit** (maquette : « 47 900 » / « abonnés » ; « 14 » / « publications en 30 jours » ; « 58 » / « commentaires par publication »). Pas de doublon grand + petit.
- Après la mise en relation (chiffres réels) : grand = « 1 000 000 », « 1 000 », « 1 000 » (chiffre seul, format de la langue) ; petit = « abonnés », « publications en 30 jours », « commentaires par publication ».
- Avant la mise en relation (tranches, sans chiffre exact) : grand = la tranche courte ou le mot de la maquette ; petit = le libellé de la maquette (rythme : « publications par semaine », comme la maquette ; recopier ses mots exacts). Vérifier aussi la première case (« Audience vérifiée / Instagram »).
- Le composant de ces cases est `KeyFigures` (jumeau backoffice figé pour la cellule vérifiée : ne pas modifier `apps/backoffice/src` ; si la correction l'exige, arrêt `ETAT: arret decision`). Mettre à jour les assertions de texte et le plancher si besoin, FR et EN.

## À faire (constat 1 : pastille)

- Dans `docs/audit-ux-ui/prototypes/proto-apercu.html`, relever la **taille réelle** de la pastille (largeur, hauteur, taille du texte, graisse, espacement, écart avec le texte « Profil <alias> ») et la comparer à `size-12` / `text-sm` actuels, à 375 et 1 440 px ; recopier les **proportions** de la maquette (pastille, texte des deux lettres, ligne « qui »), par jetons uniquement (pas de demi-pas Tailwind, rien en dur ; si la taille voulue n'a pas de jeton, `mt-(--size-…)`/variable existante, ou ajouter le jeton dans `packages/ui` et le justifier dans les tests de jetons du web ET du backoffice).
- Même contrôle pour la pastille du profil anonyme E02b (corps partagé `ProfileBody`) : une seule règle.
- Garder : pastille `aria-hidden` sans `title`, `role` ni `data-*`, même aspect pour tous les alias (S2).
- Mettre à jour les assertions de taille s'il y en a, et les captures de `state-board` si elles figent la taille.

## Contrôles

`pnpm check:fast`, specs `creator-preview` et `brand-creator-shortlists`, `pnpm --filter @influx/web build` puis `test:artifacts` (web **et** backoffice : le fichier de jetons est partagé).
