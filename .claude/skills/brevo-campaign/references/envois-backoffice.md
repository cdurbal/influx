# Envois déclenchés depuis le backoffice

> Extrait de la skill `brevo-campaign`, lu à la demande.

## Envois déclenchés depuis le backoffice

> **Correction du 2026-09-18 (arbitrage A4 du fondateur).** L'envoi d'e-mails depuis le backoffice
> **fait partie du périmètre du MVP** (Lot 5). La formulation précédente de cette skill — envois
> « prévus juste après le MVP », l'équipe envoyant en attendant depuis l'interface Brevo — **est
> abrogée**. Elle renvoyait à `docs/cadrage-mvp.md`, lui-même remplacé par
> `docs/mvp/00-cadrage-mvp-v2.md`. La spécification détaillée est
> `docs/mvp/16-backoffice-emails-brevo.md`, produite par `expert-marketing`,
> `expert-integrations-api` et `expert-conformite-rgpd`.

Les agents envoient depuis le backoffice à partir de **trois sources de destinataires** distinctes,
qui n'ont ni la même base légale ni les mêmes garde-fous.

### Les trois sources de destinataires

| Source | Base légale | Contrôles obligatoires | Volume |
|---|---|---|---|
| **Contacts plateforme** — segment INFLUXX construit sur les attributs ci-dessus | **Consentement** recueilli à l'inscription (case non pré-cochée, date et source enregistrées) | Consentement **revérifié au moment de l'envoi**, jamais à la constitution du segment — il a pu être retiré depuis · liste de suppression appliquée · **langue et pays du contact respectés** (version FR ou EN, règles locales) · rebonds durs écartés · cadence vérifiée | **Masse** |
| **Segment Brevo** — segment défini et maintenu dans Brevo | Consentement **côté Brevo** : sur ce périmètre, **Brevo fait foi** | Segment **lu au moment de l'envoi**, jamais figé à l'avance · **jamais recopié dans la base INFLUXX**, ni les adresses ni les personnes · **volume affiché avant confirmation**, avec la mention « chiffre annoncé par Brevo, non vérifié par INFLUXX » · cadence portée par une condition d'exclusion **dans le segment Brevo** · *(ajouté le 2026-09-19)* **le segment figure dans une liste fermée de segments autorisés** tenue par INFLUXX · *(ajouté le 2026-09-19)* **une liste d'exclusion INFLUXX est jointe à tout envoi de cette source** | **Masse** |
| **Saisie libre** — l'agent tape une adresse | **Aucune. C'est de la prospection.** Elle s'apprécie au cas par cas et pays par pays | **Envoi unitaire uniquement** : une adresse, jamais de liste collée ni d'import · **plafond par agent et par jour** · **adresse professionnelle uniquement** · **motif obligatoire saisi par l'agent**, conservé · **lien de désinscription obligatoire** · **journalisation nominative** (agent, adresse, motif, modèle, horodatage) · **l'adresse part en liste de suppression, jamais dans la base de contacts** · réservée à un rôle habilité (`agent` et `admin` restent distincts) | **1** |

Quatre règles transverses :

- **Une seule source par envoi.** Mélanger un segment consenti et des adresses prospectées rendrait
  la base légale indémontrable.
- **Les trois sources partagent le même journal d'envoi** et la même règle de cadence.
- *(Ajouté le 2026-09-19.)* **Aucun segment improvisé n'est envoyable.** Un segment Brevo n'est
  utilisable que s'il figure dans une **liste fermée de segments autorisés**, tenue dans une table
  de référence d'INFLUXX et alimentée par `expert-marketing` avec l'accord
  d'`expert-conformite-rgpd`. Chaque entrée porte sa population, sa base légale documentée, et
  **si elle porte la condition d'exclusion de cadence**. Sans cette liste, n'importe quel segment
  créé à la main chez Brevo devient envoyable en deux clics depuis le backoffice — c'est
  exactement le trou que A4 cherchait à fermer.
- *(Ajouté le 2026-09-19.)* **Une liste d'exclusion INFLUXX est jointe à *tout* envoi de source
  « segment Brevo ».** Elle contient les désinscrits, les plaintes, les adresses injoignables, les
  comptes supprimés et les adresses déjà prospectées. **Un envoi de cette source sans liste
  d'exclusion est un défaut bloquant** : c'est la seule protection d'INFLUXX sur un périmètre qu'il
  ne lit pas.

> **Les conditions exactes et les plafonds de la saisie libre relèvent de D35**, arbitrée par
> `expert-conformite-rgpd` (**veto**) et le fondateur. Tant que D35 est ouverte, aucune valeur de
> plafond n'est écrite en dur : elle est **lue dans la configuration**, modifiable sans
> redéploiement, et chaque modification est journalisée.

### Cadence maximale par contact

Un contact ne doit pas être sur-sollicité, quelle que soit la source qui l'atteint.

| Règle | Valeur par défaut **proposée** |
|---|---|
| E-mails marketing par contact, sur 7 jours glissants | **2** |
| E-mails marketing par contact, sur 30 jours glissants | **6** |
| Délai minimal entre deux e-mails marketing au même contact | **48 h** |

- Ces valeurs sont **proposées, pas tranchées** : à confirmer par `expert-marketing` et
  `expert-conformite-rgpd`, rattachées à **D35**. Elles vivent en configuration, pas dans le code.
- **Toutes sources confondues** : un contact touché par un segment Brevo puis par un segment INFLUXX
  a bien reçu deux e-mails.
- **Les e-mails transactionnels ne sont pas comptés** (exécution du service). Ils ne doivent jamais
  servir de véhicule promotionnel pour contourner la cadence.
- Un contact au-delà du plafond est **écarté automatiquement** ; l'agent voit le nombre d'écartés et
  le motif, et l'écartement est journalisé. Ce n'est pas une erreur.

> **Limite assumée sur la source « segment Brevo ».** INFLUXX ne lit pas les destinataires d'un
> segment Brevo : il **ne peut donc pas** y vérifier la cadence contact par contact. La cadence y
> est portée **côté Brevo**, par une condition d'exclusion du segment appuyée sur deux attributs de
> contact **tenus à jour par INFLUXX** : `dernier_envoi_marketing_le` et `nb_envois_marketing_30j`.
> Les contacts présents dans Brevo mais inconnus d'INFLUXX ne sont couverts que par cette condition.
> Cette limite est documentée et acceptée ; il revient à `expert-marketing` d'intégrer la condition
> d'exclusion à chaque définition de segment.

### Mécanique d'envoi

1. **Choix de la source** — une seule parmi les trois — et du périmètre.
2. **Choix du modèle** et **aperçu obligatoire**, rendu réel, **dans les deux langues** si le
   périmètre est mixte. Aucun envoi possible sans aperçu affiché.
3. **Calcul du volume au moment de l'envoi** (pas à la constitution du segment) et **affichage
   détaillé des écartés par motif** : sans consentement, désinscrits, rebonds durs, en liste de
   suppression, hors cadence, langue ou pays non couverts.
4. **Double confirmation** : deux actions distinctes et de nature différente — par exemple une case
   de confirmation explicite **puis** la ressaisie du volume ou du nom du segment. Jamais deux clics
   au même endroit. Un envoi de masse ne part jamais d'un seul geste.
5. **Fenêtre d'annulation de 5 minutes** après le lancement : l'envoi est mis en attente et
   réellement annulable, sans effet, depuis le backoffice. L'annulation est journalisée.
   *(Précisé le 2026-09-19 — c'est ce qui rend l'annulation réelle plutôt que cosmétique.)*
   **Rien n'est transmis à Brevo pendant la fenêtre.** Le compte à rebours est visible depuis
   **n'importe quel écran** du backoffice, **n'importe quel agent ou administrateur peut annuler**
   (pas seulement l'auteur), et fermer le navigateur n'annule rien et n'empêche pas d'annuler
   depuis un autre poste.
5 bis. **Recalcul du périmètre à la fin de la fenêtre** *(ajouté le 2026-09-19)*. Cinq minutes
   suffisent à ce que quelqu'un se désinscrive : les destinataires devenus inéligibles sont écartés,
   avec leur motif au journal. **Si le volume recalculé s'écarte de plus d'un seuil du volume
   confirmé** (valeur d'attente : 10 % ou 50 destinataires, le plus petit des deux), **l'envoi ne
   part pas** : il est bloqué, alerté, et une **nouvelle confirmation** est exigée. Un tel écart en
   cinq minutes signifie que le périmètre n'était pas celui qu'on croyait.
6. **Journalisation nominative** : qui, quand, quelle source, quel segment ou quelle adresse, quel
   volume, quel modèle, quelle langue, le motif s'il s'agit d'une saisie libre, et l'annulation
   éventuelle.
7. **Remontée des résultats** dans le backoffice : ouvertures, clics, désinscriptions, rebonds,
   plaintes.
8. **Toute désinscription remonte immédiatement** dans INFLUXX et vaut retrait du consentement.
