# Les trois priorités d'envoi

> Extrait de la skill `lead-pipeline`, lu à la demande.

## Les trois priorités d'envoi *(section ajoutée le 2026-09-19)*

Tout ce qui sort du pipeline sous forme d'e-mail porte **une priorité, explicite et choisie** :

| Priorité | Contenu | Chemin | Traitement |
|---|---|---|---|
| **`P0`** | **Code de connexion** (**D37**), alertes critiques internes (connexion au compte de secours, rupture de chaîne du registre) | **Chemin dédié.** N'entre **jamais** dans la file partagée avec les synchronisations de contacts (`05` RG59) | Tentative **immédiate**, dans la requête. **Aucun réessai automatique** : l'échec s'affiche à la personne avec sa cause, et c'est elle qui redemande (`05` RG60, RG64) |
| **`P1`** | Preuves, décisions, confirmations : e-mail de révélation d'identité, refus motivé, badge, décision de campagne, demandes RGPD | `outbox_events` (**D18**) | Devant les `P2` et devant les synchronisations ordinaires. Réessais du calendrier de `05` RG79, échec définitif alerté |
| **`P2`** | Notifications et récapitulatifs : nouveau message, rappel, récapitulatif quotidien d'un agent | `outbox_events` | Tolérance au retard assumée |

### La colonne de priorité, et ce qu'elle garantit vraiment

**`leads.transactional_sends.priority`, `not null`, sans valeur par défaut**, liste fermée.

- **Sans défaut, délibérément.** Une valeur par défaut ferait hériter tout nouveau point d'appel
  d'une priorité que personne n'a choisie. Le jour où quelqu'un ajoute un chemin d'envoi du code de
  connexion, celui-ci deviendrait **silencieusement `P2`** — et personne ne le verrait avant qu'un
  membre n'appelle pour dire qu'il ne peut plus se connecter. Forcer la décision à chaque point
  d'appel **est** l'objet de cette colonne.
- **Ce que la base garantit : la reconnaissance, pas le comportement.** Il faut le dire sans
  détour, parce que l'inverse est la fausse sécurité la plus courante. Aucune contrainte SQL ne
  peut exprimer « un envoi `P0` part toujours, même interrupteur d'urgence actionné » : c'est une
  propriété du **worker**, pas d'une ligne. La base garantit seulement qu'un envoi `P0` est
  **toujours identifiable sans ambiguïté**. Ce sont donc **trois mécanismes distincts** :

| Qui | Ce qu'il tient |
|---|---|
| **La base** | Un envoi `P0` est reconnaissable : colonne obligatoire, liste fermée, aucun défaut |
| **Le worker et l'API** | `P0` emprunte le chemin dédié, passe devant tout, et **n'est jamais coupé par l'interrupteur d'urgence** (`16` RG122) |
| **Le test** | Il prouve que les deux précédents font ce qu'ils annoncent, sinon la règle n'est qu'une intention |

### Ordre entre `P0` et les révocations prioritaires (règle 7)

La règle 7 fait passer `consent.revoked` et `account.deleted` devant toute la file — priorité 0
dans `outbox_events` (`05` RG78). La question se pose donc : **qui passe en premier ?**

> **`P0` passe devant les révocations. Et les deux ne se croisent presque jamais.**

Deux raisons, dans cet ordre :

1. **Ils ne sont pas dans la même file.** `P0` a un chemin dédié ; les révocations vivent dans
   `outbox_events`. Ils ne se disputent ni les mêmes lignes, ni le même verrou. La seule ressource
   réellement partagée est le **budget de débit du fournisseur** — et encore : chez Brevo, l'envoi
   transactionnel et la mise à jour de contact relèvent de **deux catégories de limites
   distinctes** (`16` §M2). L'arbitrage est donc **rare**, et c'est déjà une réponse.
2. **Quand il a lieu, les horizons départagent.** Un code de connexion se compte en **secondes** :
   quelqu'un attend devant son écran, et le retard est une **indisponibilité constatée**. Une
   révocation se compte en **minutes** : l'objectif est une prise en charge **sous 5 minutes**
   (`05` RG92). Laisser passer un code de connexion devant une révocation coûte à celle-ci quelques
   secondes sur un budget de cinq minutes — sans effet. L'inverse enferme quelqu'un dehors. Et
   faire attendre le code ne rendrait la révocation **ni plus rapide, ni plus conforme**.

**Ordre complet, à respecter par les consommateurs :**
`P0` → révocations et suppressions (priorité 0) → `P1` → `P2` → synchronisations de contact
ordinaires.

### Indépendance des consommateurs, jusqu'au budget de débit

La règle 4 (« un échec Brevo ne bloque pas Apollo ») ne suffit plus : **les deux consommateurs les
plus susceptibles de se gêner s'adressent au même fournisseur.**

- **Une panne ou une saturation de la synchronisation de contacts ne doit jamais retarder un
  e-mail transactionnel**, même chez le même fournisseur. Chez Brevo, la catégorie « contacts »
  plafonne autour de **10 requêtes par seconde** quand la catégorie « transactionnel » en supporte
  environ **mille** (`16` §M2, vérifié le 2026-09-19) : les confondre dans un même compteur de
  débit ferait attendre un code de connexion derrière une file de mises à jour de contact, **sans
  la moindre nécessité technique**.
- Conséquence de conception : **un budget de débit et une temporisation par catégorie
  d'appel**, jamais un compteur global. Un `429` sur les contacts ne ralentit pas les envois.
- **Une panne totale d'Apollo n'a aucun effet sur les e-mails**, ni sur Brevo. C'est la règle 4,
  rappelée ici parce qu'elle est régulièrement perdue au moment d'écrire le worker.
- **Aucun appel externe n'est jamais effectué en tenant un verrou de transaction** (**D18**) :
  c'est ce qui empêche un fournisseur lent de bloquer la file entière.

### Ce que voit le backoffice

Les envois `P0` ont leur propre suivi, distinct de celui des leads : **six indicateurs de
délivrabilité du code de connexion** avec leurs seuils, et une alerte immédiate au dépassement
(`16` RG98, RG99, alerte **AL48** de `15`). Un `P0` lent ne se découvre pas par une réclamation.

### Les tests attendus — à reporter à `testeur` (document `18`)

> **Sans ces tests, tout ce qui précède est une intention.** La règle 11 dit explicitement
> qu'aucune contrainte de base ne tient le comportement du `P0` : il n'y a donc **que** le test
> pour le démontrer. Un pipeline dont la priorité n'est pas testée est un pipeline dont la
> priorité n'existe pas.

| # | Test | Ce qu'il doit démontrer |
|---|---|---|
| **T1** | **Le `P0` ne passe pas par la file partagée** | Une demande de code de connexion **n'écrit aucune ligne** dans `outbox_events`. Test structurel, pas de mise en scène |
| **T2** | **Priorité obligatoire** | Insérer un envoi **sans priorité** échoue. Un nouveau point d'appel ne peut pas hériter d'un défaut |
| **T3** | **File saturée, code délivré** | Avec quelques milliers d'événements en attente dans `outbox_events`, un code de connexion part **dans le même ordre de grandeur de délai** qu'avec une file vide |
| **T4** | **Interrupteur d'urgence actionné, code délivré** | Niveau « tout suspendu » : les `P1` et `P2` sont en attente, **le code de connexion et les alertes critiques internes partent** (`16` RG122) |
| **T5** | **Saturation des contacts, envois intacts** | Une réponse `429` sur la catégorie « contacts » **ne ralentit aucun envoi transactionnel** : budgets de débit séparés (règle 12) |
| **T6** | **Panne totale d'Apollo** | Aucun effet mesurable sur le délai des e-mails ni sur Brevo (règle 4) |
| **T7** | **Ordre `P0` → révocation → `P1` → `P2`** | Les quatre émis à la même seconde sortent dans cet ordre |
| **T8** | **Une révocation reste dans son objectif** | Même avec des `P0` qui la doublent en continu, une révocation est prise en charge **sous 5 minutes** (`05` RG92). C'est le test qui empêche la règle « `P0` d'abord » de dégénérer en famine |
| **T9** | **Aucun appel externe sous verrou** | Un fournisseur volontairement lent ne bloque ni la file, ni les autres consommateurs (**D18**) |
| **T10** | **Le `P0` ne se rejoue pas tout seul** | Un échec d'envoi de code **ne crée aucune tentative automatique** : l'échec est affiché, la personne redemande (`05` RG60) |

**T8 mérite une phrase d'explication**, parce que c'est le test que l'on oublie : faire passer
`P0` devant crée mécaniquement un **risque de famine** pour ce qui est derrière. Il est ici
théorique — le volume de codes de connexion est sans commune mesure avec la capacité d'envoi — mais
une règle de priorité sans test de famine est une règle qui se retourne un jour contre une
obligation légale.
