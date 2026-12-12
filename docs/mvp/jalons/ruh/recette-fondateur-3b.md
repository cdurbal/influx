# RUH, recette du fondateur n° 3 (suite) : carrousel des miniatures et changement de langue (2026-12-12)

Même ordre permanent que `recette-fondateur-3.md` (la maquette est la vérité ; concision ; jumeaux du backoffice figés : `apps/backoffice/src` sans diff, G8).

## Constat A : changement de langue sur un profil (section R3g)

> Si je suis sur `https://web-staging-6c2e.up.railway.app/en/creators/profile/KC8MFQ` et que je change de langue, j'arrive sur `https://web-staging-6c2e.up.railway.app/en/createurs/profil/[id]` : « Cette page n'existe pas ou ne vous est pas accessible ».

Lecture : le sélecteur de langue traduit le chemin (`/creators/profile/…` vers `/createurs/profil/…`) mais **perd le paramètre dynamique** : le littéral `[id]` reste dans l'adresse, et la langue de l'adresse ne change pas (reste `/en/`).

À faire :
- Trouver le sélecteur de langue des espaces connectés et de la vitrine (`Grep` `useRouter`, `usePathname`, `router.replace`, `locale:` dans `apps/web/src`) et la table de chemins localisés de next-intl (`pathnames`, `defineRouting`) : le changement de langue doit rappeler `router.replace({ pathname, params }, { locale })` avec **les paramètres de la route courante** (`useParams`) **et la chaîne de requête** (`?page=`, `?step=`, `?F1=`…), sur **toutes** les routes à segment dynamique (profil créateur `[id]`, profil anonyme, sélections, campagnes, fiches de la marque, etc.).
- Balayer toutes les routes à segment dynamique de `apps/web/src/app/[locale]` : pour chacune, EN vers FR et FR vers EN doivent atterrir sur la même ressource. Une seule règle, pas de cas par écran.
- Test e2e (greffé sur une spec existante, sans cas neuf si possible) : sur un profil en `/en/…`, appui sur la langue, URL finale sans `[` ni `]`, même alias de profil, langue du texte changée ; idem de FR vers EN ; une route avec requête (`?page=2` de la recherche).
- Aucune clé de texte neuve.

## Constat B : carrousel des miniatures (section R3f)

Le fondateur maintient (2026-12-12) que le défilement des visuels ne marche pas sur les miniatures de la recherche : **les flèches gauche et droite n'apparaissent pas** au survol.

Diagnostic (lecture seule, reproduit dans Chromium avec la CSS compilée) : CSS, version de `staging` et chargement des visuels sont hors de cause. **Cause probable** : `PhotoCard.tsx:190` donne à chaque visuel la clé `${index}-${item.src}` ; quand l'image arrive (fond d'attente puis `data:`), React remplace le nœud, mais `use-slide-in-view.ts:13-33` ne relance son observateur que si `count` change : il surveille des nœuds détachés, `current` reste à 0, la flèche gauche reste `disabled` donc `disabled:invisible` (`PhotoCard.tsx:199`, `photo-card-classes.ts:128`), et la droite rappelle `show(1)` sans fin (piste bloquée au 2e visuel, points figés). La planche d'états ne le voit pas (ses images ne changent jamais de source). Hypothèse 2 si même la flèche de droite n'apparaît jamais : navigateur en `hover: none` (écran tactile) ; correctif `any-hover` ; à demander au fondateur de lire `matchMedia('(hover: hover)').matches` dans sa console.

Correctif minimal : `key={index}` à `PhotoCard.tsx:190` et pour les points à `:225` (la racine reste une `div`, le nœud est gardé, un visuel retiré change `count` et relance l'observateur), ou un `MutationObserver` dans `use-slide-in-view.ts`. **`member/ui/` est un jumeau figé** : exception écrite requise (arrêt `fondateur` posé ; ligne R3f `à valider`). Vérifier si la mosaïque du profil (C34) partage l'observateur et le même défaut. Test e2e à greffer sur `brand-creator-search.spec.ts` (~l.619) : attendre que le 1er `img` ait une source `data:image/` autre que le gif d'attente ; `track.hover()` ; `[data-photo-arrow="next"]` opacity 1 et visible ; clic ; 2e `img` chargé ; point courant à l'index 1 ; `previous` actif et, après un nouveau `track.hover()`, opacity 1 (rouge aujourd'hui).

## Constat B bis : flèches du carrousel absentes sur le poste du fondateur (R3h, R3i, R3j)

Le correctif R3f (`9021a5c1`) est servi par staging mais n'est pas la cause du retour du fondateur. Diagnostic en lecture seule (2026-12-12), mesuré sur staging : le poste du fondateur (Surface tactile, Brave) déclare `(hover: none)`, `(any-hover: none)`, `(pointer: coarse)`, même à la souris. Chromium headless de la CI déclare toujours `hover: hover`, donc l'e2e ne peut pas voir ce cas.

- `photo-card-classes.ts:128` : `[@media(hover:none)]:hidden` met les flèches en `display: none`.
- Le `group-hover` de Tailwind v4 est enveloppé dans `@media (hover: hover)` : la règle compilée `not-group-hover/photo:not-focus-visible:opacity-0` laisse l'opacité à 0 hors survol déclaré. Sur ce poste, tous les `hover:` Tailwind de l'application sont inertes.
- Le reste est sain : `disabled` juste, `pointer-events` auto, rien ne recouvre les flèches, molette et glissement défilent, le clic sur la flèche ne navigue pas.

Décisions du fondateur (2026-12-12) : (1) flèches révélées par le survol réel sans média query, un seul fichier `photo-card-classes.ts` et son jumeau backoffice, ajoutés à l'exception déjà accordée pour R3f ; (2) traiter aussi le survol global de l'application.

**R3h (carrousel)** : remplacer au `photo-card-classes.ts:128` la classe des flèches par `opacity-0 [:hover>&]:opacity-100 focus-visible:opacity-100 disabled:invisible` (les flèches sont enfants directs de `group/photo`, `PhotoCard.tsx:287`), sans `[@media(hover:none)]:hidden` ; même texte dans le jumeau backoffice, seul autre diff de `apps/backoffice/src` avec celui de R3f, nommé au corps du commit. Test e2e, rouge avant : dans `brand-creator-search.spec.ts` (bloc R3f de RUH-T6, ~l.621-647) ajouter une passe dans `browser.newContext({ viewport: 1440x900, hasTouch: true })` (sans `isMobile`) : `track.hover()`, flèche suivante visible et opacity 1, clic, point courant 1, précédente active et opaque. Corriger l'assertion ~l.626 : `/^data:image\//` accepte le gif d'attente, exiger `not.toHaveAttribute("src", /^data:image\/gif/)` (assertion remplacée, listée au commit). Pas de flèche à l'écran sur un téléphone (iPhone 390x844) : vérifier et dire si le survol collant après un toucher les montre (EC si oui). Axe 0 à 375 et 1 440 px.

**R3i (arbitrage, architecte)** : décider de la ligne globale `@custom-variant hover (&:hover);` dans la feuille Tailwind des deux fronts (web et backoffice) : effet sur tous les `hover:` existants (souris, tactile, survol collant), alternative locale, périmètre exact des fichiers, exception pour le diff backoffice, ce que les tests visuels et les planches doivent revoir. Écrire la décision (D104 si structurante, sinon EC) et le prompt exact de R3j ; aucun code.

**R3j (fix)** : appliquer la décision de R3i, avec exception écrite pour les fichiers de feuille de style nommés, un test e2e en contexte `hasTouch: true` qui voit un survol de bouton ou de carte, planches `state-board` et visuels revus.

## Contrôles communs

`pnpm check:fast` ; spec(s) touchées ; planchers relevés, jamais baissés ; axe 0 à 375 et 1 440 px ; aucun montant ni identité ; tests existants inchangés sauf assertion remplacée et listée au corps du commit.
