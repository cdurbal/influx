# E-mails transactionnels et sous-domaines

> Extrait de la skill `brevo-campaign`, lu à la demande.

## E-mails transactionnels

Distincts des campagnes marketing : ils relèvent de l'exécution du contrat, pas du consentement
marketing. Envoyés dans la langue de l'utilisateur. Exemples : confirmation d'inscription,
notification de mise en relation, réception d'un message, contrat signé, paiement reçu,
reversement effectué, facture.

> Ne jamais glisser de contenu promotionnel dans un e-mail transactionnel pour contourner
> l'absence de consentement — c'est un manquement.

*(Ajouté le 2026-09-19.)* Ils partent **du sous-domaine transactionnel, et de lui seul** (§ Trois
flux). Le **code de connexion** (**D37**) a un régime à part : chemin dédié, jamais mis dans une
file partagée avec les synchronisations de contacts, **jamais coupé par l'interrupteur d'urgence**,
et son échec s'affiche **immédiatement à la personne** — il n'y a là aucune action métier à
préserver. Partout ailleurs, **un échec d'envoi n'annule jamais l'action métier** : la révélation
est enregistrée, le message est enregistré, le badge est attribué ; l'e-mail est une conséquence,
jamais une condition.

**Catalogue complet des e-mails transactionnels** (38 entrées, avec déclencheur, destinataire,
priorité et clé d'idempotence) : `docs/mvp/16-backoffice-emails-brevo.md` §H. **Un e-mail
transactionnel qui n'y figure pas n'existe pas.**

Le cas le plus sensible, l'**e-mail de mise en relation**, a sa propre section plus bas.

## E-mails transactionnels de mise en relation

> Au MVP, quand un commercial **ouvre une mise en relation**, **un e-mail part aux deux parties**.
> Il porte la **référence de la mise en relation** (forme `MER-2026-000123`) et **la date
> d'ouverture**. C'est à la fois la confirmation professionnelle attendue par les deux parties et un
> élément de preuve.

- **E-mail transactionnel** relevant de l'**exécution du service**, pas du consentement marketing.
  Il part donc même sans consentement marketing — et **ne contient aucun contenu promotionnel**.
- **Idempotent** : un et un seul e-mail par mise en relation et par destinataire. Clé d'idempotence
  stable = identifiant de la mise en relation + destinataire + type d'e-mail. Un rejeu du pipeline
  ne renvoie jamais l'e-mail.
- **Le `messageId` retourné par Brevo est conservé**, rattaché à la mise en relation dans le
  registre d'événements : il **corrobore la preuve d'intermédiation** — un tiers a horodaté l'envoi.
- **Une mise en relation sans `messageId` confirmé remonte au backoffice** comme preuve incomplète,
  et reste rejouable.
- Envoi **après** la révélation d'identité, dans la langue de chaque partie, **un e-mail par
  partie** — jamais les deux en copie.
- **Les notifications de messagerie ne contiennent jamais le texte des messages.**
- Voir la skill **`intermediation-tracking`** pour la définition de l'objet mise en relation, du
  registre chaîné et de ce qui fait preuve.

## Trois flux, trois sous-domaines d'envoi *(règle refondue le 2026-09-19)*

> **La formulation précédente — « séparer *si possible* les flux transactionnel et marketing » —
> est abrogée.** Elle datait d'avant **D37**. Depuis que les membres se connectent avec **un code à
> six chiffres reçu par e-mail**, une plainte pour spam de trop ne fait plus tomber des campagnes
> en indésirables : **elle empêche des gens d'entrer dans leur compte.** La délivrabilité n'est plus
> un sujet marketing, c'est la disponibilité du produit.

| Flux | Sous-domaine | Ce qu'il porte | Pourquoi il est isolé |
|---|---|---|---|
| **Transactionnel** | `tx.<domaine>` *(proposition)* | Code de connexion, décisions, preuves, notifications | **Sa réputation est la disponibilité du produit.** Aucune campagne, jamais |
| **Marketing** | `news.<domaine>` | Contacts de la plateforme, segments Brevo | Une plainte marketing est probable ; elle ne doit coûter que du marketing |
| **Prospection** | `pro.<domaine>` | Saisie libre uniquement | Le flux le plus exposé au signalement. Il brûle en premier, **et il brûle seul** |

- **C'est l'expéditeur et le sous-domaine qui déterminent le flux, pas le point d'accès technique.**
  Un envoi de prospection emprunte le point d'accès d'envoi unitaire — le même que le code de
  connexion — et ce n'est **pas** pour autant un transactionnel. C'est le piège le plus coûteux de
  cette intégration.
- **SPF, DKIM et DMARC sont configurés sur les trois sous-domaines**, séparément, **avant le premier
  envoi** (avec `integrateur`).
- Montée en volume progressive sur un domaine neuf.
- Surveillance des taux de rebond et de plainte **par flux** : la séparation n'a de valeur que si on
  la mesure séparément.
- **Six indicateurs de délivrabilité du code de connexion** sont suivis dès le premier jour : délai
  médian (> 60 s alerte), **délai du 9ᵉ cas sur 10** (> 180 s), demandes sans connexion aboutie sous
  10 min (> 15 %), rebond dur, plainte, et **part des envois confirmés « délivrés »** (< 97 %). Le
  dépassement d'un seuil est un **incident d'exploitation**, pas un sujet marketing.
