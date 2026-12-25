# L4E-fix-3 — `fix(backoffice): space ticks the focused creator card`
Grille `dev-react-node`. Skill : `design-system-influx`. Constats L4EU-6, L4EU-8 (jalon), validés par le fondateur.
**Tranches :** `docs/mvp/jalons/l4e/ux.md:53-64` · `17b:1012-1014` · `apps/backoffice/src/components/use-list-keys.ts` · `apps/backoffice/src/components/queue-view-model.ts:440-490` · `apps/backoffice/src/components/IdentifiedResults.tsx:115-125` · `apps/backoffice/src/components/IdentifiedResults.tsx:440-527` · `apps/backoffice/src/components/IdentifiedResults.tsx:583-672` · `apps/backoffice/src/components/IdentifiedSearchScreen.tsx:372-448` · `apps/backoffice/src/messages/fr.ts:5576-5580` · `apps/backoffice/src/messages/fr.ts:5862-5866`
**Code :** `use-list-keys.ts`, `IdentifiedResults.tsx`, `IdentifiedSearchScreen.tsx`, `messages/fr.ts` ;
`queue-view-model.ts` seulement si ‹Espace› y devient un raccourci pur (alors un test dans son fichier) ; L4E-S1 dans
`apps/web/e2e/backoffice-identified-search.spec.ts` (l. 640).
**Livrer :**
- J6 : option `toggle` de `useListKeys`, passée par les résultats seulement quand `pick` n'est pas nul : ‹Espace› sur le
  lien du nom d'une carte clique sa case (même chemin que la souris, donc même annonce du compte) ; case désactivée :
  rien ne change et la phrase de `pickNoteId` est annoncée ; jamais dans un champ ni derrière un dialogue ouvert ; ligne
  d'aide ‹?› « Espace : cocher ou décocher » ;
- J8 : sous les résultats, seule la première phrase (« Aucun export. ») quand la recherche est liée à une campagne
  (`drawn !== null`, passé en prop comme `campaignLinked` aux facettes), ce qui couvre aussi une campagne en pause ; la
  phrase entière sinon.

**Ne pas toucher :** ‹j›, ‹k›, ‹Entrée› et les listes de file qui partagent le hook (sans `toggle`, comportement
identique) ; le panneau (fix-1, fix-2) ; l'API ; aucun montant ni tarif (D78).
**Prouver :** dans L4E-S1, après ‹j›, ‹Espace› : case cochée et compte de la barre à jour ; phrase courte sous une
recherche liée (+1 s au plus, aucun cas neuf) ; test unitaire du raccourci si une fonction pure naît, plancher relevé ;
`pnpm --filter @influx/web exec playwright test backoffice-identified-search --reporter=line` ; `pnpm check:fast`.
**Arrêt si :** ‹Espace› entre en conflit avec un raccourci existant du shell (`BoShortcuts.tsx`).
