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

## Contrôles communs

`pnpm check:fast` ; spec(s) touchées ; planchers relevés, jamais baissés ; axe 0 à 375 et 1 440 px ; aucun montant ni identité ; tests existants inchangés sauf assertion remplacée et listée au corps du commit.
