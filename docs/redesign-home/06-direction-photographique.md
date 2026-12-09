# 06 — Direction photographique & Spécifications médias

---

## 1. Direction artistique photographique
- **Ton & lumière :** Clair-obscur éditorial, ombres profondes compatibles `#0a0a0a`, zéro fond blanc studio, zéro pose commerciale stéréotypée.
- **Équilibre métier :** 5 visuels **Créateurs** (Mode clair-obscur ×2, Tournage smartphone/ring light, Sport, Voyage) + 3 visuels **Marques / Campagnes** (Parfum luxe, Skincare minimaliste, Direction Food sombre).
- **Hygiène légale & garde-fou G4 (`apps/web/tests/guards.test.ts`) :**
  - 100 % Pexels License (usage commercial libre sans restriction), 0 marque ou logo tiers lisible, hébergement local obligatoire (`next.config.ts` / CA11).
  - Conformément à G4, chaque nouvelle photo réside directement dans `apps/web/src/content/images/` sous le format `img-conn-01.jpg` à `img-conn-08.jpg` et est déclarée dans `apps/web/src/content/images/CREDITS.md` (auteur `@handle`, page source `/photo/`, `Licence Pexels`).
  - Next.js `<Image>` convertit et délivre automatiquement ces imports statiques (`StaticImageData`) en **AVIF / WebP** à l'exécution selon le navigateur et les `sizes`.

---

## 2. Catalogue des 8 visuels retenus et placement

| Slot | Fichier (`src/content/images/`) | ID Pexels | Rôle métier | Profondeur `data-z` | Point focal (`ImageFocus`) | Usage |
|---|---|---|---|---|---|---|
| `p-1` | `img-conn-01.jpg` | `#15792394` | Créateur Mode | `+50` (avant-plan) | `45% center` | Hero desktop + mobile (carte 1) |
| `p-2` | `img-conn-02.jpg` | `#31707005` | Campagne Luxe | `+70` (avant-plan) | `70% center` | Hero desktop + mobile (carte 2 centrale) |
| `p-3` | `img-conn-03.jpg` | `#6333683` | Créateur Tournage | `+40` (avant-plan) | `35% center` | Hero desktop + mobile (carte 3) |
| `p-4` | `img-conn-04.jpg` | `#8875199` | Créateur Sport | `+65` (avant-plan) | `center 35%` | Hero desktop + mosaïque Réseau créateurs |
| `p-5` | `img-conn-05.jpg` | `#12969358` | Campagne Skincare | `-60` (arrière-plan) | `center` | Hero desktop |
| `p-6` | `img-conn-06.jpg` | `#18864414` | Campagne Food | `-40` (arrière-plan) | `center` | Hero desktop |
| `p-7` | `img-conn-07.jpg` | `#17913128` | Créateur Voyage | `-50` (arrière-plan) | `55% center` | Hero desktop + mosaïque Réseau créateurs |
| `cre-alt` | `img-conn-08.jpg` | `#34921744` | Portrait Créatrice | — | `center 35%` | Mosaïque Réseau créateurs (Section 4) |
