# 06 — Direction photographique & Spécifications médias

---

## 1. Direction artistique photographique
- **Ton & lumière :** Clair-obscur éditorial, ombres profondes compatibles `#0a0a0a`, zéro fond blanc studio, zéro pose commerciale stéréotypée.
- **Équilibre métier :** 4 visuels **Créateurs** (Mode, Tournage smartphone/ring light, Sport, Voyage) + 3 visuels **Marques / Campagnes** (Parfum luxe, Skincare minimaliste, Direction Food sombre).
- **Hygiène légale & marque :** 100 % Pexels License (usage commercial libre sans restriction), 0 marque ou logo tiers lisible, hébergement local obligatoire (conforme `next.config.ts` / CA11).

---

## 2. Catalogue des 7 visuels retenus et placement spatial

| Slot CSS | Fichier cible (`hero-connection/`) | Source Pexels | Rôle métier | Profondeur `data-z` | Ratio & taille cible WebP | Point focal (`object-position`) | Affiché Mobile `<1024px` |
|---|---|---|---|---|---|---|---|
| `p-1` (haut-gauche) | `creator-editorial.webp` | [Pexels #15792394](https://www.pexels.com/photo/15792394/) | Créateur Mode | `+50` (avant-plan) | `3:4` · `440×587` (~32 Ko) | `42% 30%` | Oui (carte 1) |
| `p-2` (haut-droite) | `brand-perfume.webp` | [Pexels #31707005](https://www.pexels.com/photo/31707005/) | Campagne Luxe | `+70` (avant-plan) | `4:3` · `520×390` (~28 Ko) | `68% 48%` | Oui (carte 2 centrale) |
| `p-3` (bas-gauche) | `creator-filming.webp` | [Pexels #12673815](https://www.pexels.com/photo/12673815/) | Créateur Tournage | `+40` (avant-plan) | `4:3` · `500×375` (~30 Ko) | `40% 35%` | Oui (carte 3) |
| `p-4` (bas-droite) | `creator-sport.webp` | [Pexels #8875199](https://www.pexels.com/photo/8875199/) | Créateur Sport | `+65` (avant-plan) | `3:4` · `440×587` (~26 Ko) | `50% 22%` | Non |
| `p-5` (fond haut-gauche) | `brand-skincare.webp` | [Pexels #12969358](https://www.pexels.com/photo/12969358/) | Campagne Skincare | `-60` (arrière-plan) | `1:1` · `340×340` (~20 Ko) | `50% 50%` | Non |
| `p-6` (fond bas-droite) | `brand-food.webp` | [Pexels #18864414](https://www.pexels.com/photo/18864414/) | Campagne Food | `-40` (arrière-plan) | `4:3` · `380×285` (~22 Ko) | `50% 50%` | Non |
| `p-7` (fond bas-gauche) | `creator-travel.webp` | [Pexels #17913128](https://www.pexels.com/photo/17913128/) | Créateur Voyage | `-50` (arrière-plan) | `3:4` · `320×427` (~22 Ko) | `55% 45%` | Non |

---

## 3. Pipeline d'optimisation
- Conversion en **WebP qualité 82** (ou AVIF/WebP via `next/image` avec import statique `StaticImageData`), poids cumulé cible **< 200 Ko** pour les 7 visuels desktop, **< 85 Ko** pour les 3 visuels mobile.
- Attributs `priority` (`loading="eager"`, `fetchPriority="high"`) uniquement sur les 3 visuels visibles sur mobile/avant-plan (`p-1`, `p-2`, `p-3`), `loading="lazy"` sur les plans secondaires (`p-5`, `p-6`, `p-7`).
- Mise à jour obligatoire de `apps/web/src/content/images/CREDITS.md` (garde-fou G4).
