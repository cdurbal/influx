# L4G-fix-1 — `fix(backoffice): the agent thread width, composer, scroll, announcements and private frame`
Grille `dev-react-node`. Skills : `design-system-influx`, `backoffice-ops`.
**Tranches :** `docs/mvp/jalons/l4g/ux.md` (§ constats « jalon », J1 à J5) · `20:179-193` · `20:238-342`
**Code :** `apps/backoffice/src/components/` : `AgentThreadScreen.tsx`, `AgentThreadChannel.tsx`,
`AgentComposer.tsx`, `agent-conversations-classes.ts`, `agent-thread-view.ts`, `agent-composer-view.ts`,
`ui/SegmentedControl.tsx`, `shell-classes.ts` ; libellés FR/EN ; spec `backoffice-conversations`.
**Livrer :** J1 contexte en colonne seulement à `bo-wide:`, replié sous l'en-tête en dessous, plafond levé sur cette
route (alias `none`, aucune nouvelle valeur) ; J2 colonne du fil en `flex-col`, messages `flex-1 min-h-0
overflow-y-auto`, avis et saisie épinglés en bas ; J3 collage au bas seulement si l'agent y était, position
conservée sur ajout en tête, compteur « 1 nouveau message ↓ » sinon ; J4 région `aria-live="polite"` à chaque
changement d'espace avec la phrase d'audience, « n non lus » dans le nom accessible des onglets (`unreadWords`) ;
J5 cadenas dans les onglets marque et créateur et dans `AUDIENCE_CLASSES`, champ d'aparté au cadre
`--border-width-thick` en `border-chat-private-border`.
**Ne pas toucher :** API, base, constats « avant production » et « plus tard » de `ux.md`.
**Prouver :** unitaires des vues ; Playwright à 1 024, 1 280 et 1 440 px (largeur du fil, saisie visible avec
30 messages) ; `pnpm --filter @influx/web exec playwright test backoffice-conversation --reporter=line` ;
`pnpm check:fast` (échecs préexistants hors ligne à nommer).
**Arrêt si :** un correctif exige un nouveau token ou une décision d'architecture non résolue.
