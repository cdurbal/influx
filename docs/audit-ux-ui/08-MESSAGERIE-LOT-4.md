# 08 — Messagerie à trois : ce que les spécifications du Lot 4 doivent reprendre

> Maquette du 2026-12-19. Six arbitrages du fondateur le même jour : D112. Direction artistique, pistes
> comparées et décisions à prendre : [`prototypes/ecran-22-messagerie.html`](prototypes/ecran-22-messagerie.html).
> Maquette : [`prototypes/proto-messagerie.html`](prototypes/proto-messagerie.html) ; trois écrans
> reliés : [`prototypes/proto-messagerie-3-ecrans.html`](prototypes/proto-messagerie-3-ecrans.html).
>
> Reporté dans les spécifications le 2026-12-19 : `12` §F et §L, `17` §4.7 et §4.8, `17b` §1.2, §3.4.b et §3.4.e, `20` §7, `03` §3.4,
> `04` §5.7.2. **Elles font foi pour les règles ; la maquette, pour la mise en page.** Restent à spécifier : les lignes de §3
> sans renvoi.

## 1. Déjà spécifié, montré par la maquette

| Fonctionnalité | Règle |
|---|---|
| Trois canaux, étanches ; un canal interdit répond comme un fil inexistant | `12` RG113 à RG120, RG145 |
| Données dérivées (non-lus, dernier message, date, ordre, état) calculées sur les canaux visibles | `12` RG118, RG146 |
| Phrase d'audience, bouton nommé, brouillon attaché à son canal | `12` RG121, `20` §7.2 |
| Commercial nommé « Prénom — INFLUXX », rôle écrit | `12` RG5, RG7 |
| Messages système en liste fermée, distincts d'une bulle | `12` RG14 |
| Pause : commun fermé aux parties, privé ouvert ; clôture : motif interne, libellé neutre | `12` RG17 à RG20, RG32, RG123 |
| Accusé de lecture entre les deux parties, fil commun seulement | `12` RG53, RG54, RG133 |
| Avertissement avant l'envoi d'une coordonnée, non bloquant | `12` RG42 à RG48 |
| Signalement d'un message | `12` RG79 à RG83 |
| « Qui peut lire ? » | `12` RG102, RG129, RG142 |
| Budget en tranche, étape de l'affaire et notes vus d'INFLUXX seul | D78, `12` RG33 |
| Vue téléphone du commercial : lire et répondre | D58 |

## 2. Amendé

| Sujet | Règles touchées | Arbitre |
|---|---|---|
| Document joint depuis la saisie, carte dans le fil ; contrôle gardé dans le commun, sans objet en privé (le lecteur est INFLUXX) | `12` RG36, RG66, RG71 à RG74, RG119 ; `17` §4.8 | Tranché (D112) ; veto `expert-cybersecurite` à recueillir |
| Entrée « Conversations » et liste au backoffice, limitée aux conversations de l'agent | `17b` §1 | Tranché (D112) |
| Recherche sur noms, campagne et référence ; le texte des messages reste hors recherche | `12` RG62, inchangée | Tranché (D112) |
| Échange direct membre et INFLUXX, hors campagne : modèle, droits, conservation, attribution | `12` RG1, Q14 ; `04` §5.7 | Tranché (D112) ; modèle proposé : `04` §5.7.2 ; attribution : `12` RG149 |
| Ordre marque, commun, créateur ; « moi » à droite sur les trois profils | `20` §7.4 ; `17b` §3.4.b | Tranché (D112) |
| Libellé « INFLUXX · en privé » au lieu de « Vous et INFLUXX » | `20` §7.7 | Fait |
| Annonce générale des apartés : absente de l'écran de conversation, gardée dans les CGU | `12` RG102, RG141 | Tranché (D112) ; rédaction : juriste, veto `expert-conformite-rgpd` |

## 3. Nouveau, à spécifier

| Fonctionnalité | Points à écrire |
|---|---|
| **Récapitulatif** proposé par le commercial dans le commun, accepté par chaque partie | Champs ; aucun montant ; valeur (accord de principe, pas un contrat) ; modification = nouveau récapitulatif ; code système `recap.agreed` ; avis juriste. **Spécifié : `12` RG156 à RG161** |
| **Garde-fou de confidentialité** : un montant confié en privé par une partie est repéré quand le commercial l'écrit ailleurs (aide à tenir `12` RG122) | Contrôle côté serveur ; agents seulement ; rien stocké ; journalisation ; limite : il ne repère que des montants identiques. **Spécifié : `12` RG162 à RG166** |
| **À répondre** et « attend depuis » | Définition (dernier message humain d'une partie, tous canaux) ; seuil d'un jour ; message qui n'appelle pas de réponse |
| **Non-lus par espace**, dans l'ordre du sélecteur | Côté agent seulement |
| **Ouverture sur l'espace qui a du nouveau** | Règle de choix quand plusieurs espaces en ont |
| **Épingler** un message | Agents seulement ; visible des lecteurs du canal ; nombre maximal |
| **Saisie en cours** | Par canal, jamais visible hors du canal ; transport temps réel |
| **Groupement par campagne** | Côté agent. **Spécifié : `12` RG154** |
| **Marquer comme non lu** | Sans effet sur le journal des lectures (`12` RG52) |
| **Notification dans l'application** | Nom et « en privé », jamais le texte, comme l'e-mail (`12` RG90) |
| **Émojis**, saisis comme du texte | Aucun champ nouveau ; pas de réactions |

## 4. Écarté

- Fil unique avec choix du destinataire : risque d'erreur d'envoi, et un message ne se retire pas.
- Trois colonnes côte à côte pour le commercial : deux champs ouverts à la fois, même risque.
- Réactions, réponses citées, messages vocaux : aucun besoin exprimé ; la citation ouvrirait une voie
  de fuite entre canaux (`12` RG114).
- Pause, clôture et archivage sur téléphone : réservés au poste de travail (D58).

## 5. Tokens proposés

Aucune couleur nouvelle en mode sombre : `color-chat-private-border` et `-surface` (déjà dans `20`
§10), et quatre alias, `color-chat-agent-bg`, `-agent-border`, `-me-bg`, `-other-bg`. Longueurs :
`size-chat-list`, `-info`, `-bubble`, `-column`, `size-avatar`. Durée : `duration-slide`, 240 ms.
Le mode clair n'est pas au Lot 4 (D112) ; sa palette reste une proposition (`assets/messagerie.css`, `20` Q6).

## 6. Limites de la maquette

- Deux écarts où les spécifications priment (fondateur, 2026-12-19) : pas d'extrait de message dans la liste du
  commercial (`12` RG155) ; bandeau permanent de supervision dans le fil (`12` RG31).
- Français seulement ; le produit est bilingue.
- Non montrés : écran d'information avant le premier message, ajout d'un agent, lecture avec motif par
  un agent non participant, blocage, hors ligne, échec d'envoi. Ils sont déjà décrits dans `12`,
  `17` §4.7 et `17b` §3.4.
- Le cloisonnement est simulé dans le navigateur (`assets/messagerie-store.js`). Dans le produit, il
  relève de la base puis de `apps/api` (`12` RG145) : le fichier illustre la règle, il ne la réalise pas.
