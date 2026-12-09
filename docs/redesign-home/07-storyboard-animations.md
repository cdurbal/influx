# 07 — Storyboard des animations & Motion Design

---

## 1. Chorégraphie d'entrée (`T = 0 ms` → `T = 900 ms`)

> **Règle d'or :** Le H1, le lead et les deux CTA sont **visibles dès le premier frame SSR (`opacity: 1`)**. Aucune animation ne bloque jamais la lecture ni le clic.

| Temps | Cible | Animation (GSAP `power3.out`) | Durée |
|---|---|---|---|
| `0 ms` | Cœur optique central (SSR) | Déjà visible ; légère élévation subtile du badge `Nouvelle proposition reçue` (`y: 6 → 0`) | `350 ms` |
| `80 ms` | `HeroFluidAtmosphere` (WebGL) | Fondu d'opacité de la nappe fluide (`0 → 0.85`) | `700 ms` |
| `120 ms` | 4 plans avant-plan (`p-1..p-4`) | Entrée échelonnée (`scale: 0.92 → 1`, `opacity: 0.01 → 0.92`, `stagger: 0.07s`) | `650 ms` |
| `280 ms` | 3 plans arrière-plan (`p-5..p-7`) | Entrée atténuée (`scale: 0.90 → 1`, `opacity: 0.01 → 0.60`, `stagger: 0.08s`) | `700 ms` |
| `360 ms` | `HeroConnectionCanvas` | Apparition progressive des 7 courbes de Bézier et démarrage des impulsions lumineuses | Continu (60 fps) |

---

## 2. Boucle interactive au curseur (Desktop `≥ 1024px`, `pointer: fine`)

- **Caméra 3D (`.hero-conn-world`)** : `gsap.quickTo` sur `rotationY` (`±5.5 deg`) et `rotationX` (`∓4.5 deg`), `duration: 0.9s`, `ease: "power3.out"`.
- **Parallaxe par profondeur (`data-z`)** : chaque plan translate selon `x = nx * (z * 0.42)` et `y = ny * (z * 0.32)` (`duration: 0.8s`). Les plans positifs avancent avec le curseur, les plans négatifs reculent → véritable effet stéréoscopique 2.5D/3D.
- **Courbes de connexion** : le point de contrôle quadratique `(mx, my)` subit une oscillation sinusoïdale douce (`±24px`) et une déflexion magnétique légère vers le curseur (`0.06`). Une perle émeraude (`#1dd68a`, `shadowBlur: 14`) parcourt chaque arc en `~3.1 s`.
- **Survol d'un plan (`mouseenter`)** :
  - Bordure `#1dd68a`, élévation `z-index: 15`, halo externe `rgba(29,214,138,0.28)`.
  - Image interne : `transform: scale(1.06)` (`550ms cubic-bezier(0.22, 1, 0.36, 1)`) + `filter: url(#influx-hero-chroma)` (décalage RGB `±2.4px`).
  - Arc Bézier correspondant dans Canvas 2D : `strokeStyle` passe de `0.24` à `0.88`, `lineWidth` de `1.1px` à `2.2px`, rayon de la perle de `2.6px` à `4.2px`.

---

## 3. Cycle de vie & Gestion hors écran
- Dès que `<section class="hero-conn">` quitte le viewport (`IntersectionObserver`, `threshold: 0.02`), les deux boucles `requestAnimationFrame` se mettent en pause (`0 % CPU` sur le reste de la page).
- Sous `prefers-reduced-motion: reduce` : `gsap.matchMedia()` court-circuite toutes les animations ; le canvas 2D trace une seule frame statique propre des arcs sans perles mobiles ; le shader WebGL est démonté au profit du dégradé radial CSS statique.
