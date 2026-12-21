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

## Étape 7 — Documents joints

*(Réécrite le 2026-12-19, D112. Règles qui font foi : `12` §F, modèle `04` §5.7.2.)*

21. **Un message ne contient jamais de fichier.** Un document se joint depuis la zone de saisie et part comme un objet
    distinct, affiché en carte dans le fil. Pas d'onglet, pas de collage ni de glisser-déposer.
22. **Fil commun : le document d'une partie n'est transmis à l'autre qu'après contrôle par un agent.** D'ici là, l'autre
    n'en voit rien, pas même un changement de date ou d'ordre. Sans ce contrôle, la détection de coordonnées devient du
    théâtre : une carte de visite photographiée passe toute détection textuelle. **En aparté**, pas de contrôle : le
    lecteur est INFLUXX.
23. Images seulement (PNG, JPEG, WebP) ; contrat, devis et facture exclus. Dépôt, contrôle, mise à disposition et
    téléchargement journalisés.
24. Libellé choisi dans une liste fermée ; le nom de fichier d'origine n'est jamais affiché à un membre : c'est un
    champ de texte libre, donc un vecteur de coordonnées.
25. Tout plafond se compte **par déposant** : un plafond commun trahirait les dépôts privés de l'autre partie.

Les fichiers qui ont déjà leur place ailleurs n'entrent pas ici : portfolio, pièces de vérification, brief structuré.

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

30. **Règle (D30) : on prévient l'auteur avant l'envoi, on signale au commercial, on ne masque ni ne bloque.** Le commercial est déjà dans le fil
    et voit tout en temps réel ; masquer automatiquement gênerait un échange légitime qu'il
    supervise, et donnerait aux parties l'envie de contourner la détection plutôt que de rester.
31. Le catalogue de motifs détectés, les niveaux de gravité et le traitement des alertes sont
    définis par `intermediation-tracking` — ne pas les réinventer ici.

