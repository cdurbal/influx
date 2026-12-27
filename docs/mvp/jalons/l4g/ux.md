# L4G-U — constats UX de la messagerie du commercial
`expert-ux` · 2026-12-27 · lu : `17b` §3.4, `20` §7.2 à 7.8, maquette écran 22, écrans 07 à 09
(`AgentConversationsScreen`, `AgentThreadScreen`, `AgentThreadChannel`, `AgentComposer`, `ThreadGestures`,
`ReadingReasonGate`, `ReadingLogScreen`, vues et classes associées). Aucun navigateur : les largeurs sont **calculées
sur les tokens**, à confirmer par `dev-react-node` en Playwright.

**Bilan : 0 bloquant · 5 jalon · 7 avant production · 4 plus tard. Aucun constat ne touche D46, D47 ni D78.**

## Conforme (vérifié dans le code)
- **D46** : aucun e-mail ni téléphone, prénoms seuls, texte brut sans lien cliquable. **D78** : ni en-tête, ni
  contexte, ni saisie ne montrent un montant ou un taux. **D47** : chaque espace dit qui lit, le bouton nomme
  l'exception (« Envoyer à X seulement »), l'ajout d'un agent annonce son message système *avant* le geste.
- **Écrire là où on lit** : un champ par espace, brouillon par espace, Ctrl+Entrée dans l'espace du champ,
  phrase d'audience reliée au champ. **Porte du motif** : aucun appel avant le choix, aucun défaut, participant sans
  écran. **Conséquence dite avant** pour les six gestes. États vide, chargement, erreur, clos, pause, hors ligne : définis.

## Constats « jalon » (à corriger avant la clôture de L4G)

### J1. Le fil est trop étroit à 1 280 px et reste étroit à 1 440 px
- **Où :** `agent-conversations-classes.ts:12-21` (deux grilles imbriquées), `AgentThreadScreen.tsx:167-183`,
  `shell-classes.ts:270` (`max-w-(--container-max)` = 75 rem), `tokens-backoffice.css:90,106`.
- **Scénario :** la liste (18 rem), le fil et le contexte (22 rem) se partagent la zone de travail, rail de 15 rem
  déduit. À **1 280 px** : zone 954 px, centre 634 px, **fil ≈ 250 px** (texte utile ≈ 218 px, bulle ≈ 175 px) ; le bouton
  « Envoyer à ⟨raison sociale⟩ seulement » passe sur plusieurs lignes. À **1 440 px** : le plafond de 1 200 px s'applique,
  **fil ≈ 400 px**. À **1 024 px** : la liste est masquée sous `xl`, fil ≈ 714 px, contexte sous le fil : correct.
- **Correctif :** le contexte passe en colonne seulement à `bo-wide:` (1 536 px, variante déjà déclarée et inutilisée)
  et, en dessous, se replie sous l'en-tête (`<details>` « Contexte », fermé) ; l'en-tête garde la référence, l'état et
  « Suivi par : ⟨prénoms⟩ ». Lever le plafond `container-max` sur cette route (le fil est une surface de travail, pas
  une page) : à décider avec `architecte`, sans nouvelle valeur (alias `none`). Résultat attendu : fil ≈ 634 px à 1 280,
  ≈ 784 px à 1 440.

### J2. La zone de saisie sort de l'écran dès que le fil se remplit
- **Où :** `agent-conversations-classes.ts:133-136` (`max-h` du défilement = **toute** la zone de travail moins 64 px),
  `AgentThreadChannel.tsx:176-187` (messages, puis saisie, dans le flux de la page).
- **Scénario :** avec une dizaine de messages, la région atteint sa hauteur maximale ; en-tête, gestes, onglets et
  avis s'y ajoutent : la saisie est sous la ligne de flottaison. L'agent fait défiler la *page* pour écrire, et
  l'onglet actif disparaît (seule la phrase d'audience reste au-dessus du champ).
- **Correctif :** colonne du fil à la hauteur de la zone (`--size-bo-zone-h`), en `flex-col` ; en-tête, gestes et
  onglets fixes ; **messages `flex-1 min-h-0 overflow-y-auto`** ; avis et saisie épinglés en bas. Aucun nouveau token.

### J3. Le défilement saute à chaque mise à jour
- **Où :** `AgentThreadChannel.tsx:80-85` (`scrollTop = scrollHeight` à chaque changement du nombre de messages).
- **Scénario :** (a) « Messages plus anciens » ajoute des messages **avant** : la vue saute en bas, l'agent perd sa
  place ; (b) un message arrive (sondage de 5 s) pendant qu'il relit un échange : il est ramené en bas.
- **Correctif :** coller au bas seulement si l'agent y était déjà (à une ligne près) ; sur ajout en tête, conserver
  la position (`scrollHeight` avant/après). Un compteur « 1 nouveau message ↓ » sinon.

### J4. Le changement d'espace n'est pas annoncé ; les non-lus des onglets sont un nombre nu
- **Où :** `AgentThreadScreen.tsx:287-300`, `AgentThreadChannel.tsx:183`, `ui/SegmentedControl.tsx:59-61`,
  `agent-thread-view.ts:127` (`unreadWords` n'est utilisé nulle part).
- **Scénario :** au passage de « À trois » à « Créateur », un lecteur d'écran n'entend pas « Vous écrivez maintenant à :
  ⟨lecteurs⟩ » (`20` §7.8, exigé), et l'onglet se lit « Marque 3 » sans « non lus ».
- **Correctif :** région `aria-live="polite"` (ou `announce()`) à chaque changement d'onglet, avec la phrase
  d'audience ; `sr-only` « 3 non lus » dans le nom accessible de l'onglet (`unreadWords`) ; « brouillon » y est déjà.

### J5. L'aparté ne se distingue que par le texte, la couleur et un cadenas isolé
- **Où :** `agent-conversations-classes.ts:119-131`, `AgentComposer.tsx:83-95`, `agent-thread-view.ts:105-119`.
- **Scénario :** `20` §7.5 demande, pour l'aparté, un cadenas dans le sélecteur, le bandeau et la phrase, et un
  **cadre de 2 px autour du champ** (maquette : « champ au trait épais »). Le code met le cadenas dans la seule phrase
  de saisie ; le champ est identique dans les trois espaces. Texte et couleur portent, la **forme** est faible.
- **Correctif :** `LockIcon` dans les onglets marque et créateur et dans `AUDIENCE_CLASSES` ; champ de saisie d'aparté
  avec `border-chat-private-border` en `--border-width-thick` (token existant, 4,28:1 au pire d'après `20` §7.8).

## Constats « avant production » (une ligne chacun)
- **AP1** `ThreadGestures.tsx:175-178, 225-238` : après « Reprendre » ou « Archiver » le bouton disparaît et le focus
  tombe sur `body` ; ramener le focus sur le premier bouton de geste restant. `aria-expanded` sans `aria-controls` (`:86-94`).
- **AP2** `agent-composer-view.ts:241`, `fr.ts:6781` : l'administrateur non participant lit « Un administrateur peut
  s'ajouter… » alors qu'il en est un ; dire « Utilisez Ajouter un agent pour vous joindre ».
- **AP3** `ReadingReasonGate.tsx:116` : « Renoncer » mène à la liste des conversations (où le fil n'est pas) ; renvoyer
  à l'écran d'origine (`router.back()`).
- **AP4** `reading-log-view.ts:93`, contrat `backoffice-conversations.ts:324-340` : le journal nomme « Fil 1a2b3c4d » ;
  le contrôleur ne sait pas de quelle affaire il s'agit et ouvrir le fil est une nouvelle lecture journalisée. Ajouter
  la référence `MER-…` (jamais d'extrait) à l'entrée.
- **AP5** `agent-conversations-classes.ts:145-153` : le message d'un collègue INFLUXX a le style de la marque et du
  créateur ; la maquette réserve le vert profond à INFLUXX. Pas d'avatar (déjà reporté, L4FU-J5).
- **AP6** `ReadingLogScreen.tsx:414` : « Cette consultation est enregistrée » s'affiche aussi pendant le chargement et
  après un échec, quand rien n'est encore journalisé ; l'afficher à la réponse.
- **AP7** Raccourci `/` vers la recherche de la liste (`17b` §3.4.e) : non trouvé dans les fichiers lus ; à vérifier.

## Constats « plus tard »
- **P1** Ctrl+Entrée n'est dite nulle part (`AgentComposer.tsx:74`) : ajouter l'indice sous le champ.
- **P2** `17b` §3.4.b : le wireframe montre « 2 400,00 EUR » et un « nom réel » ; le code (sans montant, alias seul)
  a raison. `product-owner` corrige le document.
- **P3** La liste se re-trie au sondage de 30 s sous le pointeur ; geler l'ordre tant qu'une ligne a le focus ou le survol.
- **P4** Le journal est sous « Conversations » (`bo-nav.ts:171`), la spec dit Administration › Registre ; l'agent y lit
  ses propres lectures, donc acceptable.

## À valider par le fondateur
Rien de nouveau : aucune couleur ni valeur proposée (J5 réutilise `--border-width-thick`, J1 un alias `none`).
Le français seul reste toléré (D36).
