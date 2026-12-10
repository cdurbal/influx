# INFLUXX — Comparatif des 3 variantes du Hero (THE CONNECTION)

> **Prototypes isolés (consultables dans le navigateur) :**
> - Variante 1 : `docs/redesign/maquettes/hero-v1-connected-universe.html`
> - Variante 2 : `docs/redesign/maquettes/hero-v2-floating-layers.html`
> - Variante 3 : `docs/redesign/maquettes/hero-v3-hybrid-experience.html`

---

## 1. Synthèse des 3 variantes

### Variante 1 — Connected Universe (`hero-v1-connected-universe.html`)
- **Idée visuelle** : Met l'accent sur le **graphe de mise en relation**. Quatre visuels (Créateur en tournage, Campagne Marque, Créatrice Beauté, Format Story) sont disposés aux quatre coins de la scène et reliés par des courbes SVG lumineuses convergentes vers le nœud central `Nouvelle proposition reçue`.
- **Points forts** : Compréhension immédiate du rôle d'intermédiaire d'INFLUXX ; lecture très claire de la connexion multi-profils ↔ marques.
- **Limites** : Composition légèrement plus géométrique/schématique ; la juxtaposition de 4 cartes séparées donne moins de sensation de profondeur cinématique.

### Variante 2 — Floating Layers (`hero-v2-floating-layers.html`)
- **Idée visuelle** : Met l'accent sur **l'immersion photographique et la profondeur** (`data-depth`). Trois plans de profondeur superposés réagissent avec fluidité au mouvement du curseur (`gsap.quickTo`), portés par un halo émeraude diffus.
- **Points forts** : Rendu très photographique, organique et luxueux ; forte sensation de relief sans surcharge graphique.
- **Limites** : Le lien explicite entre la marque et le créateur repose uniquement sur la proximité spatiale et la puce flottante, sans tracé de connexion animé.

### Variante 3 — Hybrid Experience (`hero-v3-hybrid-experience.html`) ★ Recommandée
- **Idée visuelle** : Combine **le meilleur des deux approches** :
  1. **Profondeur & parallaxe légère** sur 3 plans (Campagne Marque, Portrait éditorial Beauté, Cadre vidéo 9:14 Créateur avec HUD épuré).
  2. **Connexions SVG animées** reliant directement la Campagne Marque et les Profils Créateurs au nœud de médiation central (`Nouvelle proposition reçue`).
  3. **Atmosphère maîtrisée** (trame de points discrète + halo radial émeraude).
- **Points forts** : Raconte immédiatement l'histoire complète d'INFLUXX (Marque ↔ Commercial INFLUXX ↔ Créateur + format social) avec un vrai effet « waouh » d'agence internationale, tout en gardant un comportement mobile propre et rapide.

---

## 2. Tableau comparatif

| Critère | Variante 1 : Connected Universe | Variante 2 : Floating Layers | Variante 3 : Hybrid Experience |
|---|---|---|---|
| **Impact visuel ("WAOUH")** | Fort (effet réseau) | Très fort (profondeur photo) | **Maximal** (scène vivante + connexion) |
| **Clarté métier INFLUXX** | Excellente | Bonne | **Excellente** |
| **Profondeur & parallaxe** | Statique + survol | Parallaxe 3 plans au curseur | **Parallaxe 3 plans + faisceaux SVG** |
| **Lisibilité texte & CTA (1440px / 390px)** | 100 % au-dessus de la ligne de flottaison | 100 % au-dessus de la ligne de flottaison | **100 % au-dessus de la ligne de flottaison** |
| **Performance mobile (`390px`)** | 2 cartes + badge, 0 parallaxe | 2 cartes + badge, 0 parallaxe | **2 cartes (dont format vidéo) + badge, 0 parallaxe** |

---

## 3. Recommandation
Nous recommandons la **Variante 3 — Hybrid Experience**, qui incarne le mieux **THE CONNECTION** sans sacrifier la lisibilité ni les performances.
