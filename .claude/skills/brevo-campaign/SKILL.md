---
name: brevo-campaign
description: Intégrer l'API Brevo dans INFLUXX — synchronisation des contacts, segmentation, scénarios de nurturing, e-mails transactionnels (dont la confirmation de mise en relation) et envois depuis le backoffice avec ses trois sources de destinataires. À utiliser pour toute connexion à Brevo, tout envoi d'e-mail et toute question de cadence, de délivrabilité ou de désinscription.
---

# Intégration Brevo

Brevo est l'outil d'emailing et de CRM d'INFLUXX. Un lead non synchronisé est un lead perdu ;
un e-mail envoyé à tort est un incident.

Agents concernés : `expert-integrations-api` (principal), `expert-marketing`,
`expert-conformite-rgpd`, `dev-react-node`.

> **Mise à jour du 2026-09-19.** La spécification `docs/mvp/16-backoffice-emails-brevo.md` a été
> écrite, et la documentation officielle Brevo vérifiée à cette date. Cinq points de cette skill
> étaient **faux, optionnels à tort, ou absents** ; ils sont corrigés ci-dessous et signalés par la
> mention *(corrigé le 2026-09-19)* :
> 1. l'exigence de **webhooks à signature validée** — Brevo ne signe pas ses webhooks (§ Webhooks) ;
> 2. « séparer **si possible** » les flux — c'est désormais **obligatoire, et il y a trois flux**
>    (§ Trois flux, trois sous-domaines) ;
> 3. l'**idempotence côté Brevo** existe sur l'envoi transactionnel et n'était pas exploitée ;
> 4. le **goulot réel des limites de débit** n'était pas identifié (§ Limites de débit) ;
> 5. il manquait la **liste fermée de segments autorisés**, l'**exclusion systématique**,
>    l'**interrupteur d'urgence**, le **refus de démarrage hors production**, et le fait que
>    **rien n'est transmis à Brevo pendant la fenêtre d'annulation**.
>
> **En cas d'écart, `docs/mvp/16-backoffice-emails-brevo.md` fait autorité et cette skill est
> corrigée.**

## À lire à la demande

Ce fichier garde les règles et les contrôles ; n'ouvrir que la référence du sujet traité.

| Fichier | Quand | Sections |
|---|---|---|
| `references/envois-backoffice.md` | campagne envoyée par un agent, trois sources de destinataires | Envois déclenchés depuis le backoffice |
| `references/transactionnels.md` | code, révélation, confirmation, domaine d'envoi | E-mails transactionnels · E-mails transactionnels de mise en relation · Trois flux, trois sous-domaines d'envoi |
| `references/interface-et-garde-fous.md` | écrire ou modifier un appel à Brevo, un webhook, un test | Limites de débit, idempotence et contrat d'interface · Webhooks entrants : Brevo ne signe pas · Interrupteur d'urgence · Garde-fou d'environnement · Tests |

## Avant toute intégration

1. **Lire la documentation officielle Brevo à jour.** L'API évolue : ne jamais coder de mémoire.
   Vérifier les opérations disponibles, les limites de débit et les codes d'erreur. **Inscrire la
   date de la vérification** dans le module d'intégration.
2. Vérifier avec `expert-marketing` le segment, la liste et le scénario visés.
3. Vérifier avec `expert-conformite-rgpd` la base légale et le consentement requis.
4. Vérifier que la clé API est bien gérée (skill `env-secrets`).
5. Avant toute implémentation de la **saisie libre** d'adresses, vérifier l'état de **D35**
   (plafonds et conditions), arbitrée par `expert-conformite-rgpd` (**veto**) et le fondateur.
   Tant que D35 est ouverte, la saisie libre ne se développe pas au-delà de la mécanique décrite
   ici, et aucun plafond n'est figé dans le code.
6. **Vérifier le flux visé et son sous-domaine** (transactionnel, marketing, prospection) : c'est
   l'expéditeur qui détermine le flux, **jamais le point d'accès technique utilisé**.
7. **Vérifier le mode d'envoi de l'environnement.** Hors production, un envoi réel est un incident,
   et le service doit refuser de démarrer s'il est configuré pour en faire un.

## Règles non négociables

1. **Jamais bloquant.** Une inscription réussit même si Brevo est indisponible. On émet un
   événement, on traite en asynchrone (skill `lead-pipeline`).
2. **Aucune synchronisation sans consentement enregistré.** Le consentement marketing est
   vérifié **avant** tout appel. Absence de consentement = pas de synchronisation, journalisée
   comme telle.
3. **Idempotence.** Rejouer une synchronisation ne crée pas de doublon et ne renvoie pas un
   e-mail déjà envoyé. Clé d'idempotence stable (identifiant INFLUXX + type d'opération).
4. **Désinscription prioritaire.** Un contact désinscrit côté Brevo l'est aussi côté INFLUXX, et
   inversement. Sur ce point, **Brevo fait foi**.
5. **Clé API côté serveur uniquement.** Jamais dans un bundle front, un dépôt ou un log.
6. **Clés distinctes par environnement.** *Depuis D70 (2026-10-18)*, `staging` envoie réellement
   avec le **compte Brevo de `staging`** et son propre domaine d'envoi, comme la production ; la
   pile locale, la CI et les tests restent en doublure ou en `redirect`. **Un e-mail réel parti de la
   CI, d'un test ou de la pile locale, ou une clé de production hors production, est un incident.**
   *(Renforcé le 2026-09-19.)* **Le service refuse de démarrer** sur une configuration interdite à
   son environnement : un avertissement se lit une fois, puis s'ignore.
7. **Toute tentative est journalisée** : événement, opération, statut, réponse, horodatage.
   Le backoffice affiche les échecs et permet le rejeu.
8. **Respect des limites de débit** : file d'attente, temporisation exponentielle plafonnée.
9. **Cadence plafonnée.** Aucun contact ne reçoit plus de N e-mails marketing par période
   glissante, **toutes sources de destinataires confondues** (voir « Cadence maximale par
   contact »). C'est ainsi qu'on brûle une base : la règle n'est pas négociable au cas par cas.
10. **Une adresse saisie librement n'entre jamais dans la base de contacts.** Elle part en
    **liste de suppression**, et l'envoi est journalisé nominativement.
11. **Trois flux, trois sous-domaines d'envoi** *(ajouté le 2026-09-19)*. Voir la section dédiée :
    ce n'est plus une optimisation de délivrabilité, **c'est une mesure de disponibilité**.
12. **Rien n'est transmis à Brevo pendant la fenêtre d'annulation** *(ajouté le 2026-09-19)*, et le
    périmètre est **recalculé à sa fin**. Sans cela, l'annulation est cosmétique.
13. **Un interrupteur d'urgence existe, et il ne coupe jamais le code de connexion**
    *(ajouté le 2026-09-19)*. Voir la section dédiée.
14. **Les webhooks Brevo ne sont pas signés** *(corrigé le 2026-09-19)* : l'authentification repose
    sur un faisceau de compensations, et **aucune preuve ne se fonde sur le seul contenu d'un
    webhook**. Voir la section dédiée.

## Attributs de contact INFLUXX

Mapper au minimum, en accord avec `expert-marketing` :

| Attribut | Usage |
|---|---|
| Type de profil | **annonceur** ou **influenceur** — segmentation la plus structurante |
| Langue | **français** ou **anglais** — choix de la version de chaque e-mail |
| Pays | segmentation par marché, pays ouvert ou non aux contrats, règles locales |
| Étape de funnel | inscrit · profil complété · campagne publiée · en négociation · contrat signé |
| Complétude du profil | déclenche les relances de complétion |
| Secteur / thématique | personnalisation du contenu |
| Date d'inscription | scénarios de bienvenue et de réactivation |
| Consentement | valeur, date, source |

Un mauvais mapping se rattrape difficilement : **documenter chaque champ** (nom INFLUXX, nom
Brevo, type, valeur par défaut, comportement si absent).

## Scénarios attendus (définis par `expert-marketing`)

Bienvenue annonceur · Bienvenue influenceur · Relance profil incomplet · Campagne sans
proposition · Mise en relation sans réponse · **Négociation sans signature** (le plus rentable) ·
Post-contrat · Réactivation · Ouverture d'un pays aux contrats.

Chaque scénario existe **en français et en anglais** et part dans la langue du contact.

## Gestion des erreurs

| Type | Traitement |
|---|---|
| Transitoire (5xx, limite de débit) | Réessai avec temporisation exponentielle plafonnée |
| Permanente (adresse invalide, contact refusé) | Échec journalisé, pas de réessai, remontée backoffice |
| Authentification (clé invalide/expirée) | Alerte immédiate, arrêt de la file, intervention humaine |

## Checklist

- [ ] Documentation officielle consultée, **date de vérification inscrite dans le code**
- [ ] Consentement vérifié avant tout appel
- [ ] Idempotence en place, **par une contrainte locale** et, en complément, l'en-tête
      `Idempotency-Key`
- [ ] Clé en variable d'environnement, distincte par environnement
- [ ] Traitement asynchrone, non bloquant
- [ ] Journalisation et rejeu disponibles au backoffice
- [ ] Mapping des attributs documenté
- [ ] Doublures de test en place
- [ ] Validation `expert-conformite-rgpd` sur le consentement et les mentions
- [ ] Source de destinataires identifiée, et une seule par envoi
- [ ] Consentement revérifié **au moment de l'envoi**, pas à la constitution du segment
- [ ] Segment Brevo lu à l'envoi, jamais recopié dans INFLUXX
- [ ] Saisie libre : unitaire, plafonnée, motif saisi, désinscription, liste de suppression
- [ ] Cadence par contact vérifiée, toutes sources confondues
- [ ] Aperçu affiché, volume et écartés détaillés, double confirmation
- [ ] Fenêtre d'annulation de 5 minutes opérationnelle
- [ ] Journalisation nominative de l'envoi et de l'annulation
- [ ] E-mail de mise en relation idempotent, `messageId` conservé
- [ ] Envoi vers un destinataire réel impossible hors production
- [ ] État de **D35** vérifié avant toute implémentation de la saisie libre
- [ ] **Trois flux, trois sous-domaines**, tous trois authentifiés (SPF, DKIM, DMARC)
- [ ] **Rien n'est transmis à Brevo pendant la fenêtre d'annulation**, périmètre recalculé à sa fin
- [ ] **Segment Brevo présent dans la liste fermée des segments autorisés**, et **liste d'exclusion
      INFLUXX jointe à l'envoi**
- [ ] **Une seule campagne par envoi de masse** — jamais une campagne ou un appel par destinataire
- [ ] **Webhooks** : jeton en en-tête, plages d'adresses, fenêtre d'horodatage, idempotence, et
      **aucune preuve fondée sur le seul contenu reçu**
- [ ] **Interrupteur d'urgence** en place, et **il ne coupe pas le code de connexion**
- [ ] **Refus de démarrage** si un envoi réel est configuré hors production
- [ ] Indicateurs de **délivrabilité du code de connexion** instrumentés (six seuils)
- [ ] Écart « webhooks non signés » **soumis à `expert-cybersecurite`** (veto, `16` Q3)
