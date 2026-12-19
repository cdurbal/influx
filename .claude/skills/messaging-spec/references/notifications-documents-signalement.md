# Notifications, documents, signalement

> Extrait de la skill `messaging-spec`, lu à la demande.

## Étape 5 — Spécifier les notifications

12. **Règle non négociable : le texte du message ne figure jamais dans l'e-mail de notification.**

Forme imposée :

> « Vous avez reçu un message de **Marie — INFLUXX** à propos de la campagne *Lancement
> printemps*. » + un lien vers le fil.

Trois raisons, à reprendre telles quelles si quelqu'un conteste :

- **Économique** — un e-mail qui contient le texte permet de répondre par e-mail, donc de sortir
  du fil supervisé. C'est la fuite de plateforme la plus facile à créer sans le vouloir.
- **Juridique et confidentialité** — dupliquer le contenu d'une négociation chez un sous-traitant
  d'emailing, sans nécessité, est une exposition gratuite de données personnelles et
  commerciales.
- **Traçabilité** — un message lu dans l'e-mail n'est pas un message lu dans INFLUXX : les accusés
  de lecture et la journalisation deviennent faux.

Règles complémentaires :

13. Le nom affiché dans la notification respecte l'état de révélation : jamais un pseudo non
    encore révélé dans un objet d'e-mail.
14. Les notifications sont **regroupées** au-delà d'un seuil (pas un e-mail par message) et le
    seuil est spécifié, pas laissé à l'implémentation.
15. Aucun lien de réponse directe par e-mail. Aucune adresse de réponse fonctionnelle.
16. Le paramétrage des notifications de messagerie est **distinct du consentement marketing** :
    ce sont des e-mails transactionnels, ils ne se désabonnent pas comme une campagne. Voir
    `brevo-campaign`.

---

## Étape 7 — Pièces jointes et canal de documents

### Les pièces jointes au fil sont interdites au MVP

21. **Aucun fichier ne peut être attaché à un message.**

La raison est à dire franchement : **sans cette interdiction, la détection de coordonnées devient
du théâtre.** Une capture d'écran d'un numéro de téléphone, une carte de visite photographiée, un
QR code passent toute détection textuelle. S'y ajoutent deux risques : un canal d'exfiltration de
fichiers non modérés, et l'hébergement de contenus illicites dont la plateforme répondrait.

### Mais un canal de documents existe, rattaché à la mise en relation

*(proposition à valider par le fondateur — question ouverte n° 4)*

Interdire les fichiers sans offrir d'alternative ne supprime pas le besoin : le commercial
enverra le brief par e-mail et videra le fil de sa substance. Le besoin est donc traité, mais
ailleurs et autrement.

| | **Message** | **Document** |
|---|---|---|
| Rattaché à | La conversation | **La mise en relation**, pas au message |
| Publication | Instantanée | **Après contrôle d'un agent** |
| Modération | Aucune | Obligatoire avant mise à disposition de l'autre partie |
| Types acceptés | — | **Liste fermée : PDF, image** |
| Nom affiché | — | Libellé choisi dans une liste ou normalisé, **jamais le nom de fichier brut** |

22. Le dépôt est possible par le commercial ou par une partie ; la **mise à disposition de l'autre
    partie n'a lieu qu'après contrôle par un agent**.
23. Chaque dépôt, chaque contrôle et chaque téléchargement sont journalisés.
24. Le nom de fichier d'origine n'est jamais affiché tel quel : c'est un champ de texte libre, donc
    un vecteur de coordonnées (`devis-jean-0612345678.pdf`).
25. La distinction à énoncer dans l'interface, en une phrase : **un message part tout de suite et
    n'est pas relu ; un document est contrôlé avant d'être transmis.**

Les fichiers qui ont déjà leur place ailleurs n'entrent pas dans ce canal : portfolio (profil,
modéré), pièces de vérification (stockage privé, cf. `profile-verification`), brief structuré
(fiche campagne).

---

## Étape 8 — Signalement, blocage et détection de coordonnées

### Signalement

26. Un utilisateur peut signaler : un contenu déplacé ou agressif, une **tentative de sortie de
    plateforme**, un soupçon d'usurpation, un contenu illicite, « autre » (motif rare et
    surveillé). Liste fermée, comme partout (cf. `backoffice-ops`).
27. Un signalement crée une entrée dans la file « signalements » du backoffice, avec un SLA propre.
    Il **n'interrompt pas** automatiquement la conversation : c'est un agent qui décide.
28. Le signalant reçoit une confirmation de prise en compte, et l'information que le fil est
    supervisé.

### Blocage

29. Un blocage entre parties **ne supprime pas le fil** et ne supprime pas l'affaire : il ferme
    l'écriture et alerte le commercial responsable. Une affaire en cours passe sous le contrôle du
    commercial, qui décide de la suite avec un motif typé.

### Détection de coordonnées

30. **Règle MVP : on signale au commercial, on ne masque pas.** Le commercial est déjà dans le fil
    et voit tout en temps réel ; masquer automatiquement gênerait un échange légitime qu'il
    supervise, et donnerait aux parties l'envie de contourner la détection plutôt que de rester.
31. Le catalogue de motifs détectés, les niveaux de gravité et le traitement des alertes sont
    définis par `intermediation-tracking` — ne pas les réinventer ici.

