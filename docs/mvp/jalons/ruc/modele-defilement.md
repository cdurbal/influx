# RUC-A2 — Modèle de défilement du backoffice (`architecte`)
> 2026-11-29 · U-J1, U-J2 · D92 · E-a et E-b (§5) acceptés par le fondateur. Lie toute page du backoffice dès 1 024 px ; sous 1 024 px, rien ne change.

## 1. Option
Fenêtre écartée : la colonne collante devrait se caler sous une bande de hauteur variable (0 à 2 bandeaux, à la ligne), que seul JavaScript mesure (invariant 13). **Retenue : dès 1 024 px, la zone de travail défile, pas la fenêtre.**
- Cadre : `lg:h-dvh`, rangées `auto 1fr` inchangées ; bande et rail inchangés.
- Zone : un `div` de présentation (ni rôle, ni attribut, ni gestionnaire) autour de `main`, seul porteur de `lg:col-start-2 lg:row-start-2`, plus `lg:min-h-0 lg:overflow-y-auto lg:@container-size`. « CSS seul » : ni script ni mesure. Sous 1 024 px, bloc sans classe.
- `main` inchangé (`max-w`, lueur, retraits), plus `lg:*:scroll-mt-(--size-bo-zone-h)` (§3).

## 2. Jetons dérivés (`tokens-backoffice.css`)
- `--size-bo-zone-h: 100cqb` : la hauteur de la zone, lue sous elle (comme `h-dvh` du rail : pas une valeur de design).
- `--spacing-bo-panel-top: var(--spacing-6)` : décalage collant de C59 = retrait haut de `main` (`E05` l. 39 moins la bande, sortie du défilement) ; remplace `lg:top-9`.
- `--size-bo-panel-max-h: calc(var(--size-bo-zone-h) - 2 * var(--spacing-bo-panel-top))` : borne de U-J2, avec `lg:overflow-y-auto`.

## 3. Conséquences
| Point | Sort |
|---|---|
| Haut de page à la navigation | Retenu, inchangé : haut du segment hors de vue, Next.js 16.4.6 (`layout-router.js`) remet la fenêtre à 0, puis amène en vue le 1er enfant du segment ; la marge des enfants de `main` ramène la zone à 0 (sans elle, fil d'Ariane masqué) |
| Focus au `h1` | Inchangé, après ce défilement |
| Lien d'évitement | `main` en haut de la zone, plus sous la bande (effet 5) |
| Lueur | Inchangée : `main` défile avec elle |
| `max-w`, barre | `main` garde sa borne ; la zone couvre la colonne 2 : barre au bord droit, sous la bande. `main` défilant écarté (barre à 1 440 px sur 1 920, bande morte, lueur à refaire) |
| Clavier, axe | Les touches défilent la zone dès que le focus y est (`h1`, `#main`, contrôle, clic) ; zone et colonne contiennent du focalisable : aucun `tabindex`. Arrivée : E-b |
| `j`/`k` | Inchangés ; une ligne ne passe plus sous la bande |
| Région dense `max-h-dvh` | Écarté, inchangée (bornée à la zone, les tables raccourciraient) → RUJ |
| Fiche (RUC-T6) | Inchangée, jamais collante |
| Page gardée C67 | Cadre `hidden` : la zone repart du haut, comme la fenêtre aujourd'hui ; un navigateur qui rend la position applique « telle quelle » (`17b` §1.7) |
| U-P3 | Soldé pour la bande ; l'en-tête collant d'une table sur sa ligne reste à R |
| Confinement | La zone devient le bloc des `fixed` : seule la barre `lg:hidden` de `StickyAside` ; dialogues modaux intacts (couche haute) |

## 4. Preuves de `fix-1`, précisées
(a) en plus : `scrollTop` de la fenêtre 0, zone défilée ; zone défilée au-delà du 1er bloc, clic du rail → zone à 0, fil d'Ariane visible, `h1` focalisé. (b) en plus : `max-height` = hauteur de la zone − 64 px ; axe 0. `pageScrollsSideways` mesure aussi la zone dès 1 024 px (sinon l'attendu est vide). Budget de `fix-1`.

## 5. Effets ajoutés à la liste de `fix-1`
E-a : la molette, pointeur sur le rail ou la bande, ne fait plus défiler la page. E-b : à l'arrivée par une adresse (focus nulle part), Espace, Page suivante et flèches ne défilent qu'après un clic ou un Tab dans la zone. Inhérents à toute zone défilante. Fondateur, 2026-11-29, mot pour mot : « /jalon-run ruc A2 oui, E-a et E-b acceptés » ; rien d'autre.
