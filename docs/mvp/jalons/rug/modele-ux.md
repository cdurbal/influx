# RUG-B — Arbitrage `expert-ux` : formes
> 2026-12-07 · P, A · F0 « oui à tout » · textes neufs : 01 ; clés gelées : S · « écart » : `R06b` §7 · `CA` campagne, `U` member/ui.

**Bornes.** Aucun texte réglementaire, manque ni montant masqué ; aucun montant côté créateur.
**Tokens : aucun neuf** : `text-title-detail` (26/30/34), `text-key-figure`, `text-aside-figure` (RU-01), `--grid-timeline`
(8 rem), `--grid-campaign-row`, `--breakpoint-form` (640), `--size-property-label-*`, `--container-feed-card`, `--measure-wide`.
Aucune couleur neuve : contrastes calculés (KEO) : tertiaire sur carte 5,85, page 6,24, `surface-raised` 5,38 ; sur
`surface-active` 4,13 : **refusé** (RU-11), secondaire 6,67 ; avertissement sur page 10,78.

## 1. Colonne (F0 Q4 a, D97) et cadre C41
- `StepList` du profil, inchangée, sous l'entrée « Campagnes » : même retrait que les sous-entrées, formes et mots d'état
  (à faire, en cours, faite, à compléter), six lignes dont « Vérifier et envoyer » (`review`). Entrée ancêtre : teinte de
  sous-entrée ancêtre, sans filet ni `aria-current` (un seul, sur l'étape). Sous 1 024 px : rien.
- C41 : `stepsInColumn` ; segments `lg:hidden`, gardés dessous. `toComplete` : triangle + « {n} étape(s) à compléter » en
  méta (RUF), le lien « Il manque n informations · voir la liste » (E07.1-S09) reste à toute largeur. `rejected` : badge
  C13 « À corriger » (avertissement, triangle), `h1` « Corriger votre campagne », motif en C17 sous la tête (F3, E07-Q18).
- **EC-RUG-B-1** : la bascule « Aperçu » des étapes 1 et 3 (E07.1-S18, S19) n'est pas construite : carte en direct =
  reconstitution (RG102, E07-Q19) ; l'aperçu se lit à E07.6 et par son lien permanent. À restaurer si F1 le veut.

## 2. Étapes E07.1 à E07.5
- **E07-Q3** : C22 `radio` si 3 choix courts au plus (droits d'usage) ; C21 radios, une par ligne, de 4 à 6 (exclusivité,
  nature) ; liste au-delà et pour type, catégorie, durée, territoire, délai, frais. Forme décidée par le nombre servi
  (`references`).
- **E07-Q5** : messages clés = lignes de `KeyMessagesField` (1 à 5, « Ajouter » C10 texte, retrait 44 px) dans le repli
  « Facultatif » ; **repli ouvert** sur lien, erreur ou manque (RUF). Éléments attendus (E07-Q4) : quatre cases C21.
- **E07-Q7** : erreur et avertissement RG21 à RG23 en C19 sous le champ (`aria-describedby`, `aria-invalid` à l'erreur) ;
  plus de liste en tête d'étape ; Continuer avec manques : annonce C29 seulement ; C20 est à E07.6.
- **E07-Q12** : C14 `wrap` (jamais l'icône seule) : « Public » en tête de bloc aux étapes 1, 2, 3, 5 et sur le bloc produit
  de 4 ; encadré C24 « Interne » (`titleId`) pour référence, budget, devise, nature, créateurs .
- **E07-Q14** : dessin gardé, zone de 44 px par la recette `before:` (RUB-B §3) : liens de tête et de retour, « Il manque… »,
  « Enregistrer… », « × » de C23 et de C46, **− et + de la quantité** (36 rond gardé, zones sans chevauchement).
  Zéro et `.order` en tertiaire gardés (5,85).
- **C46** : un `fieldset` par réseau coché ; groupe « Contenus livrés à la marque » (UGC) en dernier, visible dès un réseau
  coché ou un format UGC choisi, même ligne − valeur + ; aucun réseau : aide C18, pas d'erreur avant l'examen. Décoché :
  groupe `hidden`, quantités gardées, annonce « Formats {réseau} masqués, gardés tant que la page reste ouverte. » ;
  − à 0 et + à 20 : `aria-disabled`, focus gardé ; `output` `aria-live="polite"`.
- Dates C47 (E07-Q11) : un seul message C19 à la fois sous la date fautive : erreur (format, ordre, 12 mois), avertissement
  (date passée). Budget sans devise : liste désactivée + aide liée ; `giftOnly` : C17 information à la place de la tranche.

## 3. E07.6 et E07.7
- Ordre : tête, notice D86, **manques C20**, carte, récapitulatif, déclaration RG85 (si sensible, case jamais cochée, avant
  les actions), actions, aide. C20 **permanent** s'il reste un manque (contour d'erreur, sans focus à l'arrivée) ; « Envoyer »
  avec manques le focalise et l'annonce. « Envoyer » toujours actif (jamais désactivé muet) ; profil non publié : **remplacé**
  par la notice D86.
- **Notice D86 (E07-Q16, F2)** : `draft`, `rejected` : C17 avertissement, phrase D86 + C11 « Compléter mon profil de marque » ;
  `pending_review` : C17 information, sans lien ; `suspended` : C17 information neutre, sans lien ni motif. Seul « Revenir à
  l'étape 5 » reste. Refus serveur (course) : C17 erreur au-dessus des actions, puis la notice D86.
- **Carte** : C48 inerte dans `creator-view`, titre en `h3`, lien vers l'aperçu (`?from=verifier`, même onglet, flush avant),
  plus le lien explicite « Voir la fiche complète, comme un créateur » (chevron, même adresse). Chargement C09, indisponible C08 + « Réessayer ». **Sans marque publiée** : ni logo ni badge ; plaque vide en tirets + nom neutre « Votre
  marque » (clé neuve, 01 : `review.brandPlaceholder`) ; la notice D86 dit déjà la cause, `preview.brandUnpublished` reste à
  l'aperçu seul. Écart avec A §4 (nom = la phrase) : ses initiales seraient absurdes.
- **E07-Q20** : récapitulatif de la maquette + « Délai de validation » en section 2 ; « Modifier » de chaque groupe.
- **E07-Q23** : coche seule de la maquette refusée : icône 16 nommée « Marque vérifiée » (date : S) ; `m-state` : repère nommé.
- **E07-Q24** : C07 en une colonne (libellé au-dessus) sous 480 px (`sm`), deux colonnes dès 480, 11 rem.
- E07.7 : maquette ; `h1` focalisé ; C17 succès sans chiffre.

## 4. E12.1
- **E12-Q3** : `contact` : la ligne dit `refusal.contact` en texte secondaire sous le motif ambre, sans « Corriger » ; la ligne
  entière mène à E18. `fix` : « Corriger » (C11, zone 44 px, **E12-Q8**, au-dessus du lien étiré) → `?step=verifier`.
- **E12-Q4 (F1)** : notice C17 **information** au-dessus du groupe, aussi avec brouillons ; lien C11 : `draft`, `rejected` ;
  aucun : `pending_review`, `suspended`. Publié sans campagne : C08 seule. Bouton « Créer » toujours vert.
- **E12-Q7** : nom caché « Corriger : {titre complet} », jamais tronqué. Compteur `.n` tertiaire gardé (6,24 sur la page).
- Chargement : titre de groupe + 3 lignes C09 de 76 px ; erreur : C08 + « Réessayer ».

## 5. E18.1
- **Cycle (F3)** : `rejected` : C17 avertissement (motif, E12-Q5) + « Corriger ma campagne » ; `contact` : phrase seule. Pause
  `brand` : repli « Reprendre ». Pause `influx` ou sans origine : phrase fixe à la place du repli, aucun bouton ; barre
  basse **non dessinée** (C39 `idle`), phrase dans « Suivi ». Clôturée : « Clôturée » partout.
- **E18-Q10, Q11** : repli « Clôturer » : C17 avertissement (irréversible), case C21, bouton **danger actif** à toute largeur
  (pleine largeur sous 480). Sans case : C19 sous la case « Cochez pour confirmer », focus à la case. « Annuler »
  referme le repli et rend le focus au résumé.
- **E18-Q13** : titres et chiffres par les tokens de RU-01 ; seuil 640 = `--breakpoint-form` ; ombre sur l'encadré collant
  seul ; avatar C33 40 ; `.ess` = `dl` valide ; repères nommés (encadré, barre, « Suivi »).
- **E18-Q14** : aperçu en **même onglet**, retour « Retour à la campagne ». **Q15** : notice pleine largeur gardée, texte
  borné à `--measure-wide`.
- **C40 « Lire la suite »** (RUB U-11) : texte entier à la première peinture ; mesuré après la mise en page : plus de 5
  lignes, `line-clamp-5` et bouton C10 texte (44 px, `aria-expanded`, `aria-controls`), re-mesuré au redimensionnement ;
  sinon aucun bouton.
- **C53 membre** (RU-18) : variante `brand` : jour en surtitre, ligne = heure tertiaire + phrase ; `--grid-timeline` dès 640
  px, pile dessous (heure au-dessus) ; plus récent d'abord ; **ni acteur ni lectures** (S dit s'ils partent des props).
 

## 6. E08.1, E08.2 et aperçu
- **C48** : carte entière = zone du lien ; titre en `h2` contenant le lien (**E08-Q9**) ; nature de la rémunération et
  « À négocier avec votre commercial » sur la ligne des contenus (F0 Q6) ; icône « Marque vérifiée » nommée (date : S) ;
  close : atténuée sans opacité, C13 « Candidatures closes », aucun lien. Chargement : 3 C09 à la forme de C48.
  « Voir la suite » C10 secondaire sous la grille ; plafond : C17 information ; échec de la suite : C17 erreur + « Réessayer ».
- **E08-Q7** : sous 1 024 px la barre garde « {n} jours » + « Voir mon profil » ; un bloc **« Pour candidater »** (`section`,
  `h2`) clôt la colonne à toute largeur : « La candidature ouvrira avec la messagerie » + mention D48 « À négocier avec votre
  commercial » ; l'encadré ≥ 1 024 ne garde que jours et bouton. Texte inchangé (S confirme).
- **E08-Q10** : `.props` : libellé au-dessus sous 480 px, 8,5 rem de 480 à 639, 12 rem dès 640. Notices RG32 et RG40 : C17
  juste sous la tête, avant « L'essentiel », jamais repliées.
- **Fiche inconnue, close, en pause, marque suspendue** : retour + C08 « n'est plus ouverte » + « Voir les campagnes
  ouvertes » ; colonne simple, ni encadré ni barre.
- **Aperçu (E18 §10)** : composition d'E08.2 ; bandeau C66 `strip` (`preview.banner`) **avant** le `h1`, « Retour à la
  campagne » vivant. Encadré : jours ; « Voir mon profil » en C10 `aria-disabled` + phrase d'explication (clé 01) ; lien de la
  marque rendu en texte simple. Pas de barre. Sans marque : `preview.brandUnpublished` en C17 information dans « La marque ».

## 7. États sans maquette (D88)
F1 : E12-Q4. F2 : E07-Q16. F3 : E07-Q18, E12-Q3, E18-Q7, Q10. Autres : chargement C09 ; indisponible, introuvable : C08 + C10 ; hors ligne C17 en tête du cadre (`account.offline`) ; envoi en cours : libellé du bouton, `aria-disabled` ;
`unavailable`, `unsaved`, `locked`, `invalid` : C17 erreur au-dessus des actions ; 409 : lecture E18.

## 8. Pour S, 00 et F1
S : retrait de `reads` et `actor` (RU-37) ; date du badge de la carte ; phrase de l'aperçu inerte ; mention D48 déplacée (E08-Q7).
00 : EC-RUG-B-1, nom de la carte sans marque, bloc « Pour candidater ». F1 : colonne à 1 024, carte sans marque, clôture à 375.
