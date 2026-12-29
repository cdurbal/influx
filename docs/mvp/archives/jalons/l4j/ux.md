# L4J-U — constats UX : échange direct, récapitulatif, alerte
Revue `expert-ux`, 2026-12-29. Lecture du code et des textes seulement : ni shell ni navigateur, donc **aucun rendu à 375 px ni à
1 024 à 1 440 px n'a été vu** (à demander à `dev-react-node`, voir « À contrôler en navigateur »). Aucun commit.

## Arrêt
**Aucun constat « bloquant ». Rien ne touche D46, D48 ni RG163 :** l'alerte ne montre ni ne stocke aucun montant et ne bloque pas
(`AgentComposer.tsx:134-164`) ; aucun e-mail, téléphone ni montant n'apparaît dans la file, la carte ni la fenêtre ; aucun taux.

## Ce qui est vérifié et conforme
- **Geste et objet en 10 s.** Bouton « Écrire à INFLUXX » (icône + texte) dans l'en-tête de la liste ; fenêtre à un seul champ, contrainte
  « De 3 à 80 caractères » écrite avant, compteur, même phrase après un refus ; focus sur le titre puis le champ ; Entrée envoie.
- **Carte.** Accord donné = coche + « d'accord le ⟨date⟩ » ; en attente = horloge + « en attente » ; remplacé = pastille « remplacé » +
  fond plus calme + repliée sous « n récapitulatifs remplacés ». Jamais la couleur seule (`RecapSection.tsx:155-187`).
- **RG161.** « Un accord de principe, pas un contrat. » sur chaque carte, côté membre (`RecapSection.tsx:203`) et côté agent
  (`AgentRecapSection.tsx:155`), FR et EN ; « contrat », « signer », « engagement » absents du reste du bloc `recap` (FR/EN relus).
- **Alerte (RG163).** Icône + titre « Montant confié en privé » + phrase + limite ; deux boutons au clavier dans l'ordre
  champ → Modifier → Envoyer quand même ; focus envoyé sur « Modifier » à l'apparition ; Ctrl+Entrée n'envoie pas tant qu'elle est là ;
  raison du bouton « Envoyer » désactivé écrite.
- **Contraste.** Carte remplacée : 8,69:1 (`20` §11.4). Classes lues : tokens seulement.
- **Écarts à la maquette, justifiés :** fenêtre d'objet (RG148) ; alerte **sans le montant** (la maquette l'écrit, RG164 l'interdit) ;
  rôle et nom en texte au lieu d'avatars ; liste directe sans extrait (RG155).

## Constats « jalon » (à corriger avant la clôture de L4J)

### J1 — Le retour à l'échange existant n'est annoncé qu'aux lecteurs d'écran, et l'objet saisi est perdu
- **Où :** `apps/web/src/components/conversations/use-direct-open.ts:61-74` ; `Announcer.tsx:48` (région `role="status"` hors écran).
- **Scénario :** une créatrice a déjà un échange ouvert, appuie sur « Écrire à INFLUXX », tape « Question sur ma facture », valide. L'API
  rend `created: false`. Le code vide le champ (`setSubject("")`), ferme la fenêtre et navigue. Elle arrive dans un fil d'un autre objet,
  sans phrase visible : `direct.existing` n'existe que dans la région hors écran. Elle croit son message perdu ou mal compris.
- **Correctif :** si `created === false`, garder la fenêtre ouverte et remplacer le champ par une `Notice` info visible : « Vous avez déjà
  un échange ouvert avec INFLUXX : ⟨objet de l'existant⟩. Écrivez-y votre message. » avec les actions « Ouvrir l'échange » (primaire) et
  « Fermer ». Ne rien vider avant ce choix (l'objet reste en mémoire, jamais en adresse ni stockage). Si l'objet de l'existant n'est pas
  servi, la phrase sans objet suffit. Garder l'annonce vocale.

### J2 — Mobile : le bouton « Je suis d'accord » et la mention RG161 vivent dans un défilement de 33 dvh
- **Où :** `recap-classes.ts:6` (`max-lg:max-h-(--size-thread-recap-max) … overflow-y-auto`, valeur `33dvh`, `tokens.css:735`) ;
  `RecapSection.tsx:190-205` (pied : bouton + mention).
- **Scénario :** 375 × 667 px, soit 220 px de zone. Une carte à quatre champs (livrables, calendrier, validation, droits) fait bien plus :
  la créatrice voit le titre et le premier champ, doit faire défiler **dans** la zone elle-même située dans le fil (deux défilements
  imbriqués, au pouce, en 4G) pour atteindre l'unique décision de l'écran. Avec le clavier ouvert, c'est pire. La mention RG161, exigée sur
  chaque carte, est hors de vue par défaut.
- **Correctif :** sous `lg`, ne faire défiler que la liste des champs (`dl`) ; sortir du défilement le pied (état des deux parties, bouton,
  mention). Variante : carte repliée par défaut sous `lg` (ligne « Récapitulatif à confirmer · ⟨proposé par⟩ » + bouton « Lire et répondre » qui
  l'ouvre en feuille pleine largeur). Même traitement côté agent (`agent-recap-classes.ts:7`) pour la mention.

### J3 — Une carte remplacée dit « en attente » pour une partie qui n'a jamais répondu
- **Où :** `recap-view.ts:100-103` ; `agent-recap-view.ts:365-366` ; icône `ClockIcon` (`RecapSection.tsx:181`, `AgentRecapSection.tsx:146`).
- **Scénario :** le commercial remplace le récapitulatif ; la marque avait donné son accord sur l'ancien, la créatrice jamais. En dépliant
  « 1 récapitulatif remplacé », la créatrice lit « Créateur (vous) · en attente » avec une horloge : elle croit devoir encore répondre
  sur cette carte (où aucun bouton n'existe).
- **Correctif :** sur une carte remplacée, une partie sans accord affiche « sans réponse » / « no answer » avec une icône neutre (tiret), pas
  l'horloge ; l'accord donné reste « d'accord le ⟨date⟩ ». Clés `recap.noAnswer` FR/EN et `agentRecap.card.noAnswer`.

### J4 — Alerte : l'action risquée est la primaire
- **Où :** `AgentComposer.tsx:143-161` (« Modifier » `secondary`, « Envoyer quand même » `primary`).
- **Scénario :** l'agent pressé voit le vert à droite et clique « Envoyer quand même » sans lire la phrase. Le vert est l'action principale
  de la marque (`CLAUDE.md` §4) ; ici la sûre est « Modifier ».
- **Correctif :** « Modifier » en `primary`, « Envoyer quand même » en `secondary`. Garder focus initial, ordre et textes. Le journal
  `amount_warning.overridden` reste inchangé.

### J5 — Refus d'un montant dans le récapitulatif : le focus reste sur « Proposer », le message est hors de vue
- **Où :** `AgentRecapDialog.tsx:61-72` (le focus n'est déplacé que pour `invalid`) ; `use-agent-recap-draft.ts:122-133`.
- **Scénario :** le commercial colle « 1 500 € » dans « Livrables ». Aucune détection côté front (règle unique, RG166) : le refus vient
  toujours du serveur, donc **c'est le cas courant**. La fenêtre `wide` fait défiler quatre zones ; `ErrorNotice` (annoncée) est en haut,
  le champ marqué en erreur plus bas, le focus sur le bouton du pied. À 1 024 × 768 px, il ne voit rien changer.
- **Correctif :** après `refused` avec champs repérés (`flaggedFieldsOf`), mettre le focus sur le premier champ repéré
  (`fields.current[first]?.focus()`), comme pour `invalid`. Le message du champ est déjà relié par `aria-describedby`.

## Constats « avant production »
- **A1 — « Qui peut lire cet échange ? » absent d'un échange direct** (`ThreadScreen.tsx:532` : `!direct`). RG150 aligne l'échange sur l'aparté ;
  seule la ligne « Lu par INFLUXX. » (`composer.audience.direct`) le dit. Rétablir l'entrée avec un texte propre (sans nommer d'agent, RG149 :
  l'équipe, lecture journalisée, rien transmis à un autre membre) ; texte à faire valider par `expert-conformite-rgpd`.
- **A2 — Zone de récapitulatif défilante non atteignable au clavier** quand le membre a déjà répondu (plus de bouton dedans) :
  `recap-classes.ts:6`. Corrigé par J2 si le défilement disparaît ; sinon `tabIndex={0}` comme la zone des messages.
- **A3 — « Je suis d'accord » sans phrase sur sa portée.** Geste unique, non retirable, sans confirmation. Ajouter près du bouton « Votre
  accord ne peut pas être retiré ; si le récapitulatif change, on vous le redemandera. » (sans « contrat », « engagement »), et sur une carte
  qui en remplace une : « Remplace celui du ⟨date⟩ : les accords sont à redonner. » Libellé à valider avec le juriste (Q18).
- **A4 — Retour au clavier après l'ouverture depuis la fiche** (`AccountDirectExchange.tsx:77-92`) : le formulaire disparaît, le focus tombe
  sur `body`. Mettre le focus sur le lien « Ouvrir le fil » (ou le conteneur `tabIndex={-1}`).
- **A5 — File « Messages sans commercial » au gabarit `17b` §2, trois écarts** (`DirectQueueScreen.tsx`) : (a) colonne « Membre » = « Marque »
  ou « Créateur » seulement (`direct-queue-view.ts:28,76`), identique sur toutes les lignes, lien au même nom accessible partout ; le gabarit
  attend raison sociale et alias — à rouvrir avec le product-owner si le rôle seul est voulu par `modele.md` (les noms ne sont pas un
  coordonnée, D46) ; (b) vide : « Aucune entrée à traiter. » sans « La dernière a été traitée il y a ⟨durée⟩ » (`17b` §2.2 amendé) ; (c) ni
  pied « Page n », ni plafond écrit, ni tri/filtres, ni `j`/`k`/Entrée. Les compteurs, le délai visé et le marqueur « Délai de prise dépassé »
  en mots sont conformes.

## Constats « plus tard »
- Pas de ligne globale « Les deux parties sont d'accord » sur la carte (aujourd'hui lue à partir de deux lignes).
- État vide de « Conversations » (`ConversationsScreen.tsx:126-141`) : n'évoque pas « Écrire à INFLUXX » pour qui n'a aucune relation.
- Fenêtre d'objet : ne dit pas de s'abstenir d'e-mail et de téléphone dans l'objet ; à décider avec A.

## À contrôler en navigateur par `dev-react-node` (rien de ceci n'a été vu rendu)
1. 375 × 667 et 375 × 812 : carte à quatre champs, avant et après J2 ; fenêtre d'objet clavier ouvert ; bouton ≥ 2,75 rem.
2. 1 024 × 768 et 1 440 × 900 : fenêtre de récapitulatif (`wide`, quatre zones) et position du refus ; alerte sur fond du champ privé.
3. Anneau de focus visible sur « Modifier », « Envoyer quand même », « Je suis d'accord ».
4. Passage au lecteur d'écran de J1 (annonce après navigation, non écrasée par le focus du titre).

## Tokens et validation fondateur
Aucun nouveau token ni couleur ; rien à faire valider par le fondateur. Le skill `design-taste-frontend` n'existe pas dans ce dépôt :
revue faite avec `design-system-influx`.
