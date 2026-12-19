# Contrat d'interface, webhooks, interrupteur, environnements, tests

> Extrait de la skill `brevo-campaign`, lu à la demande.

## Limites de débit, idempotence et contrat d'interface *(section ajoutée le 2026-09-19)*

**Vérifié sur la documentation officielle Brevo le 2026-09-19. À revérifier avant toute
implémentation : ces valeurs dépendent du palier du compte et évoluent. Elles se lisent en
configuration, jamais en dur.**

| Catégorie d'appel | Limite indicative, palier « général » | Ce qui s'y trouve | Conséquence de conception |
|---|---|---|---|
| **Transactionnel** | ~1 000 requêtes/seconde | Envoi unitaire | Jamais le goulot |
| **Contacts** | ~10 requêtes/seconde, ~36 000/heure | Créer, mettre à jour, désinscrire, liste de suppression | Suffisant pour la file de leads |
| **Autres points d'accès** | **~100 requêtes/heure** | **Lister les segments, créer une campagne, la déclencher** | **C'est le vrai goulot** |

- **Interdiction d'une campagne par destinataire.** Un envoi de masse crée **une** campagne et la
  déclenche : deux appels, pas vingt mille. Boucler sur l'envoi unitaire épuiserait la catégorie la
  plus contrainte et masquerait le dépassement derrière des réessais.
- **Idempotence à deux niveaux.** Brevo accepte un en-tête **`Idempotency-Key`** sur l'envoi
  transactionnel, et renvoie un **`messageId`**. Cet en-tête est **utilisé** — mais **en complément
  d'une contrainte d'unicité dans notre propre base**, jamais à sa place : ni la fenêtre de validité
  ni le comportement exact de l'idempotence du fournisseur ne nous appartiennent. **On ne s'en remet
  jamais à un tiers pour une garantie qu'on peut tenir soi-même.**
- **Respect du délai de temporisation renvoyé par Brevo** en cas de dépassement (`429`), sinon
  temporisation exponentielle **avec gigue** et plafond. Aucune rafale non contrôlée.
- **Contrat étroit** : le code n'expose pas « l'API Brevo » mais **huit opérations nommées**, dans
  un module unique. Changer de fournisseur doit revenir à réécrire un module, pas à irriguer tout
  le code. Un contrôle automatisé vérifie qu'aucun appel n'existe hors de ce module.

## Webhooks entrants : Brevo ne signe pas *(section ajoutée le 2026-09-19)*

> **Constat vérifié le 2026-09-19 : Brevo ne signe pas ses webhooks.** Ni HMAC, ni JWT, ni en-tête
> de signature. Ce qui est offert : plages d'adresses IP publiées, authentification basique dans
> l'URL, jeton porteur, **en-têtes personnalisés**.
>
> **L'ancienne exigence « signature validée » de cette skill et de l'agent
> `expert-integrations-api` était donc inapplicable.** Exiger une signature qui n'existe pas ne
> protège rien : cela fait seulement croire que le point d'entrée est vérifié.

**Six compensations, toutes obligatoires et cumulatives :**

1. **Jeton partagé en en-tête personnalisé**, long, aléatoire, comparé **en temps constant**, en
   variable d'environnement, **rotatif avec deux valeurs acceptées** pendant la bascule — sinon une
   rotation perd des désinscriptions, ce qui est un manquement.
2. **Chemin d'accès non devinable**, dédié, non indexé, jamais publié.
3. **Restriction aux plages d'adresses IP** publiées par Brevo, rafraîchies et surveillées.
4. **Fenêtre d'horodatage** : rejet de tout événement daté de plus de 15 minutes — c'est ce qui
   empêche le rejeu d'une capture ancienne.
5. **Idempotence** par identifiant de message + type d'événement + horodatage : un événement déjà vu
   est ignoré, sans erreur.
6. **Aucune preuve ni décision irréversible fondée sur le seul contenu du webhook.** Ce qui
   **retire un droit** (désinscription, plainte, rebond dur) est appliqué tel quel — c'est
   conservateur, le pire qu'un faux événement puisse faire est d'arrêter d'écrire à quelqu'un. Ce
   qui **crée une preuve** (la livraison confirmée d'un e-mail de mise en relation) est
   **revérifié par un appel sortant** avant d'être inscrit au registre.

Le récepteur **accuse réception vite et traite après** : un traitement lent fait recommencer le
fournisseur et multiplie les doublons. Tout événement d'un type inconnu est **accepté, journalisé et
ignoré**, jamais rejeté : une évolution de Brevo ne doit pas faire tomber le récepteur.

**Cet écart est soumis à `expert-cybersecurite` (veto)** — voir
`docs/mvp/16-backoffice-emails-brevo.md` §M6 et **Q3**.

## Interrupteur d'urgence *(section ajoutée le 2026-09-19)*

Un `admin` doit pouvoir **tout arrêter en un geste**, sans redéploiement, avec motif obligatoire.

| Niveau | Ce qui s'arrête | Ce qui continue |
|---|---|---|
| **Marketing suspendu** | Les trois sources, les scénarios de nurturing, et **les envois en fenêtre d'annulation, qui sont annulés** | **Tous les e-mails transactionnels** |
| **Tout suspendu** | Ce qui précède, plus les transactionnels non critiques, **mis en attente et non perdus** | **Le code de connexion et les alertes critiques internes** |

- **Le code de connexion n'est jamais coupé par l'interrupteur.** C'est une règle, pas une option de
  configuration : le couper reviendrait à fermer la plateforme à tous ses membres pour régler un
  problème de réputation.
- **Déclenchement automatique** sur : taux de plainte au-delà du seuil (valeur d'attente 0,3 % sur
  24 h), rebond dur au-delà du seuil (5 % sur un envoi), ou **clé d'accès refusée** — car on ne sait
  alors plus ce qui part. **L'automatisme suspend, il ne reprend jamais seul.**
- **La reprise est humaine, motivée, journalisée et alertée**, et un bandeau permanent signale
  l'état suspendu tant qu'il dure. Les envois annulés par l'interrupteur **ne repartent jamais
  automatiquement**.

## Garde-fou d'environnement

> **D70 (2026-10-18).** `staging` se comporte comme la production : envois réels par le compte
> Brevo de `staging`, sans redirection. Les règles ci-dessous sur le mode désactivé ou redirigé
> valent désormais pour la pile locale, la CI et les tests ; pour `staging`, elles décrivent l'état
> d'avant la bascule (`archives/jalons/d70-plan.md`). Restent vrais partout : clé de production seulement en
> production, aucune donnée de production ailleurs, bandeau d'environnement.
>
> **Un e-mail réellement envoyé depuis un environnement de test est un incident.** Le risque est
> aggravé depuis A4 : le backoffice peut désormais déclencher des envois, y compris de masse.

- **Clés distinctes par environnement**, la clé de production n'existe jamais ailleurs qu'en
  production (skill **`env-secrets`**).
- Hors production : intégration **désactivée** (valeur par défaut), ou envoi **redirigé** vers une
  liste fermée d'adresses internes autorisées. Jamais de destinataire réel. **La substitution se
  fait au dernier moment, juste avant l'appel sortant**, et elle est journalisée avec l'adresse
  d'origine.
- *(Ajouté le 2026-09-19.)* **Le service refuse de démarrer** si un envoi réel est configuré hors
  production, ou si les trois sous-domaines d'envoi ne sont pas authentifiés. **Un refus de
  démarrage, pas un avertissement** : un avertissement se lit une fois, puis s'ignore.
- *(Ajouté le 2026-09-19.)* **Aucune donnée de production dans un autre environnement** : les
  adresses de `staging` sont **synthétiques**. Le mode redirigé est une **seconde** ceinture, pas
  la première.
- **Bandeau d'environnement visible en permanence** dans un backoffice non production, avec un
  **libellé écrit** — jamais une simple couleur.
- **La saisie libre est désactivée hors production**, sans exception : **absente**, avec une phrase
  qui explique pourquoi — ni redirigée, ni « désactivée mais visible ».
- Tout envoi réel constaté depuis un environnement de test **se déclare comme incident** :
  coupure de la clé, recensement des destinataires atteints, information des personnes si
  nécessaire, consignation écrite, revue en réunion de sécurité.

## Tests

Aucun test ne touche Brevo réellement. Doublure obligatoire, dont le contrat est figé par des
**échanges enregistrés** — requête et réponse réelles, capturées une fois, expurgées de tout secret.
Couvrir : consentement absent, **consentement retiré entre la constitution du segment et l'envoi**,
service indisponible, limite de débit avec délai de temporisation respecté, **clé refusée**, rejeu
(idempotence), désinscription propagée, **webhook rejoué**, **webhook au jeton invalide**,
**webhook hors fenêtre d'horodatage**, **annulation dans la fenêtre (aucun appel sortant n'a eu
lieu)**, **écart de volume au-delà du seuil**, **interrupteur d'urgence (le code de connexion part
toujours)**, **mode redirigé (aucun destinataire réel)**, et **refus de démarrage hors production**.
Liste complète : `docs/mvp/16-backoffice-emails-brevo.md` §M7.
