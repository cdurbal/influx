---
name: messaging-spec
description: Concevoir la messagerie à trois d'INFLUXX — conversation ouverte uniquement après validation d'une mise en relation, commercial visible et nommé dans chaque fil, visibilité avant et après la révélation d'identité, notifications sans le texte du message, documents joints contrôlés, signalement et blocage, lecture d'un agent non participant journalisée, statut juridique des échanges. À invoquer dès qu'une story touche un fil de discussion, une notification de message, la supervision ou la conservation des échanges entre une marque et un créateur.
---

# Spécifier la messagerie à trois

INFLUXX n'héberge pas une messagerie : il héberge **une salle de négociation supervisée**. Le
commercial présent dans le fil est la première protection du modèle économique — bien avant toute
clause juridique ou tout mécanisme de détection. Une fonctionnalité qui affaiblit sa présence
affaiblit le revenu.

Agents concernés : `product-owner` (principal), `expert-conformite-rgpd` (**veto**), `expert-ux`,
`expert-cybersecurite`.

## À lire à la demande

Ce fichier garde les règles et les contrôles ; n'ouvrir que la référence du sujet traité.

| Fichier | Quand | Sections |
|---|---|---|
| `references/modele-et-visibilite.md` | tables du fil, ce que chacun voit, lecture d'un agent non participant | Étape 2 — Poser le modèle · Étape 4 — Spécifier la visibilité, avant et après la révélation · Étape 6 — Encadrer la présence et la lecture des agents INFLUXX |
| `references/notifications-documents-signalement.md` | notification sans texte, documents joints, signalement, blocage | Étape 5 — Spécifier les notifications · Étape 7 — Documents joints · Étape 8 — Signalement, blocage et détection de coordonnées |
| `references/conservation-cas-limites.md` | durées, suppression, cas limites, points non tranchés | Étape 9 — Statut juridique, conservation et suppression · Étape 10 — Traiter les cas limites · Questions ouvertes |

## Principe directeur

> **Aucune conversation ne s'ouvre entre deux membres seuls.** Toute conversation naît d'une mise
> en relation validée et comporte, dès son premier message, un commercial INFLUXX **visible et
> nommé**.

Conséquence à ne jamais perdre de vue : il n'existe pas de « bouton contacter ». Contacter, c'est
demander ; ouvrir, c'est décider, et c'est un commercial qui décide.

---

## Étape 1 — Partir du bon déclencheur

Une conversation n'est jamais le premier objet créé. Elle est la **conséquence** d'une mise en
relation validée (objet `introduction`, cf. `intermediation-tracking`).

| Déclencheur | Qui l'initie | Ce que ça produit immédiatement |
|---|---|---|
| **Demande de contact** | Une marque, depuis un profil créateur anonymisé | Une entrée dans la file de validation. **Pas de conversation.** |
| **Candidature** | Un créateur, depuis une campagne publiée | Une entrée dans la file de validation. **Pas de conversation.** |
| **Proposition INFLUXX** | Un commercial, depuis une campagne, vers **un ou plusieurs** créateurs sélectionnés dans la recherche en vue identifiée | **Court-circuite la file** (le commercial est déjà le décideur et s'attribue l'affaire). Produit **une `introduction` et une conversation distinctes par créateur**, jamais un fil groupé. |

**RG de référence à reprendre dans toute spécification** : une conversation ne peut exister sans
une `introduction` validée qui la porte. Une conversation orpheline est un défaut bloquant.

**Règle de tempo pour la proposition INFLUXX** : c'est le geste métier que le fondateur exerce déjà
au téléphone. Dans l'outil, il doit être **au moins aussi rapide qu'un coup de fil**. Toute étape
ajoutée à ce parcours doit être justifiée par un risque réel.

---

## Étape 3 — Définir le cycle de vie du fil

| État | Signification | Ce qui y fait entrer | Qui peut le déclencher |
|---|---|---|---|
| **Ouverte** | Créée, identités révélées, aucun message échangé | Validation de la mise en relation ou proposition INFLUXX | Système |
| **Active** | Au moins un message d'une des deux parties | Premier message | Système |
| **En pause** | Négociation suspendue, fil consultable, écriture possible | Décision du commercial, ou silence prolongé (seuil à fixer) | Commercial |
| **Close** | Négociation terminée, écriture fermée, fil consultable | Décision du commercial **avec motif typé obligatoire** | Commercial |
| **Archivée** | Sortie des listes courantes, accessible sur recherche | Ancienneté, ou clôture de l'affaire | Système, commercial |

**Règles :**

5. **Une clôture sans motif typé est impossible.** Le motif alimente le pipeline commercial et la
   mesure du produit (cf. `backoffice-ops`, section motifs typés).
6. **Aucun état ne supprime le fil.** Clore, archiver et supprimer sont trois choses différentes ;
   seule la troisième n'existe pas au MVP.
7. Chaque transition est journalisée avec son auteur.

---

## Checklist avant livraison

- [ ] Chaque conversation est rattachée à une mise en relation validée
- [ ] Trois participants dès l'origine, rôles et dates d'entrée explicites
- [ ] Ajout et départ d'un agent visibles et horodatés dans le fil
- [ ] Commercial identifié « Prénom — INFLUXX », aucune écriture « au nom de »
- [ ] Rappel permanent de ce qui a été révélé, à qui et quand
- [ ] Masquage des coordonnées **symétrique** marque / créateur
- [ ] Aucune notification ne contient le texte d'un message
- [ ] Documents joints : images seulement, contrôlés avant transmission dans le fil commun (D112, `12` §F)
- [ ] Lecture par un agent non participant journalisée sans exception
- [ ] Motifs de clôture, de signalement et de blocage **typés**, listes fermées
- [ ] Coordonnées : auteur prévenu, signalement au commercial, ni masquage ni blocage (D30)
- [ ] Statut juridique des échanges annoncé dans le produit et dans les CGU
- [ ] Conservation pseudonymisée écrite dans la politique de confidentialité
- [ ] Tous les cas limites du tableau traités, aucun laissé implicite
- [ ] Revue `expert-conformite-rgpd` (veto) demandée

## Format de sortie

**Déclencheur et mise en relation d'origine** → **Modèle** (conversation, participants, messages,
lectures) → **Cycle de vie et transitions** → **Matrice de visibilité avant / après révélation** →
**Notifications** → **Documents joints et leur contrôle** → **Présence et lecture des
agents, journalisation** → **Signalement, blocage, détection** → **Statut juridique et
conservation** → **Cas limites** → **Critères d'acceptation** (Étant donné / Quand / Alors, via
`feature-spec`) → **Questions ouvertes avec leur arbitre**.

## Quand NE PAS invoquer cette skill

- **Notifications produit hors messagerie** (badge obtenu, campagne validée) → `feature-spec`.
- **E-mails marketing, segments, campagnes** → `brevo-campaign`.
- **Notes et commentaires internes** sur une fiche, invisibles des membres → `backoffice-ops`.
- **Preuve d'intermédiation, registre chaîné, pipeline d'affaire, catalogue de détection de
  coordonnées** → `intermediation-tracking`.
- **Tables, colonnes, RLS, rétention technique** → `supabase-schema`.
- **Apparence du fil, composants, densité** → `design-system-influx`.
- **Critères de sélection des créateurs à qui proposer** → `matching-spec`.

