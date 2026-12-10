# INFLUXX — Exploration Motion Design & Bibliothèques d'effets visuels

> **Stack cible :** Next.js `16.4.6` (App Router), React `19.3.0`, Tailwind CSS v4 (`@tailwindcss/postcss` avec `@theme static` et `--*: initial`), `lucide-react`, `@influx/ui/tokens.css`.
> **Contrainte :** Conserver le CSS global intact, respecter `prefers-reduced-motion`, et garantir une version statique fiable sur mobile et sans WebGL.

---

## 1. Benchmark des bibliothèques explorées

| Bibliothèque | Intérêt pour INFLUXX Hero | Compatibilité Stack (Next 16 / React 19 / Tailwind v4 strict) | Poids / Performance | Verdict |
|---|---|---|---|---|
| **GSAP (`gsap`)** | Référence absolue pour la chorégraphie d'entrée séquencée (timeline), le tracé SVG (`strokeDashoffset` / `DrawSVG` manuel) et la parallaxe fluide au curseur (`gsap.quickTo`). | **Excellente** : agnostique au framework, fonctionne proprement dans un composant client React 19 (`useEffect` + `gsap.context()`). | ~23 Ko gzip (core seul). | **RETENUE** (moteur principal des séquences et de la parallaxe). |
| **Motion (`motion` / Framer Motion)** | Idéal pour les transitions déclaratives et ressorts (`spring`) sur interactions React. | Bonne avec React 19 (`motion/react`), mais redondante si GSAP gère déjà la timeline du Hero. | ~34 Ko gzip. | **NON RETENUE** pour éviter deux moteurs d'animation sur le même écran. |
| **Magic UI** | Patron « Animated Beam » (courbes SVG avec impulsion lumineuse reliant deux nœuds). | Utilise Tailwind standard + Framer Motion ; le patron SVG + CSS/GSAP se réécrit proprement en composant local sans dépendance externe. | 0 Ko si écrit en composant local. | **INSPIRATION RETENUE** (implémentée en SVG + GSAP pur). |
| **Aceternity UI** | Patrons de cartes flottantes 3D, halos et bordures lumineuses. | Conçu pour Tailwind v3 par défaut (incompatible direct avec `--*: initial` sans réécriture). | — | **INSPIRATION PARTIELLE** (effet de profondeur sur couches sans tilt agressif). |
| **React Bits** | Effets de texte, grilles interactives, parallaxe et distorsion subtile. | Composants copiables, certains lourds (Three.js/OGL). | Variable. | **INSPIRATION PARTIELLE** (uniquement effets légers CSS/SVG). |
| **Fluid Functionalism** | Micro-interactions physiques, courbes d'accélération organiques (`cubic-bezier(0.22, 1, 0.36, 1)`). | 100 % CSS/JS natif. | 0 Ko. | **RETENUE** (courbes de transition et réponse au survol). |
| **Rare UI / Uiverse** | Micro-composants CSS (badges, bordures animées, boutons). | CSS pur adaptable dans `landing-hero.css`. | 0 Ko. | **INSPIRATION MINEURE** (bordure lumineuse du badge commercial). |

---

## 2. Analyse des 4 axes d'effets visuels

### A. Connected Universe (Lignes & points de connexion animés)
- **Mécanisme** : Un graphe SVG vectoriel superposé aux cartes de la scène droite relie les **Profils Créateurs** (nœuds gauche/haut) au **Nœud central INFLUXX (« Nouvelle proposition reçue »)** puis à la **Campagne Marque** (nœud droit/bas).
- **Animation** : Impulsions lumineuses (`#1dd68a`) circulant le long des courbes de Bézier (`stroke-dasharray` + `stroke-dashoffset` pilotés par GSAP), avec un léger halo sur les nœuds à chaque passage.
- **Repli statique / `reduced-motion`** : Les courbes et nœuds restent visibles en trait fin émeraude (`opacity: 0.45`), sans impulsion mobile.

### B. Floating Layers (Plans de profondeur & parallaxe curseur)
- **Mécanisme** : 3 plans de profondeur (`z-index` et `data-depth="0.15 | 0.3 | 0.5"`) : arrière-plan (cartes secondaires légèrement atténuées), plan intermédiaire (carte Marque + carte Créateur), premier plan (badge de médiation INFLUXX + carte Story).
- **Animation** : `gsap.quickTo(el, "x" / "y", { duration: 0.6, ease: "power3.out" })` sur `pointermove` (desktop uniquement, `pointer: fine`), avec amplitude bornée à ±14 px pour ne jamais décaler les bords ni fatiguer l'œil.
- **Mobile** : Désactivé (`pointer: coarse` ou `< 1024px`) ; composition empilée/compacte sans flottement continu.

### C. Image Distortion (Séparation chromatique / révélation contrôlée)
- **Mécanisme** : Plutôt qu'un shader WebGL lourd qui risque de ralentir le LCP, nous retenons une **révélation éditoriale + micro-séparation chromatique CSS/SVG subtile au survol** (ou un léger `clip-path` d'entrée + `scale(1.03)` interne sur l'image), garantissant 60 fps constants et 0 WebGL context bloquant.

### D. Fluid Atmosphere (Atmosphère vivante)
- **Mécanisme** : Halo radial émeraude (`#1dd68a` à 10–14 % d'opacité) + grille de points très discrète (`radial-gradient` CSS pur, `opacity: 0.18`) derrière la scène visuelle — aucun Canvas ni particule permanente coûteuse.

---

## 3. Règles strictes de Motion Design pour INFLUXX
1. **Zéro masquage des textes/CTA** : le H1, le lead et les deux boutons (`Créer une campagne`, `Recevoir des offres`) sont **immédiatement lisibles dès le premier frame** (animation subtile d'opacité/translation ≤ 12 px et ≤ 450 ms, jamais `opacity: 0` bloquant).
2. **Entrée séquencée** : `0 ms` colonne texte → `120 ms` cartes principales → `260 ms` tracé des connexions → `380 ms` nœud « Nouvelle proposition reçue ».
3. **`prefers-reduced-motion: reduce`** : toutes les timelines GSAP et animations CSS sont immédiatement court-circuitées (`gsap.matchMedia()`).
4. **Mobile (`≤ 768px`)** : pas de parallaxe curseur, réduction à 2 visuels essentiels (1 créateur + 1 marque + puce de mise en relation), zéro animation continue.
