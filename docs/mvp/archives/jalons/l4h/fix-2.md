# L4H-fix-2 — `fix(backoffice): alerts, detections and reports open their message in the thread`
Grille `dev-react-node`, `expert-ux`. Constats : L4HU-B1, L4HU-J1, L4HU-J2. Skills : `backoffice-ops`, `design-system-influx`.
**Tranches :** `docs/mvp/jalons/l4h/ux.md:13-40` · `apps/backoffice/src/components/DetectionsQueueScreen.tsx:100-150` · `apps/backoffice/src/components/contact-detections-view.ts:160-245` · `apps/backoffice/src/components/EventAlertsScreen.tsx:225-260` · `apps/backoffice/src/components/reports-view.ts:148-160` · `apps/backoffice/src/components/ReportsBlocks.tsx:40-65` · `apps/backoffice/src/components/agent-conversations-view.ts:55-80`
**Code :** ces fichiers ; `AgentThreadChannel.tsx`, `use-thread-scroll.ts`, `use-agent-channel.ts` ; `messages/fr.ts` ; tests `contact-detections-view.test.ts`, `reports-view.test.ts`, `agent-thread-view.test.ts`.
**Livrer :**
- file des détections : colonne « Fil » = `MER-…` en lien vers l'espace du message (`threadHref`), ancré sur lui ; classement inchangé dans la ligne ;
- alertes : AL75 « Blocage · MER-… » en lien vers le fil commun ; AL36 « Chaîne d'audit », sans lien ; plus aucun identifiant tronqué ;
- file 10 : signalement d'un message, lien ancré sur lui ; d'un fil, sans ancre ;
- fil agent : chaque message porte `id="message-<id>"` ; à l'arrivée par une ancre, défilement, focus, filet par token et libellé visible (« Message signalé » depuis la file 10 ; depuis une détection, le bloc « Coordonnées détectées » sous le message) ; message hors de la page chargée : pages antérieures par la lecture existante ; l'ancre survit au motif de lecture (L4G).
**Ne pas toucher :** API et base (fix-1) ; lecture journalisée et gestes de L4G ; web.
**Prouver :** tests de vues (+4 au moins), planchers relevés ; `pnpm --filter @influx/web exec playwright test backoffice-conversation-journey.spec.ts contact-report-block-journey.spec.ts --reporter=line` ; `pnpm check:fast`.
**Arrêt si :** un filet ou un libellé exige une valeur sans token ; l'ancre exige une route nouvelle.
