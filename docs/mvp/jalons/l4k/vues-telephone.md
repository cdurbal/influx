# L4K-B : vues téléphone (D58), accueils et cloche
`expert-ux`, 2026-12-29.

## 1. Règles communes
- **Seuils inchangés** (768 x 500, `small-window.ts` seul). Sous le seuil, **quatre chemins** montent : `/files/mises-en-relation`,
  `/files/mises-en-relation/[id]`, `/conversations`, `/conversations/[id]` (+ `/marque`, `/createur`). Fonction pure
  `phonePathOf(pathname)` près de `bo-nav.ts`, passée au garde : petite fenêtre + chemin permis = `mount`. Tout autre chemin
  : écran « poste de travail », page non montée, aucune lecture ni prise en charge.
- **Une page, deux dispositions par CSS** (`bo-small:`), jamais deux composants : saisie, brouillon et prise en charge survivent
  au redimensionnement ; raccourcis de l'écran inactifs.
- **Cadre** (RUCS-4) : bande réduite existante (environnement et produit, identité et rôle, mode d'envoi hors production), non
  collante ; dessous, liens de 44 px « Mises en relation » · « Conversations » (`aria-current`). Ni rail ni fil d'Ariane. La bande
  défile : **chaque feuille de confirmation répète en tête l'environnement et l'identité**.
- **Écran « poste de travail »** : texte actuel sans « à leur mise en service », plus les deux liens (sans compteur) avant
  « Se déconnecter ».
- Cibles `size-touch-target` (44 px), écart `spacing-2`, `text-sm` au moins. La vue ne protège rien (P13).

## 2. File 8 à 375 px
```
+-----------------------------------------+
| RECETTE . INFLUXX Backoffice   RUCS-4   |
| Marie D. . agent . mode d'envoi         |
| [Mises en relation] [Conversations]     |
| Mises en relation                  h1   |
| +-------------------------------------+ |
| | Maison Alba . MER-2026-000124       | |  ligne = lien, 64 px au moins
| | Hors delai de 2 h (texte et icone)  | |
| | Candidature . Profil 7K3M           | |  origine, alias
| | Campagne « Rentree » . Pris par Paul| |  verrou s'il y en a un
| +-------------------------------------+ |
| [Voir plus]                             |
+-----------------------------------------+
```
Ligne : nom commercial, référence, échéance (hors délai d'abord, **écrite**), origine, alias, campagne, verrou ; jamais raison
sociale, nom réel, pseudo, montant ni action de masse. États : squelette, vide, erreur et « Réessayer » ; sous le titre, « Ouvrir une entrée la prend en charge. » **Omis** : filtres, tri, recherche, compteurs, alertes A1 à A3, mesures.
```
| < Mises en relation                     |
| MER-2026-000124 . Demande de contact h1 |
| Echeance dans 6 h 40 . Pris en charge   |
| Consultation enregistree : Marie D.     |
| v 1 La marque    (replie si candidature)|
| v 2 Le createur  (replie si demande)    |
| 3 Ecrit, texte brut  4 Alertes  5 Note  |
+-----------------------------------------+
| [   Valider   ] [ Refuser avec motif ]  |  barre fixe, zone de securite
+-----------------------------------------+
```
- Ordre de RG32. ① nom commercial, pays, marque vérifiée datée, historique. ② alias, pays, badges datés. **Jamais** : raison
  sociale, interlocuteur, nom réel, pseudos, liens, chiffres exacts : aucune identité sur téléphone, même pour une entrée révélante.
- **Trois gestes.** *Prendre en charge* = ouvrir (C1) ; ni « Rendre la main » ni « Réattribuer » : l'expiration libère. *Valider* et
  *Refuser* ouvrent chacun une feuille plein écran (pas de décision au premier toucher). Entrée tenue par un collègue : lecture, sans barre.
- **Valider** : « Les deux parties recevront une invitation. Rien n'est montré tant que les deux n'ont pas accepté. » [Revenir] [Je valide].
- **Refuser** : motifs typés en boutons radio de 44 px avec le message envoyé et le caractère corrigible ; commentaire ; [Revenir] [Refuser].
- **Valider et révéler** : récapitulatif **sans noms** (EC-L4K-B-1 : nom commercial, alias, campagne, effets), « Les identités complètes
  ne s'affichent pas sur téléphone », « Cette action est irréversible » ; boutons empilés, [Je confirme la révélation] en dernier.
  403 `reauthentication_required` : même feuille, `ReauthForm` (champs 44 px, focus au premier) ; l'appel reprend, annuler revient.
- Après décision : « Entrée suivante » (jamais ouverte seule), « Retour à la file ». Prise en charge expirée : barre retirée.

## 3. Conversations à 375 px
Liste (recherche, « En attente de réponse ») des seuls fils où l'agent participe : une ligne = un lien (parties, campagne,
état, auteur, espace et heure, non-lus par espace, « brouillon ») ; sans extrait (RG155) ni regroupement ; relevée toutes les 30 s.
```
| < Conversations                         |
| Maison Alba . Profil 7K3M     [Active]  |
| v Contexte (replie, lecture seule)      |
| [A trois 2] [Marque (cad.) 1] [Createur]|  onglets egaux, 44 px
| ...messages (defile)...                 |
+-----------------------------------------+
| Vous ecrivez aux deux parties           |
| [ champ, 5 lignes au plus ]  [Envoyer]  |  fixe en bas
+-----------------------------------------+
```
- Onglets : compteur, cadenas et « confidentiel » masqué sur les apartés , changement annoncé (`20` §7.8) ; échange direct : un
  espace, sans onglets ; brouillon par espace. S'ouvre sur l'espace qui a du neuf ; ouvrir est journalisé (RG56).
- **Fil sans participation** : le cadre se lit (gratuit), puis « Cette conversation se lit sur un poste de travail » ; ni canal ni
  activité lus.
- Détecteur de coordonnées inchangé. **Gestes absents**, dits sous le contexte : « Pause, clôture,
  réouverture, archivage et ajout d'un agent : au poste de travail. » Omis aussi : joindre un document, proposer un récapitulatif
  (titres seuls).

## 4. Accueils M1, C1 et cloche
- **Bloc « À traiter »** en tête de M1 et de C1 (C1 garde « À faire », EC-L4K-B-2), absent à `total = 0`. Ordre : mises en relation,
  conversations, modifications refusées ; M1 garde ses campagnes refusées (titre, motif), non doublées ; C1 garde ses lignes réseau
  dessous. Une ligne : libellé, lien 44 px. Chargement : deux squelettes ; erreur : « Impossible de charger ce qui attend votre réponse » et « Réessayer ».

| `kind` | Français | English | Lien |
|---|---|---|---|
| `introductions_to_accept` | {count, plural, one {# mise en relation à accepter} other {# mises en relation à accepter}} · Voir | {count, plural, one {# introduction to accept} other {# introductions to accept}} · View | Relations |
| `unread_conversations` | {count, plural, one {# conversation avec un message non lu} other {# conversations avec des messages non lus}} · Ouvrir | {count, plural, one {# conversation with an unread message} other {# conversations with unread messages}} · Open | Messagerie |
| `campaigns_rejected` (cloche) | {count, plural, one {# campagne refusée à corriger} other {# campagnes refusées à corriger}} · Corriger | {count, plural, one {# rejected campaign to correct} other {# rejected campaigns to correct}} · Correct | Campagnes |
| `revisions_rejected` | {count, plural, one {# modification refusée, l'ancienne version reste en ligne} other {# modifications refusées, les anciennes versions restent en ligne}} · Voir | {count, plural, one {# change declined, the old version stays live} other {# changes declined, the old versions stay live}} · View | Campagnes |

- **Cloche** : entre pastille de rôle et langue, bouton de 44 px ; menu (`aria-expanded`, `Échap` ferme, focus rendu) des mêmes lignes,
  titre « À traiter » / « To do ». Pastille `color-counter-bg/-text`, exacte jusqu'à 9 puis « 9+ », absente à zéro et en erreur, sans
  `aria-live`. Lue à la navigation et au retour du focus. Sous `breakpoint-header`, le rôle se réduit à « Marque » / « Créateur »
  (« Brand » / « Creator ») : à vérifier à 320 px.
- **Nom accessible** : « Ce qui attend votre réponse : {count, plural, one {# élément} other {# éléments}} », à zéro « : rien » ; EN
  « Awaiting your reply: {count, plural, one {# item} other {# items}} », « : nothing ». Menu à zéro : « Rien n'attend votre réponse. » Aucun texte de message, nom ni montant.
