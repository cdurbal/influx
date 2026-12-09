# 05 — Architecture des composants du Hero

> **Principe :** Tous les nouveaux fichiers vivent sous `apps/web/src/components/landing/hero/` et `apps/web/src/content/images/hero-connection/`. Aucun composant partagé (`components/ui/*`) n'est modifié.

---

## 1. Arborescence cible

```text
apps/web/src/
├── content/
│   ├── images/
│   │   ├── CREDITS.md                       # Mis à jour avec les 7 crédits Pexels
│   │   └── hero-connection/
│   │       ├── creator-editorial.webp       # Pexels #15792394 (Mode clair-obscur)
│   │       ├── brand-perfume.webp           # Pexels #31707005 (Campagne luxe)
│   │       ├── creator-filming.webp         # Pexels #12673815 (Tournage smartphone)
│   │       ├── creator-sport.webp           # Pexels #8875199  (Sport clair-obscur)
│   │       ├── brand-skincare.webp          # Pexels #12969358 (Campagne cosmétique)
│   │       ├── brand-food.webp              # Pexels #18864414 (Direction food sombre)
│   │       └── creator-travel.webp          # Pexels #17913128 (Créateur voyage)
│   └── hero-connection-images.ts            # Exports typés StaticImageData + points focaux
└── components/landing/
    ├── HeroSection.tsx                      # Server Component (modifié : assemble le nouveau Hero)
    └── hero/
        ├── hero-connection.css              # Styles locaux scopés (.hero-conn-*)
        ├── hero-planes.ts                   # Configuration déclarative des 7 plans (id, slot, depthZ, role)
        ├── HeroFluidAtmosphere.tsx          # "use client" — Shader WebGL GLSL FBM obsidienne/émeraude
        ├── HeroConnectionCanvas.tsx         # "use client" — Canvas 2D (90 particules + 7 arcs Bézier)
        ├── HeroOrbitPlanes.tsx              # "use client" — 7 plans 3D + caméra GSAP quickTo + filtre RGB
        ├── HeroChromaFilter.tsx             # Définition SVG <filter id="influx-hero-chroma"> (sr/aria-hidden)
        └── HeroMobileStrip.tsx              # Bandeau mobile 3 cartes décalées (< 1024px)
```

---

## 2. Contrats de props et flux de données

```mermaid
flowchart TD
  HeroSection["HeroSection.tsx (Server Component)"]
  HeroSection -->|"translations + AudienceDoors (existant)"| CenterCore["Cœur optique central (HTML SSR)"]
  HeroSection -->|"props: images[] + chipLabel"| HeroSpatialStage["HeroSpatialStage.tsx (Client Orchestrator)"]
  HeroSpatialStage -->|"isVisible, pointerRef"| Fluid["HeroFluidAtmosphere.tsx (WebGL)"]
  HeroSpatialStage -->|"isVisible, pointerRef, hoveredId, planeRefs"| Conn["HeroConnectionCanvas.tsx (Canvas 2D)"]
  HeroSpatialStage -->|"planeRefs, onHoverChange"| Orbit["HeroOrbitPlanes.tsx (GSAP 3D)"]
  HeroSpatialStage --> Chroma["HeroChromaFilter.tsx (SVG defs)"]
  HeroSection -->|"3 images"| Mobile["HeroMobileStrip.tsx (< 1024px)"]
```

### Partage d'état sans re-render React
- Les coordonnées curseur (`pointerRef: RefObject<{ nx, ny, x, y, active }>`) et le plan survolé (`hoveredIdRef: RefObject<string | null>`) transitent par **refs mutables**, jamais par `useState` dans `pointermove` → **0 re-render React pendant l'interaction**, 60 fps garantis.
- Un seul `IntersectionObserver` dans `HeroSpatialStage.tsx` expose `isVisibleRef` aux deux boucles `requestAnimationFrame` (`HeroFluidAtmosphere` et `HeroConnectionCanvas`).
