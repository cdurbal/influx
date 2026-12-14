# RUJ-P — règles (`product-owner`), 2026-12-14
« Mq » : maquette ; `00 :` amendement à écrire par `RUJ-00` (`—` : aucun).

## 1. Tableau de bord
- **E04-Q03** — Surtitres de la Mq : Profils et visuels, Vérifications, Campagnes et sélections, Fonctionnement, Obligations et contrôles. Une file future prend son groupe à sa livraison. Mq. 00 : `17b` §1.3.
- **E04-Q12** — Revue hebdomadaire : bloc replié en bas, administrateur seul ; « rôle administrateur » : ligne SÉCU ; « autres pays » au bout des pays (F0 4). Seuil d'ancienneté : phrase et lien actuels sous le tableau, mêmes files (RU-26, `06` RG7). « Arrêté à » : le plus ancien des instants servis ; « Évaluées le » retiré. « État des services » : gardé après « Voir les échecs », administrateur seul (RU-26). 00 : `15` RG18, RG21.
- **E04-Q13** — « vide » seul ; « bloquée » quand l'API la signalera. Mq, donnée non servie. 00 : `15` RG24.
- **E04-Q14** — Délai identique dans les files servies (`policy`) : texte de la Mq. Sinon, état non dessiné : le plus fréquent, suivi de « , sauf {file} : {délai} » par exception (aujourd'hui les contestations). Jamais un délai faux. Donnée servie. 00 : —.
- **E04-Q15** — Admis : fond qui s'estompe sur une valeur changée (320 ms), `rise-in` des volets (200 ms) ; mouvement réduit respecté, rien d'autre. Mq. 00 : `15` RG17, RG118.
- **E04-Q16** — « 09 h 41 » **partout au backoffice**, par le formateur unique (`view-model.ts`) : « 22/11/2026 à 09 h 41 » ; formes sans année là où la Mq les montre. Mq. 00 : `17b` §2.
- **E04-Q17** — Mq : le nom de file est le seul lien (ligne étirée), les nombres n'en sont pas ; blocs « À traiter » et « Files » réduits à ses colonnes. 00 : `15` RG15, RG18.

## 2. Listes
- **E16-Q02** — Un tableau par file : première colonne en lien étiré, Échéance en deuxième, Responsable et Verrou en dernier. Aucune colonne actuelle perdue (« État » : icônes dans Échéance et Verrou ; « Ouvrir » : le lien). F0 6, RU-28. 00 : `17b` §2.7.

| File | 1re colonne (sous le nom) | Entre Échéance et Responsable | Filtres propres |
|---|---|---|---|
| 1 | Marque (alerte ; raison sociale si servie) | Origine (champs modifiés), Pays, Complétude | Origine, Pays |
| 2 | Alias (alerte) | Origine (champs modifiés), Pays, Réseaux, Complétude, Badges | Origine, Pays, Réseau, Badge |
| 3 | Alias (alerte ; second lien « Ses visuels ») | Type, Déposé le, Visuels du profil | Profil, Type |
| 4 créateurs | Créateur (alerte, réexamen) | Niveau, Réseau, Pays, Déposée le, Ouverte par, Ancienneté | Tri, À réexaminer, Niveau, Réseau |
| 4 marques | Marque (alerte, réexamen) | Pays, Déposée le, Ouverte par, Ancienneté | Tri, À réexaminer |
| 5 | Créateur | Décision contestée, Niveau, Réseau, Pays, Motif du membre, Déposée le, Ancienneté | Tri, Niveau, Réseau, Décision |
| 6 | Créateur | Réseau, Pays, Modifications, Ouverte le, Dernière modification, Ancienneté | Tri, Réseau |
| 7 | Titre (alerte) | Marque, Catégorie, Examen | aucun |
| 9 | Marque | Campagne d'origine, Langue | aucun |

Filtres communs : ceux que chaque file a aujourd'hui (la 9 n'a ni « Alerte » ni « Responsable »). Files 4 à 6 : tri servi par défaut (ancienneté), hors délai donc en tête ; la ligne de nombre dit le tri.
- **E16-Q04** — Durée seule (« dans 2 h 56 », « hors délai · 49 min ») ; ni date ni infobulle ; « ancienneté au-delà du seuil » en mots sous le nom ; `aria-sort` gardé, « ▲ » retiré. Mq. 00 : `17b` §2.2.
- **E16-Q05** — File vide : « Aucune entrée à traiter. », « La dernière a été traitée il y a {durée}. » (omise sans `lastDecidedAt`), « Les nouvelles soumissions s'y rangent par échéance. » (file 1 ; ailleurs « entrées »). « Vide depuis » n'est pas servi. 00 : —.
- **E16-Q07** — Bouton « Chercher » gardé, masqué visuellement ; Entrée lance. « Réinitialiser » dès qu'un filtre est actif. RU-26, état non dessiné. 00 : —.
- **E16-Q08** — 8 colonnes (F0 7) ; Source, dernière activité et statut se lisent sur la fiche ; « suspendu » ou « supprimé » sous le nom. Filtres gardés : pastille « Synchronisation », puis « Destination » une fois un état choisi (RU-26). Phrase de la Mq « {n} échecs… » : n = paires en échec servies (Brevo + Apollo, règle de `totals`), jamais un cas normal. 00 : `05` RG97.
- **E16-Q11** — L'état écrit est `state` : « synchronisé », « en file », « non tenté », « échec » ; `skipped` : la cause courte (§6). Mq. 00 : —.
- **E16-Q15** — Jamais le terme : « pour cette adresse », « pour ce fragment » (invariant 9, S-2). 00 : —.

## 3. Décisions
- **E05-Q01** — Ordre Mq : À savoir, À contrôler, Ce qu'elle recherche, Entreprise et conditions, Compte, Interlocuteur, Historique ; décision en colonne. 00 : `17b` §2.5.
- **E05-Q02** — Volet « Entrée suivante » et « Revenir à la file » ; rien ne s'ouvre ni ne se prend seul ; « annuler l'enchaînement » disparaît (invariant 4). Mq. 00 : `17b` §2.1, §2.6.
- **E05-Q07** — Une ligne « À contrôler » quand le champ est dans `revisions` (badge « Modifié », « Avant ») : Site web (marque « interne », RU-23), Fonction de l'interlocuteur. « Accroche » (D106, non dessinée, RU-26) : ligne avant Présentation dès qu'elle est remplie ou modifiée. Non modifiés, site et fonction restent à leur place (site « interne »). 00 : `17b` §2.5.
- **E05-Q09** — Quitter par le fil d'Ariane ne change rien : verrou gardé jusqu'à expiration, sans confirmation (en vigueur). 00 : —.
- **E05-Q14** — La phrase de la Mq, sans « (D45, D46) » : un identifiant interne n'est pas un texte d'interface. La lecture reste dite par le chapeau. 00 : —.
- **E05-Q15** — Mq : « Refuser » du volet en bouton principal vert ; E19 s'aligne au Lot 4. 00 : —.
- **E05c-Q04** — « À contrôler » réservé à la file 1. E05c. 00 : —.
- **E05c-Q06** — Décideur en conflit : texte de conflit actuel, ni issues ni « Lever le verrou » (en vigueur). 00 : —.
- **E05c-Q10** — « Échéance » partout (colonne, tri, titres), jamais « SLA » ; hors délai rouge et en mots (D91, F0 2). 00 : `08` RG66, CA42 (tableau unique, F0 6).

## 4. Champ → motifs possibles, file 1 (**E05-Q16**)
Table fermée, des questions, jamais un verdict ; titre au singulier pour une seule. 00 : `17b` §2.5.

| Champ | Questions affichées | Codes servis |
|---|---|---|
| Nom commercial | Nom commercial trompeur ? Doublon d'une marque inscrite ? | `misleading_brand_name`, `duplicate_brand` |
| Logo | Logo non conforme ? | `logo_non_compliant` |
| Accroche | Coordonnée directe ? Contenu illicite ? | `contact_in_public_field`, `illicit_content` |
| Présentation | Présentation trop courte ou incompréhensible ? Coordonnée directe ? Contenu illicite ? | `presentation_insufficient`, `contact_in_public_field`, `illicit_content` |
| Secteur principal | Secteur manifestement incohérent ? | `sector_inconsistent` |
| Site web | Doublon d'une marque inscrite ? | `duplicate_brand` |
| Fonction de l'interlocuteur | aucune (colonne vide) | — |

`other` n'est attaché à aucun champ ; la liste du refus propose toujours les 8 motifs.

## 5. Lettres et heure
`g t`, `g f`, `g c` (Mq) ; **`g s`** Créateurs, **`g a`** Administration ; réservées au Lot 5 : `g d` Affaires, `g e` Alertes. Aucune ne reprend une touche d'écran (`v`, `r`, `l`, `i`, `j`, `k`). Chiffres retirés (F0 9). 00 : `17b` §1.7, §4.11. Heure : E04-Q16.

## 6. Textes non dessinés (français ; les textes actuels non cités restent)
**Tableau de bord**
- 1 entrée hors délai · D'autres entrées hors délai dans les files. · D'autres prises en charge dans les files.
- Entrée sans nom · Les entrées à traiter n'ont pas pu être chargées.
- 1 alerte, en 1 groupe (titre « Alertes » si aucune) · Voir le compte · Compte sans nom
- SÉCU : {nom} a reçu le rôle administrateur, attribué par {par}. Si cette attribution n'était pas attendue, vérifiez-la auprès de {par} et de la personne concernée.
- Revue repliée : {titre actuel} · {n} confirmation(s)
- Tableau de bord actualisé à {heure} : aucun changement. / {n} files ont changé. (1 : la forme de la Mq)
- Actualisation impossible. Les chiffres affichés sont ceux de {heure}.

**Listes**
- 1 entrée · {n} entrées sur cette page · {n} entrées, filtres actifs
- Alertes courtes, file 1 : coordonnée possible · marque semblable publiée (Mq) · site déjà utilisé · domaine inhabituel. Autres files : libellés actuels, initiale en minuscule.
- Vous · {heure} · un collègue · {heure} · Ses visuels

**Inscrits**
- Causes courtes : sans consentement · particulier, hors Apollo · hors périmètre Apollo · exclu par pays (Mq) · pays non validé · opposition · adresse non vérifiée · entreprise non identifiée · compte inactif · test, aucun envoi · cas normal (autre)
- 1 échec de synchronisation à traiter.
- {n} inscrits · les plus récents d'abord (page unique ; sinon « Les plus récents d'abord », aucun total servi ; pied « Page n »)
- 1 inscrit pour cette adresse · recherche exacte, non enregistrée
- {n} inscrits pour ce fragment · recherche partielle, enregistrée à votre nom
- suspendu · supprimé · Sans profil · Ouvrir la fiche (nom non servi)

**Décision**
- Modification d'un profil publié : 1 champ modifié, {champ}. Le reste est déjà validé.
- Accroche · Réseaux · Formats (deux propriétés, sans paires)
- 1 événement · Verrou levé par {nom} · Publié par {nom} · Refusé par {nom}
- Entrée suivante (sans libellé servi)

**Page soumise et échecs** : textes de la Mq ; la vue provisoire des échecs a pour titre « Échecs de synchronisation » et garde ses textes actuels. Le dialogue « Ce n'était pas moi » et les clés gelées relèvent de S.
