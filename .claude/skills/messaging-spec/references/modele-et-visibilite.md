# Modèle, visibilité, présence des agents

> Extrait de la skill `messaging-spec`, lu à la demande.

## Étape 2 — Poser le modèle

À spécifier systématiquement, sans en sauter un :

| Objet | Ce qu'il porte au minimum |
|---|---|
| **Conversation** | La mise en relation d'origine, la campagne concernée, l'état du fil, la date d'ouverture |
| **Participant** | La personne, **son rôle** (marque, créateur, commercial), **sa date d'entrée**, sa date de sortie éventuelle |
| **Message** | Son auteur réel, son horodatage, son contenu, son état de délivrance |
| **Lecture** | Qui a lu, quoi, quand — y compris les lectures d'agents **non participants** (étape 6) |

**Règles non négociables :**

1. **Une conversation a trois participants dès l'origine** : la marque, le créateur, le commercial
   responsable. Le commercial n'est pas un observateur ajouté après coup, c'est un participant de
   première classe.
2. **L'ajout d'un agent en cours de route est un événement visible** : message système horodaté
   dans le fil (« Thomas — INFLUXX a rejoint la conversation le 14 mars à 10 h 12 »). **Jamais un
   ajout silencieux.** Le départ d'un participant suit la même règle.
3. **L'auteur réel d'un message est immuable.** Aucun mécanisme d'écriture « au nom de » quelqu'un
   d'autre n'existe, pour personne, y compris un administrateur.
4. Le modèle de données correspondant se spécifie avec `supabase-schema` — pas ici.

---

## Étape 4 — Spécifier la visibilité, avant et après la révélation

L'anonymat ne survit pas à l'ouverture de la conversation : la révélation d'identité est l'**effet
de la seconde acceptation des parties, après la validation du commercial** (D45), jamais une action
libre de l'utilisateur. Elle révèle l'identité, **jamais l'e-mail ni le téléphone** (D46). Mais le fil doit **rappeler en
permanence ce qui a été révélé, à qui, et quand**.

| Donnée | Avant validation | Après ouverture de la conversation |
|---|---|---|
| Thématiques, pays, audience en tranches, formats, badge (tarifs : renvoyés en V2, aucun n'est saisi ni affiché au pilote, D78) | Visible | Visible |
| Portfolio (visuels modérés) | Visible | Visible |
| Pseudo, `@`, liens réseaux, captures d'écran du créateur | **Masqué** | Révélé, horodaté |
| Identité de la marque | Visible | Visible |
| **Coordonnées directes des deux côtés** (e-mail, téléphone, site de contact) | **Masqué** | **Reste masqué dans le produit** |

**Règles non négociables :**

8. **Le masquage des coordonnées est symétrique.** Un e-mail affiché sur un profil marque est
   exactement le même vecteur de contournement qu'un `@` affiché sur un profil créateur. Toute
   spécification qui protège un seul côté est incomplète.
9. **La révélation est horodatée et journalisée** : c'est la preuve d'intermédiation
   (cf. `intermediation-tracking`). Elle n'est jamais rétroactive et ne s'annule pas.
10. **Le fil affiche un rappel permanent de la révélation** en en-tête : quelles identités ont été
    révélées, à quelle date, au titre de quelle campagne. Pas une note perdue dans l'historique.
11. La révélation déclenche un **e-mail de confirmation aux deux parties** avec la référence de la
    mise en relation. C'est autant une confirmation professionnelle attendue qu'une preuve.

---

## Étape 6 — Encadrer la présence et la lecture des agents INFLUXX

### Le commercial dans le fil

17. **Identification obligatoire et constante** au format « Prénom — INFLUXX », avec une marque
    visuelle de rôle distincte des deux parties (couleur et libellé, jamais la couleur seule, cf.
    `design-system-influx`).
18. **Interdiction absolue d'un message qui semble venir d'une des parties.** Pas d'écriture
    déléguée, pas de message anonyme « INFLUXX », pas de compte générique.
19. Chaque intervention du commercial est tracée avec son identité réelle, y compris s'il agit
    depuis le backoffice.

### La lecture par un agent non participant

Au MVP, **tous les commerciaux peuvent lire toutes les conversations**. C'est assumé : l'équipe
est petite, la continuité de service prime, et un fil bloqué parce que son commercial est absent
coûte une affaire.

20. **Règle non négociable : toute lecture d'une conversation par un agent non participant est
    journalisée** — qui, quand, quelle conversation. Sans exception, y compris pour un
    administrateur.

Pourquoi cette règle vaut d'être défendue, même quand elle paraît lourde :

- C'est une **exigence légale et contractuelle** : les CGU annoncent une supervision ; une
  supervision non tracée est une promesse invérifiable.
- C'est une **exigence de confiance** vis-à-vis des deux populations, qui négocient des montants
  dans ce fil.
- C'est surtout la **base technique du contrôle d'accès de demain**. Le jour où les commerciaux
  auront un portefeuille de clients, le passage d'« on trace tout » à « on n'autorise que son
  portefeuille » ne sera qu'un changement de règle d'accès sur un journal déjà en place. Si la
  journalisation n'existe pas dès le premier jour, ce passage devient une reprise de données.

Voir `security-rgpd-audit` pour la revue, et `backoffice-ops` pour la restitution de ce journal.

