# L4F-UX-fix — `fix(web): the thread on one mobile screen, its states announced, the aparté framed`
Grille `dev-react-node`. Skill : `design-system-influx`. Constats `L4FU-B1`, `J1` à `J4`, `J6` (`ux.md`), validés par le fondateur le 2026-12-26.
**Tranches :** `docs/mvp/archives/jalons/l4f/ux.md` · `12@RG28` · `12@RG39` · `20:274-282` · `apps/web/src/components/conversations/ThreadScreen.tsx:240-425` · `apps/web/src/components/conversations/ThreadScreen.tsx:519-672` · `apps/web/src/components/conversations/thread-classes.ts:1-80` · `apps/web/src/components/conversations/Composer.tsx:60-159`
**Code :** ces fichiers, `use-composer.ts`, `locales/{fr,en}/conversations.json`, `viewport` de `(member)/(space)/layout.tsx` ;
maquette `docs/audit-ux-ui/prototypes/assets/messagerie.css:46-50,90` ; `e2e/conversations.spec.ts` (L4F-S2).
**Livrer :**
- B1 : sous 1 024 px, fil en colonne de hauteur écran (`dvh`, barres du shell déduites sans valeur en dur) : en-tête
  compact qui garde les cinq éléments de RG28 (rien de tronqué ni replié dans la fiche), supervision sur une ligne,
  onglets, messages `flex-1 min-h-0` seuls à défiler, saisie ancrée ; `interactive-widget=resizes-content` ;
  1 024 px et plus inchangés ;
- J1 : encart d'état annoncé, focus sur l'encart, brouillon gardé montré en lecture seule, « Votre brouillon est gardé » ;
- J2 : cadre `border-chat-private-border` de 1 px autour du bandeau et des messages de l'aparté ;
- J3 : « Qui peut lire cette conversation ? » et « Qui peut lire cet échange privé ? » ; bandeau d'aparté en deux
  lignes, son lien sur celle de « Suivi par » ;
- J4 : `aria-busy` au chargement, `role="log"` une fois la première page rendue ;
- J6 : `empty.private*` selon `20` §7.7 (aligné) : « une hésitation, une contrainte, une question », sans budget ni tarif ;
- FR et EN ; tokens seulement ; aucune logique métier dans les composants.

**Ne pas toucher :** API ; `20` §7.2 (canal pris au geste, brouillon par espace, audience, bouton) ; J5, A1 à A5.
**Prouver :** L4F-S2 étendu, créateur à 375 × 667 : en-tête, onglets, champ et bouton d'envoi dans la fenêtre sans
défiler la page ; encart de pause annoncé, brouillon visible ; 3 s au plus, aucun cas neuf ;
`pnpm --filter @influx/web exec playwright test conversations --reporter=line` ; `pnpm check:fast`.
**Arrêt si :** RG28 ne tient pas à 375 × 667 sans masquer un élément ; un correctif change le canal d'envoi ou fait
passer un brouillon d'un espace à l'autre.
