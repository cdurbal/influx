# 09 — Performance & Sécurité

---

## 1. Budgets de performance (Core Web Vitals & Taste Skill `perf.mjs`)

| Indicateur | Cible stricte | Mesure de garantie |
|---|---|---|
| **LCP (Largest Contentful Paint)** | `< 2.0 s` (Desktop & Mobile 4G) | H1 rendu en SSR (`opacity: 1` immédiat), 0 attente JS/WebGL pour afficher le texte ; `priority` sur les 3 photos avant-plan (< 85 Ko WebP cumulé). |
| **CLS (Cumulative Layout Shift)** | `0.00` | Dimensions et `aspect-ratio` explicites sur tous les plans et sur `HeroMobileStrip`, polices déjà auto-hébergées (`font-display: swap`). |
| **INP (Interaction to Next Paint)** | `< 100 ms` | 0 `useState` sur `pointermove`, mutations GPU-only (`transform`, `opacity`), `will-change: transform` borné aux 7 plans desktop. |
| **JS ajouté au bundle Hero** | `≤ 28 Ko gzip` | Uniquement `gsap` core (~23 Ko gzip) + ~4 Ko de code WebGL/Canvas local. Lazy-mount côté client via `useEffect`. |
| **Contextes WebGL actifs** | `1` (plafond Taste Skill : `4`) | Libération explicite via `gl.getExtension("WEBGL_lose_context")?.loseContext()` au démontage et mise en pause hors viewport (`IntersectionObserver`). |
| **Résolution canvas WebGL** | `0.65 × DPR` max | Le bruit FBM étant organique et doux, un buffer à 65 % réduit le coût GPU de > 55 % sans perte visuelle perceptible. |

---

## 2. Conformité Sécurité & CSP (`apps/web/src/config/security-headers.ts`)
- **`script-src 'self' 'nonce-...' 'strict-dynamic'`** : aucun script inline, aucun `eval`, aucun CDN externe (GSAP installé en dépendance npm locale via `pnpm --filter @influx/web add gsap`).
- **`style-src 'self' 'nonce-...'`** : 0 balise `<style>` inline, 0 attribut JSX `style={...}` (ESLint CA22). La feuille `hero-connection.css` est bundlée par Next.js (`'self'`).
- **`img-src 'self' data: blob:`** : 100 % des photos Pexels stockées localement dans `apps/web/src/content/images/hero-connection/`, aucun appel externe au runtime.
- **Vérification automatique** : `pnpm --filter @influx/web test:e2e e2e/security-headers.spec.ts` + inspection console navigateur (`0` violation CSP, `0` erreur WebGL).
