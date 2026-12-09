# 08 — Responsive & Accessibilité (WCAG 2.1 AA)

---

## 1. Matrice Responsive (4 breakpoints de contrôle)

| Breakpoint | Disposition du Hero | Effets actifs | Visuels affichés | Vérifications critiques |
|---|---|---|---|---|
| **Desktop `1440×900`** | Plein écran `min-height: calc(100vh - var(--header-height))`, cœur optique centré (`max-w: 780px`), 7 plans orbitaux 360° | WebGL FBM + Canvas 2D (90 part. + 7 arcs) + GSAP 3D + filtre RGB au survol | 7 plans (`p-1..p-7`) | 0 chevauchement texte/photos, CTA entièrement au-dessus de la ligne de flottaison, 0 overflow horizontal |
| **Laptop `1024×768`** | Plein écran resserré, largeur réduite des plans périphériques (`clamp(120px, 12vw, 175px)`), marge latérale préservée | WebGL FBM + Canvas 2D + GSAP 3D amplitude réduite (`70 %`) | 5 plans (`p-1..p-4`, `p-6`) — `p-5` et `p-7` masqués pour éviter tout contact avec le H1 | H1 + lead + CTA + réassurance visibles sans recouvrement par `p-1..p-4` |
| **Tablette `768×1024`** | Colonne centrée/alignée haut, pas d'orbite 360° autour du texte ; bandeau horizontal de 3 visuels sous la réassurance | Canvas 2D ambiance légère (particules lentes, 0 parallaxe curseur), WebGL désactivé | 3 visuels (`HeroMobileStrip`) | Zones tactiles ≥ `44×44px`, espacement ≥ `8px` entre CTA |
| **Mobile `390×844` & `320px`** | Empilement vertical propre aligné à gauche : badge → overline → H1 (`31px`) → lead → 2 boutons pleine largeur → réassurance → bandeau 3 cartes décalées | 0 WebGL, 0 parallaxe, 0 animation continue | 3 visuels légers (`HeroMobileStrip`) | Tout le texte + les 2 CTA visibles dans le premier écran `390×844`, 0 débordement à `320px` |

---

## 2. Exigences Accessibilité (axe-core 0 violation)
1. **Sémantique intacte** : `<section aria-labelledby="hero-title">`, un seul `<h1>` (`id="hero-title"`), ordre logique du DOM (texte et CTA avant les couches décoratives ou `aria-hidden="true"` sur les couches purement décoratives).
2. **Focus clavier (`WCAG 2.4.7 / 2.4.11`)** : aucun élément purement décoratif (`orbit-plane`, canvas) n'est focusable (`tabIndex` absent). Les boutons CTA conservent le focus ring global `:focus-visible`.
3. **Contrastes (`WCAG AA ≥ 4.5:1`)** : le cœur optique central porte un halo sombre `rgba(10, 10, 10, 0.92)` qui garantit un contraste > `14:1` sur `#f5f5f7` et > `7:1` sur `#a1a1aa`, quelle que soit la position des particules derrière.
4. **Mouvement réduit (`WCAG 2.3.3`)** : respect strict de `@media (prefers-reduced-motion: reduce)` en CSS et JS (`matchMedia`). Aucun clignotement > 3 Hz.
5. **Textes alternatifs (CA23)** : `alt` traduit sur l'image de référence, `alt=""` et `aria-hidden="true"` sur les éléments décoratifs.
