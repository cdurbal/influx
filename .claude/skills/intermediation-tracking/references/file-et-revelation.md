# File de validation et révélation d'identité

> Extrait de la skill `intermediation-tracking`, lu à la demande.

## Étape 3 — La file de validation

Rien ne circule entre deux membres sans l'accord d'un commercial (A9). La file est donc le goulot
d'étranglement du produit **et** son mécanisme de protection.

1. **Entrée.** Les déclencheurs 1 et 2 créent une entrée en `pending_review`, avec `sla_due_at`
   calculé à la création.
2. **Prise en charge, avec verrou anti-double-traitement.** Le passage `pending_review → in_review`
   est une **transition conditionnelle atomique** : la mise à jour ne réussit que si le statut est
   encore `pending_review` (ou sélection `FOR UPDATE SKIP LOCKED`). Le second commercial reçoit un
   message clair (« déjà prise en charge par <nom> »), jamais un écran d'erreur ni un doublon.
   Deux commerciaux qui répondent à la même marque, c'est une perte de crédibilité immédiate.
3. **Attribution.** `owner_agent_id` est figé à la décision. Une réattribution est possible, avec
   auteur, date et motif journalisés — pas une simple mise à jour de colonne.
4. **Refus avec motif typé.** Liste fermée proposée, à valider par `product-owner` :
   `off_topic` · `budget_mismatch` · `creator_unavailable` · `campaign_closed` · `duplicate` ·
   `account_suspended` · `suspected_circumvention` · `country_out_of_scope` · `other`
   (commentaire interne obligatoire si `other`). Un motif libre non typé rend toute statistique de
   refus inexploitable, et c'est cette statistique qui dira ce qui manque au produit.
5. **SLA (D39, tranchée le 2026-09-18).** Le délai de la file est le **premier risque produit** :
   une demande qui attend 48 h tue la conversion et renvoie les parties se chercher ailleurs.
   **Décision sous 1 jour ouvré** ; objectif interne de prise en charge sous 4 heures ouvrées
   (`13` RG17).
6. **Dépassement du SLA.** Trois effets, tous obligatoires :
   - l'initiateur est **informé honnêtement** (« votre demande est toujours en cours de traitement »),
     jamais laissé dans le silence ;
   - une alerte remonte au backoffice et à l'administrateur (escalade recommandée à J+1) ;
   - **aucune expiration au seul écoulement du délai (D49, 2026-09-24).** L'entrée reste en file,
     marquée hors délai, jusqu'à décision. Une demande qui disparaît sans mot est une promesse
     rompue.

---

## Étape 4 — La révélation d'identité

C'est **l'effet de la seconde acceptation des parties, après la validation du commercial** (D45,
2026-09-24) — jamais un bouton « révéler ». C'est aussi la preuve d'intermédiation : l'instant où
INFLUXX livre ce qui a de la valeur. Ce qui est révélé : l'**identité** de chaque partie, **jamais
son e-mail ni son téléphone** (D46).

### Ce qui se produit au même instant, dans une seule transaction

1. `identity_revealed_at = now()` — écriture **write-once**.
2. **Écriture d'un événement chaîné** `identity_revealed` dans le registre (étape 5).
3. **Création de la conversation** et de ses **trois participants** : la marque, le créateur, le
   commercial — visible et nommé dès le premier message.
4. **Envoi d'un e-mail transactionnel aux deux parties**, portant :
   la référence `MER-2026-000123`, la date et l'heure avec fuseau, le nom des deux parties, **le nom
   du commercial INFLUXX qui suit l'affaire**, la campagne concernée, la version de CGU applicable à
   chacun et un lien vers la conversation.
5. **Conservation du `messageId`** renvoyé par le prestataire d'envoi, rattaché à l'`introduction`.

Si l'envoi de l'e-mail échoue, il est **rejoué** (pipeline `lead-pipeline`) ; l'échec définitif est
une alerte backoffice, jamais un silence. Une mise en relation sans e-mail confirmé est une mise en
relation sans preuve externe.

### Pourquoi l'e-mail est la preuve la plus forte, et la moins chère

Dis-le franchement, c'est un argument de conception :

- **Il sort du système d'INFLUXX.** Une copie est conservée par le prestataire d'envoi, par les
  serveurs de messagerie des deux parties et souvent par les parties elles-mêmes. INFLUXX ne
  contrôle aucune de ces copies — c'est précisément ce qui leur donne de la valeur.
- **Il est horodaté par des tiers**, dans ses en-têtes, hors de toute base que nous administrons.
- **Il a été reçu par les deux parties au moment des faits**, qui pouvaient le contredire sur le
  champ. Un destinataire qui ne conteste pas une mise en relation le jour où on la lui annonce aura
  du mal à en nier l'existence dix-huit mois plus tard.
- **Il coûte une fraction de centime**, et il est de toute façon attendu : c'est la confirmation
  professionnelle normale d'une mise en relation, pas seulement un dispositif de preuve.

Comparé à tout ce qu'on pourrait construire en interne, c'est le meilleur rapport valeur probante /
coût du MVP. **Aucun raccourci sur cet e-mail.**

### Le consentement, et le cas particulier de la proposition INFLUXX

> **La proposition INFLUXX court-circuite la file de validation, mais elle ne court-circuite pas le
> consentement des parties.**

Pour les déclencheurs 1 et 2, l'initiateur a accepté à l'écran au moment de sa demande ; l'autre
partie accepte avant de découvrir l'identité.

Pour le déclencheur 3, **aucune des deux parties n'a rien demandé** : on ne peut leur opposer une
acceptation qu'elles n'ont pas donnée, et on ne peut pas non plus leur révéler l'identité de l'autre
sans leur accord. Mécanisme recommandé :

| Moment | Ce qui existe | Ce qui est visible |
|---|---|---|
| Le commercial crée la proposition | L'`introduction` existe, statut `approved`, `owner_agent_id` posé, motif écrit enregistré | Rien n'est révélé. `identity_revealed_at` est **vide**. |
| Chaque partie reçoit une invitation | L'invitation décrit la campagne, le format, le motif du commercial, **sans identifier l'autre partie** | Le créateur reste anonymisé côté marque ; la marque est présentée sans coordonnées directes |
| Une partie accepte à l'écran | `advertiser_accepted_at` ou `creator_accepted_at` est posé, avec la version de CGU | Toujours rien : on attend l'autre |
| **Les deux parties ont accepté** | `identity_revealed_at` est posé, l'événement chaîné est écrit, la conversation à trois s'ouvre, les deux e-mails partent | **Les identités sont révélées à cet instant, simultanément** |
| Une partie refuse ou ne répond pas | `rejected` (motif `declined_by_party`) ou `expired` | Rien n'a été révélé, rien n'est dû |

Conséquence de conception : **`identity_revealed_at` n'est jamais posé à la création d'une
proposition INFLUXX.** La créance V2 naît de la révélation, pas de l'initiative du commercial — et
c'est cohérent : INFLUXX n'a livré de valeur qu'au moment où les deux parties se sont vues.

**Point à faire valider par un juriste** : le contenu exact de l'acceptation à l'écran et le fait
que l'acceptation des CGU générales à l'inscription ne suffit pas à couvrir une mise en relation
non sollicitée.

