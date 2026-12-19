---
name: lead-pipeline
description: Concevoir ou faire évoluer le pipeline événementiel de capture et de distribution des leads INFLUXX vers Brevo et Apollo.io — émission d'événements, file d'attente, réessais, idempotence, journalisation et supervision au backoffice. À utiliser dès qu'une fonctionnalité capte un lead ou modifie la synchronisation CRM.
---

# Pipeline de capture et distribution des leads

Chaque inscription vaut de l'argent : elle doit arriver dans Brevo et, si elle est qualifiée,
dans Apollo.io. Ce pipeline est le système nerveux commercial d'INFLUXX.

Agents concernés : `architecte` (principal), `expert-integrations-api`, `expert-database`,
`expert-marketing`.

> **Mise à jour du 2026-09-19** (`expert-integrations-api`, à la suite de
> `docs/mvp/16-backoffice-emails-brevo.md`). Cette skill ne parlait que de **leads**. Or la même
> file transporte désormais **des e-mails dont dépend l'accès au produit** : depuis **D37**, un
> membre se connecte avec un code à six chiffres reçu par e-mail. Un pipeline qui traite ce code
> comme une synchronisation de contact est un pipeline qui enferme les gens dehors.
> Trois ajouts datés : la section **« Les trois priorités d'envoi »**, les **règles 10 à 12**, et
> la mise à jour de **« Choix techniques »** (D18 est tranchée depuis le 2026-09-18).

## À lire à la demande

Ce fichier garde les règles et les contrôles ; n'ouvrir que la référence du sujet traité.

| Fichier | Quand | Sections |
|---|---|---|
| `references/priorites-envoi.md` | ordre d'envoi, famine, classes de la file | Les trois priorités d'envoi |
| `references/choix-techniques.md` | ajouter une étape, toucher au worker ou aux réessais | Concevoir une nouvelle étape du pipeline · Choix techniques |

## Principe directeur

> **Une inscription ne doit JAMAIS échouer parce qu'un service externe est indisponible.**

Et son corollaire, ajouté le 2026-09-19 :

> **Un e-mail dont dépend l'accès au produit ne doit JAMAIS attendre derrière une synchronisation
> de contact.**

La capture (écriture en base) et la distribution (envoi vers les outils tiers) sont deux
opérations découplées.

```
  Inscription / action utilisateur
            │
            ▼
   ┌────────────────────┐
   │  Écriture en base  │◄── source de vérité, transaction courte
   │  (Supabase)        │    Réponse immédiate à l'utilisateur
   └─────────┬──────────┘
             │  émission d'un événement (lead.created, lead.updated,
             │  profile.completed, contract.signed, consent.revoked…)
             ▼
   ┌────────────────────┐
   │   File d'attente   │  persistée, rejouable, ordonnée par lead
   └───┬────────────┬───┘
       │            │
       ▼            ▼
  ┌─────────┐  ┌──────────┐
  │  Brevo  │  │ Apollo.io│   (consommateurs indépendants :
  └────┬────┘  └────┬─────┘    l'échec de l'un n'affecte pas l'autre)
       │            │
       ▼            ▼
   ┌────────────────────────────────┐
   │  Journal de synchronisation    │ → supervision + rejeu au backoffice
   └────────────────────────────────┘
```

## Événements à prévoir

| Événement | Déclencheur | Destinations |
|---|---|---|
| `lead.created` | Inscription annonceur ou influenceur | Brevo ; Apollo si qualifié |
| `lead.updated` | Modification des coordonnées ou du profil | Brevo, Apollo |
| `profile.completed` | Profil passé complet | Brevo (changement d'étape de funnel) |
| `campaign.published` | Annonceur publie une campagne | Brevo, Apollo (signal de maturité) |
| `match.proposed` | Mise en relation proposée | Brevo (notification, relance) |
| `contract.signed` | Contrat signé | Brevo ; **sortie des séquences Apollo** |
| `consent.revoked` | Retrait du consentement | Brevo, Apollo (désinscription, retrait des séquences) |
| `account.deleted` | Demande de suppression RGPD | Brevo, Apollo (propagation de la suppression) |

## Règles non négociables

1. **Découplage strict.** La transaction métier se termine avant toute tentative d'appel externe.
2. **Consentement vérifié au moment de la consommation**, pas seulement à l'émission : il peut
   avoir été retiré entre-temps. Pas de consentement = pas d'envoi, journalisé comme tel.
3. **Idempotence de bout en bout.** Chaque événement porte un identifiant unique ; chaque
   consommateur utilise une clé d'idempotence stable. Rejouer est toujours sûr.
4. **Consommateurs indépendants.** Un échec Brevo ne bloque pas Apollo, et réciproquement.
5. **Réessai avec temporisation exponentielle plafonnée**, nombre maximal de tentatives défini,
   puis mise en échec définitif avec remontée au backoffice.
6. **Ordre respecté par lead.** Les événements d'un même lead sont traités dans l'ordre : une
   création avant une mise à jour, une révocation de consentement jamais doublée par un envoi.
7. **Les événements de suppression et de révocation sont prioritaires** : ils passent devant la
   file normale. Un retard sur une désinscription est un manquement légal.
8. **Journalisation exhaustive** : événement, destination, tentative, statut, réponse,
   horodatage. Aucune donnée personnelle superflue dans les journaux.
9. **Rien n'est perdu.** Un événement en échec définitif reste consultable et rejouable
   manuellement depuis le backoffice.
10. **Toute sortie d'e-mail porte une priorité explicite** *(ajouté le 2026-09-19)* :
    `leads.transactional_sends.priority`, **`not null` et sans valeur par défaut**, dans une liste
    fermée `P0` · `P1` · `P2`. Voir la section « Les trois priorités d'envoi ».
11. **Le code de connexion n'est jamais coupé, jamais mis en attente, jamais rejoué tout seul**
    *(ajouté le 2026-09-19)*. C'est une règle de **worker**, pas une contrainte de base — aucune
    contrainte SQL ne peut l'exprimer. La base garantit seulement qu'un envoi `P0` est **toujours
    reconnaissable** ; le worker tient la règle ; **un test la prouve**.
12. **Indépendance jusqu'aux budgets de débit** *(ajouté le 2026-09-19)*. La règle 4 dit que Brevo
    et Apollo sont indépendants. Elle s'étend : **la synchronisation de contacts et les e-mails
    transactionnels sont eux aussi des consommateurs indépendants**, y compris lorsqu'ils
    s'adressent au même fournisseur.

## Supervision au backoffice (exigence produit)

L'agent interne doit pouvoir :

- [ ] Voir les leads du jour et leur état de synchronisation (Brevo / Apollo).
- [ ] Filtrer les échecs et en comprendre la cause en clair (pas de trace technique brute).
- [ ] **Rejouer** une synchronisation en échec, à l'unité ou en lot.
- [ ] Voir les leads non synchronisés **par absence de consentement** (cas normal, pas une erreur).
- [ ] Voir les leads non éligibles à Apollo et la raison de la non-qualification.
- [ ] Être alerté en cas de panne durable d'un service externe ou de quota dépassé.

## Checklist

- [ ] La transaction métier se termine sans dépendre d'un appel externe
- [ ] Événement nommé au passé, charge utile minimale
- [ ] Consentement revérifié à la consommation
- [ ] Idempotence garantie pour chaque consommateur
- [ ] Réessais bornés, échec définitif visible au backoffice
- [ ] Événements de révocation et de suppression prioritaires
- [ ] Rejeu manuel disponible
- [ ] Tests de panne externe et de rejeu écrits
- [ ] Aucune donnée personnelle superflue dans les journaux
- [ ] **Priorité `P0` / `P1` / `P2` déclarée explicitement** pour toute sortie d'e-mail (règle 10)
- [ ] **Le `P0` n'écrit aucune ligne dans `outbox_events`** (T1)
- [ ] **Code de connexion délivré file saturée et interrupteur actionné** (T3, T4)
- [ ] **Budgets de débit séparés par catégorie d'appel** — un `429` sur les contacts ne retarde
      aucun envoi (T5)
- [ ] **Aucune famine des révocations** : objectif de 5 minutes tenu malgré les `P0` (T8)
- [ ] **Aucun appel externe effectué en tenant un verrou de transaction** (T9, **D18**)
- [ ] **Chemin `P0` conforme à D43** : envoi synchrone dans la requête, aucune file, journal seul
      (`02` §18)
