# RUH-B — Arbitrage `expert-ux` : formes
> 2026-12-10 · P, M, A · F0 « oui à tout » · textes neufs : 01 · clés gelées : S · « écart » : `R06b` §7.

**Bornes.** Aucun texte réglementaire, manque, montant ni indice d'identité masqué ; aucune route ni champ.
**Tokens : aucun neuf.** Contrastes calculés (KEO) : secondaire sur page 10,08 ; tertiaire sur page 6,24, carte 5,85, **sur
`action-disabled-bg` 4,79** ; `text-disabled` **refusé** (3,07 sur carte, 2,51 sur son fond) ; `feedback-warning-icon` 10,78 sur
page. Icônes neuves (une ligne de `icons.ts` chacune) : crayon, `pen-line`, `sliders-horizontal`, `settings`, `grid-2x2`,
`calendar-check`.

## 1. Grammaire des états (F1 à F8, D88) : un composant par cas
- **Page indisponible** (fermé D38, marque non publiée, `gone`, aperçu indisponible) : **C08** à la place du corps, une action
  (C10 ou C11) ; `gone` sans indice du motif (CA49) ; fermé de E02.1 garde les zones 1 à 3.
- **Échec partiel**, contenu gardé (429, erreur, plafonds, campagne refusée) : **C17** au-dessus (429 et plafonds : avertissement ;
  erreur : `ErrorNotice`) + « Réessayer » C10 secondaire ou `request.link` ; pas de pied de page.
- **Chargement** : **C09** à la forme du futur (`card` × 6, `row` × 3, E02b : `photo`, `line`) ; rien avant 1 s (PT6) ; C29.
- **Geste refusé** (cœur, création, liste pleine ou limite) : **C19** sous le contrôle, `aria-describedby`, contrôle inchangé (F5).
- **Valeur non servie** : bloc omis (cellule de C54 : « — » et texte masqué). Hors ligne : `Notice` existante.
- **F5** : zéro liste, S16 sans compteur vers E09.1, phrase « Aucun créateur… » sous S16 dès 1 024, sinon description de S35.
  **F6** : §4. **F2** : « pas encore publié » (E15) = C17 information. **F4** : §7.

## 2. E02.1 recherche
- **Q5, vigilance (M §4)** : une ligne sous « Proposé car », non coupée, à toute largeur : `circle-alert` 16 `feedback-warning-icon`
  (décor), `text-xs` secondaire. Absente si `recent_profile` (étiquette de photo).
- **Photo** : icône bleue près de l'alias, nom accessible daté ; étiquette de M : disponibilité en ton clair, « Profil récent » en
  ton sombre. Visuels `alt=""` (**Q9**), seule la région du carrousel est nommée ; visuel pas encore lu = fond `aria-hidden` ;
  en échec : retiré, points recomptés ; flèches et points dès `min(3, n)`.
- **`onFirstGesture`** (C31, `search`, facultatif, à inscrire en `R02c` par 00) : appelé une fois par montage au premier geste :
  déplacement du pointeur > 8 px sur la piste, roulette horizontale, ←/→/Début/Fin dans la piste, clic sur une flèche. Ni un clic
  simple ni le focus.
- **U-8** : seule la piste (au-dessus du lien étiré) bloque le clic : un clic sur elle, hors bouton et sans geste, déclenche
  `click()` du lien de l'alias.
- **Q10** : S16 et « Voir » vont à la sélection active (E09.2), sans liste à E09.1. **Q11** : chaque pastille ouvre le dialogue,
  focus au premier contrôle de son groupe ; la pastille rapide reste.
- **Q13** : six `card`. **Q14** : sous 480 px, S35 garde sa hauteur : lien « Demander une sélection » (S34) sur deux lignes
  `text-xs`, boîtes du compteur, du lien et de « Voir » disjointes (e2e à 375 et 360). **Q15** : « Ce n'est pas un score »
  = C26 `fold`, bouton avec `info`, `sort.explain` sous le bandeau, hauteur sans animation. **Q16** : × de 24 px, zone de 44 × 44
  par la recette `before:`.

## 3. E02b.1 profil
- **S03, S13, E15-S08** : badge **daté en texte** (P E02b-Q4) ; l'icône seule de S03 est retirée (écart). Mention « ne se prononce
  pas » sous S22 ; pas de S26.
- **Q7** : vigilance **après la dernière raison**, gabarit de C36, icône d'avertissement.
- **Q6 (F5)** : S37 = liste C18 ; « Nouvelle sélection… » ouvre un champ de nom, « Créer la sélection », « Annuler » ; focus au
  champ ; nom vide : C19 existant. Profil déjà dans une autre liste : « Ce profil est déjà dans « {nom} » », bouton suit la liste choisie.
- **Q8** : sous 1 024, un bloc **« Ma sélection privée »** (`section`, `h2`) clôt la colonne : S37, S40, S41 (l'ajout est dans la
  barre S42) ; dès 1 024 l'encadré garde tout ; un seul rendu par largeur (CSS). `data-add-to-selection-mirror`
  sur S05 et S42, `data-add-to-selection` sur S38 seul.
- **Q10** : « Exclusivité » et « Contrepartie non monétaire » en lignes de C07, libellé à la ligne si long. Barres de C37 : intervalle de la tranche (M §6).

## 4. E09 sélections
- **C54** : `table` dans une région nommée et focalisable (`caption` masquée), 8 colonnes, `th scope` ; **1re colonne fixe**
  (`--z-raised`, fond page, filet `border-default`), sans ombre (Q10) ; note en lecture seule (modifier : vue Cartes).
  « Réseau principal » : badge **daté en texte** ; « Abonnés » : tranche courte + `figuresAt` en `text-xs` ; Rythme et Commentaires
  y renvoient par `aria-describedby` (**EC-RUH-B-1** : source et date visibles une fois par ligne). Vigilance absente (M). Sous 768 :
  non rendu, sélecteur absent, choix gardé en mémoire (**Q5**).
- **C22 « Affichage »** = `radio`. Vignette `alt=""`.
- **C55** : lecture (texte + crayon 36, zone 44) ; édition (champ 28 rem, « Enregistrer », « Annuler ») ; nom vide : `aria-invalid`,
  C19, rien envoyé ; envoi : `aria-disabled` ; échec : C19, texte gardé ; succès : éclair 320 ms, focus au crayon.
- **Note (Q4, F6)** : C25 sous le champ : idle, « Enregistrement… », « Enregistrée à {heure} », échec « Modifications non
  enregistrées » + « Réessayer » **sans compte à rebours** (A : aucun réessai seul), hors ligne (`account.offline`), limite (délai
  s'il est servi). Texte gardé ; annonce C29 à l'échec seulement ; « Terminer » envoie et referme.
- **Q7** : « Gérer la sélection » (C26 `danger`) → bouton → confirmation C05 (phrase, « Oui, supprimer » danger, « Annuler ») ;
  focus à « Annuler », rendu au bouton ; suppression : E09.1, annonce, focus au `h1`. **Q12** : « Annuler » plie le formulaire,
  brouillon gardé en mémoire de page, vidé à l'envoi.
- **Page §10** : forme proposée gardée (C02, C42, champs d'E09.3, case S03 si `list` valide) ; confirmation sur place.

## 5. E15 aperçu
- **Décor inerte** (E15-Q1, RU-09, RU-43) : cœur et encadré en `<span>` (aucun bouton) dans un `div inert`, fonds
  `action-disabled-bg`, texte et trait `text-tertiary` (4,79), aucune opacité, aucune donnée (ni nom de liste ni compteur).
  Phrase visible hors du `div inert` : dans la carte dès 1 024, sous le chapeau de C66 en dessous (**Q6**), un seul rendu.
- **Q5** : une date, `figuresMeasuredAt` ; en « après », barre de 0 à la valeur exacte servie, sinon intervalle de la tranche.
  **Q7** : décor ci-dessus ; **Q8** : E14-Q1 suivie. S14 : deux lignes au moins (M).
- **Clavier (RUH-T6)** : E02.1 : S01, S02, S04, S08 à S11, S13 à S16, puis par carte piste, flèches, cœur, alias ; profil : retour,
  S05, visuels, S07, S21, S37, S38, S41 ; focus au `h1` à l'arrivée.

## 6. Réseaux en pages (D100, H2 à H4)
- **H2** : `networks.intro` et `layer.revealed` répétés sous le titre. **H3** : pseudo tel que saisi. **H4** : focus au titre, ajout
  compris (amende E03.3-CA03).
- **Ligne** : lien étiré (C06 `row`) : icône, nom Manrope 700, pseudo, états en mots `text-sm` sans coupe ; **étoile** 44 × 44,
  bouton frère `z-raised`, `aria-pressed`, noms `networks.primary.*` ; chevron décoratif ; anneau sur la ligne.
- **Page** : retour C11 (`chevron-left` + `wizard.steps.3.title`, zone 44) ; titre `h2` « {réseau} · {pseudo} » (à la ligne,
  jamais tronqué) ; états ; « Compte principal » (étoile pleine décorative + texte, ni bouton ni `aria-pressed`) ; pied inchangé ;
  375 : une colonne, mêmes ordres.

## 7. Demande groupée (lignes 11b, 12)
- **Page du réseau, zone de vérification** : (1) état F4 si demande ou badge ; sinon (2) affirmations et **cinq négations** en
  entier avant le geste (E14.2-CA02), puis « J'ai compris, obtenir mon code » ; (3) code, copie, consigne `ownership.code.where.*`
  en 1re ligne numérotée, expiration dite avant le clic, « Obtenir un nouveau code » ; **plus de « J'ai collé le code : envoyer »** ;
  (4) captures facultatives : sans code, C17 `audience.locked.*` ; avec code, consignes de E14.3, « Capture n » et dimensions (jamais
  de nom de fichier, E14-Q5), ajouter, retirer, réessayer, écarter ; aucun bouton d'envoi.
- **Statut par réseau**, mots + icône neutre (jamais `badge-check` ni bleu), sur la ligne, sous le titre et dans le bloc : « À demander »
  (`circle-dashed`), « Prêt, sans capture » et « Prêt, {n} capture(s) » (`circle-check`), « Code expiré » (avertissement,
  `triangle-alert`, « Obtenir un nouveau code »), « Capture en échec » ; après l'envoi, les formes F4 existantes.
- **Bloc « Publier »** : « Ce qui part avec votre profil » (C07 : réseau, statut) ; « À demander » ne bloque pas, avec lien ;
  manque RG4 en C20 vers « Obtenir mon code » du compte principal. **Bouton unique** pleine largeur sous 480 :
  « Envoyer mon profil et mes vérifications » (sans demande : « Envoyer mon profil »), `aria-disabled` au clic, « Envoi en cours… ».
- **Refus** (tout ou rien) : `ErrorNotice` en tête du bloc, focus dessus, « Rien n'a été envoyé. », une ligne par refus « {réseau} :
  {message D95/RG57} » + « Corriger » C11 (44 px) vers la page du réseau, focus au contrôle fautif. **Confirmation** : C17 succès
  (sans chiffre), focus au titre, annonce C29, lien « Mes vérifications » (E14.1) ; si le profil attend la propriété, la phrase le dit.

## 8. Reliquat, preuves, suite
- **Halo de C68 (RUB U-11)** : **reporté** : aucun écran de RUH ne dessine C68 (E05b, clos par RUI) ; ligne de `21` §8 gardée.
- Écarts pour `R06b` §7 : S03 sans icône, C54 en texte daté, décor (RU-09 : fond seul, `text-disabled` refusé), EC-RUH-B-1.
- Preuves : contrastes ci-dessus ; zones de 44 px (recette de RUB-B §3).
- Pour 00 : `R02c` (`onFirstGesture`, C54, C55, décor) ; pour 01 : statuts, bouton, « Rien n'a été envoyé. ».
