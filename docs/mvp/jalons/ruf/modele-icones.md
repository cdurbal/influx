# RUF — icônes des réseaux (C44)

`architecte`, 2026-12-06. Solde le point « source des icônes » de D97.

## Décision

- **Source** : tracés **Simple Icons** (CC0-1.0) recopiés d'une version publiée, numéro noté.
  **Aucune dépendance** nouvelle.
- **Données** `apps/web/src/components/member/ui/network-glyphs.ts` : en-tête de provenance
  (version, licence, date) ; `NETWORK_GLYPHS` (code → `d` d'un `<path>`, `viewBox` 24) ;
  `networkGlyph(code): string | null` par `Object.hasOwn`.
- **Composant** `NetworkIcon.tsx`, même dossier, `{ code: string; className?: string }` : `<svg
  fill="currentColor" aria-hidden="true" focusable="false">`, sinon `GlobeIcon` de `icons.ts`.
  Classe `size-(--size-icon-md) shrink-0` (20 px), couleur héritée. Ni `title`, ni lien, ni
  `dangerouslySetInnerHTML`. Nom du réseau toujours écrit (`network.<code>`).
- **Table** (`reference.networks`, migration 0201) : `instagram`, `tiktok`, `youtube`,
  `facebook`, `x`, `snapchat`, `twitch`, `pinterest`, `threads` → slug homonyme ;
  **`linkedin` → `Globe`** ; code inconnu ou vide → `Globe`.
- **Test** `apps/web/tests/network-icon.test.ts` : neuf glyphes ; `linkedin`, inconnu, `""`,
  `__proto__` → repli ; `aria-hidden` partout.
- **ESLint inchangé** (la règle ne vise que `lucide-react`) ; `02` §21 point 6 amendé (bas).
- **Backoffice** : au premier besoin, données déplacées dans `packages/ui`.

## Écartées

- Paquet `simple-icons` : ~3 300 icônes pour 9, majeures qui retirent des marques.
- `react-icons` et dérivés : seconde bibliothèque (§21.6).
- `<img>` ou sprite dans `public/` : pas de `currentColor`, requêtes.
- Kits officiels par marque : dix formats (sauf LinkedIn) ; police d'icônes : interdite.

## Licence

Projet et neuf icônes en CC0 (aucun champ `license` propre, `data/simple-icons.json`,
2026-12-06) : **aucune attribution exigée**. CC0 ne couvre pas **les marques** : usage nominatif
(le compte du créateur), sans couleur de marque (D6), glyphe non modifié, aucun mot de
partenariat. Mention de courtoisie en en-tête. « Marques de leurs titulaires » en pages légales :
juriste.

## LinkedIn et limites

- **LinkedIn retiré de Simple Icons (14.0.0)** : le tracé de la maquette est antérieur, **à ne
  pas reprendre**. Kit officiel (« in » non modifié, auto-hébergé) après avis du juriste.
- **Taille** : minimum Instagram **29 × 29 px** ; aucun token à 29 px. Défaut 20 px (maquette
  validée), à trancher avant `production`.
- Meta veut noir ou blanc (`text-primary` est un blanc nuancé) ; Snapchat sans contour : à
  vérifier.

## Texte inscrit le 2026-12-07

Inscrit par RUF `fix-13` dans `decisions-detail.md` § D97 (6) et `02` §21 point 6.

D97, ajout : « Source des icônes soldée (`architecte`, 2026-12-06, `jalons/ruf/modele-icones.md`) :
tracés Simple Icons CC0 recopiés, sans dépendance ; LinkedIn et inconnu en `Globe` ; taille et
LinkedIn au juriste avant `production`. »
`02` §21 point 6, ajout : « Exception : glyphes des réseaux, tracés CC0 recopiés dans un module
de données par front, en `currentColor`. »
