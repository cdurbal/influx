# RUR — Étape 3 du profil créateur : les réseaux en liste, une page par réseau
> 2026-12-10 · `product-owner` · Statut : **tranchée** (D100, fondateur, 2026-12-10) · Demande du fondateur validée le
> 2026-12-10 ; arbitrages : « suis tes recommandations », puis « je valide les quatre recommandations » (Q1 à Q4, §11) · Identifiant de jalon : **RUR**

**Sources lues (tranches) :** D96, D97 (`decisions-detail.md`) ; `07` §E (RG41 à RG54) et RG43 amendée par `RUF-00` ;
`17` §5.2, §5.3 (bloc `RUF-00`) ; `22-refonte-ux-ui/02b` (C44), `02c` (C44), `04-animations` (n° 26 à 28), `06b` §7
(l. 301-302), `ecrans/E03a` (E03.3) ; fiche RUH et ses lignes 00, 11, 12 (lecture seule) ; code lu, non modifié :
`CreatorNetworksFields.tsx`, `use-creator-networks.ts`, `creator-networks-view.ts`, `creator-profile-steps.ts`,
`creator-review-view.ts`, `CreatorProfileScreen.tsx`, `member/ui/Wizard.tsx`.

**Numérotation :** dernière règle de `07` : RG119 ; dernier critère : CA74. Cette fiche **réserve RG120 à RG139 et CA75
à CA94 dans `07`** ; ils y sont reportés à la ligne 00 du jalon, une fois D100 tranchée (règle d'or).

---

## 1. Besoin

Le fondateur veut que l'étape 3 de « Mon profil » (« Vos réseaux et vos chiffres ») cesse d'être une pile de lignes qui
se déplient : **une liste courte de réseaux, et une page par réseau** pour le remplir, sans rien changer à ce que l'on y
saisit ni à la façon dont c'est enregistré.

Aujourd'hui (C44, `NetworkAccordion`, D97 (6)) : une ligne par réseau, une seule ouverte à la fois, tous les champs
dans la ligne ouverte. Demain : la ligne ne s'ouvre plus, elle **mène** à la page du réseau.

## 2. Acteurs

| Acteur | Rôle dans la story |
|---|---|
| **Créateur** (membre connecté, profil en brouillon, refusé ou publié) | Seul utilisateur des deux écrans. |
| **Système** (`apps/web`) | Résout l'adresse, garde le brouillon, enregistre au fil de l'eau, place le focus, annonce. |
| **Annonceur** | **Aucun changement** : l'aperçu (moment 2), le profil anonyme (E02b) et la recherche ne bougent pas. |
| **Agent INFLUXX (backoffice)** | **Aucun pendant backoffice** : l'agent ne voit jamais l'assistant du créateur ; la fiche créateur, les files 2 et 7 et « Mes vérifications » côté agent sont inchangées. Rien à superviser, corriger ni relancer de neuf. |

## 3. User stories

- **US1** — En tant que **créateur**, je veux **voir tous mes réseaux d'un coup d'œil, avec leur état**, afin de **savoir
  lequel il me reste à compléter sans tout déplier**.
- **US2** — En tant que **créateur**, je veux **ouvrir un réseau sur une page à lui**, afin de **remplir ses champs sans
  être gêné par les autres réseaux**.
- **US3** — En tant que **créateur**, je veux **revenir à la liste sans rien perdre**, afin de **passer d'un réseau à
  l'autre librement**.
- **US4** — En tant que **créateur**, je veux **qu'un réseau que je viens d'ajouter s'ouvre directement**, afin de **le
  remplir tout de suite**.
- **US5** — En tant que **créateur**, je veux **changer mon compte principal depuis la liste**, afin de **ne pas avoir
  à ouvrir deux pages pour un seul geste**.
- **US6** — En tant que **créateur**, je veux **qu'un manque signalé à l'envoi m'emmène sur la page du bon réseau, au
  bon champ**, afin de **corriger sans chercher**.
- **US7** — En tant que **créateur au clavier ou avec un lecteur d'écran**, je veux **savoir où je suis à l'ouverture
  d'une page et retrouver ma ligne au retour**, afin de **ne pas me perdre**.

## 4. Règles de gestion

Portée : **moments 1 (assistant) et 3 (modification d'une étape) de D97**, créateur seulement. Le moment 2 (aperçu
« Mon profil ») et le profil de marque sont hors champ.

### 4.1 La liste (E03.3)

**RG120 — Une liste, plus d'accordéon.** À l'étape 3, chaque ligne de réseau (`07` RG41, RG42) est une ligne de
liste, dans l'ordre servi par l'API (inchangé). **Aucune ligne ne se déplie** et **aucun champ de saisie n'est affiché
dans la liste.** Restent sur la liste, à leur place actuelle : la phrase de visibilité (`networks.intro`), la légende de
l'étoile (`networks.primary.help`) et l'étiquette de couche publique (`layer.public`, texte gelé, visible sans geste) au-
dessus des lignes ; « Ajouter un réseau » (sélecteur, aide, bouton) dessous ; le message `networks.empty` quand il n'y
a aucune ligne.

**RG121 — Ce que dit une ligne.** Dans cet ordre :
1. l'**icône du réseau** (décorative, D97 (6)) et le **nom du réseau** ;
2. le **pseudo sur le réseau** tel qu'il est dans le brouillon, en **texte simple**, s'il n'est pas vide (jamais un lien) ;
3. l'**état de la ligne en mots**, règle actuelle inchangée (`07` RG43 amendée par `RUF-00`) : « Complet »,
   « À compléter », « Lien à corriger », « Chiffres du {date} » ; puis **au plus deux vérifications** (compte, puis
   audience), libellés gelés mot pour mot, comme D97 (6) (sous réserve de **Q3**) ;
4. l'**étoile du compte principal**.
Un état n'est jamais dit par la seule couleur ni par la seule icône (WCAG AA).

**RG122 — La ligne mène, elle ne s'ouvre pas.** Toute la ligne, **hors étoile**, ouvre la page du réseau (RG124).
C'est une **navigation** : l'adresse change, la ligne peut s'ouvrir dans un nouvel onglet. L'**étoile reste un contrôle
distinct**, à état (`aria-pressed`), et son geste ne change jamais de page. Cibles d'au moins 44 px pour la ligne et
pour l'étoile.

**RG123 — Compte principal, depuis la liste, toujours.** Comportement inchangé (`07` RG41, CA11) : toucher l'étoile
d'une autre ligne en fait le compte principal, l'ancien la perd, et le changement est annoncé **une fois**
(`networks.primary.moved`) ; toucher l'étoile du compte déjà principal annonce `networks.primary.already`. Possible à
tout moment aux moments 1 et 3, quel que soit l'état des lignes.

### 4.2 La page d'un réseau (E03.9, écran nouveau sous E03.3)

**RG124 — Adresse.** `?step=3&network=<code>` sur la page actuelle du profil : `/fr/compte/profil?step=3&network=youtube`,
`/en/account/profile?step=3&network=youtube`. `<code>` est le **code de référence du réseau**, identique en français et
en anglais. Quand le créateur tient **plusieurs lignes du même réseau** (`07` RG42), la première dans l'ordre de la
liste prend `<code>`, les suivantes `<code>-2`, `<code>-3`… (**H1**). L'adresse ne porte **jamais** ni pseudo, ni lien,
ni identifiant de ligne, ni aucune valeur saisie (D60 : aucune donnée personnelle dans les journaux d'accès). Aucune
page neuve : un paramètre de plus sur la page existante.

**RG125 — Résolution de l'adresse.** `network` n'est lu qu'avec `step=3`, et seulement quand l'écran résolu par D97 (1)
est l'étape 3 (moment 1 ou 3).
- **Code inconnu, mal formé, ou réseau absent du brouillon** : la **liste** s'affiche, l'adresse est réécrite en
  `?step=3` **par remplacement** (aucune entrée d'historique ajoutée), **aucun message, aucune erreur bloquante** ; le
  focus va où il irait à l'arrivée sur l'étape 3.
- **`network` avec une autre étape, sans étape, au moment 2, ou sur un profil gelé** (en attente de validation,
  suspendu) : le paramètre est **ignoré et retiré de l'adresse** ; l'écran est celui que D97 (1) résout sans lui.
- La résolution **attend les lignes** : pendant leur chargement, aucun retour prématuré à la liste (RG136).

**RG126 — Ce que montre la page.** Dans cet ordre :
1. le **lien de retour** « Vos réseaux et vos chiffres », précédé d'une flèche vers la gauche (icône décorative de
   `icons.ts`), en haut du contenu de l'étape ;
2. le **titre de la page**, au niveau du titre d'étape (le `h1` reste « Mon profil », constant, D97 (3)) :
   « {réseau} · {pseudo} », ou « {réseau} » seul si le pseudo est vide ; l'icône du réseau peut le précéder (décorative) ;
   le pseudo est celui du brouillon, tel que saisi, sans ajout ni retrait de caractère (**H3**) ;
3. sous le titre, **les mêmes états que la ligne** (RG121, point 3) et, si la ligne est le compte principal, la mention
   « Compte principal » en lecture (étoile pleine + texte `networks.primary.label`) (sous réserve de **Q4**) ;
4. la phrase de visibilité `networks.intro` et l'**étiquette de couche de l'étape** (`layer.revealed`, texte gelé),
   visibles sans geste, reliées à chaque champ comme aujourd'hui (**H2**) ;
5. **exactement le contenu de la ligne ouverte d'aujourd'hui, dans le même ordre et avec les mêmes règles** : pseudo sur
   le réseau (obligatoire), lien du profil, les trois chiffres prioritaires (`07` RG113 à RG116), « Les marques voient »
   au seul compte principal (tranches servies, jamais calculées), source et date des chiffres, « Confirmer mes
   chiffres » (seul geste qui date), pli « Facultatif » (portée, engagement, pseudonyme), état de la vérification en
   lecture avec le lien « Mes vérifications », « Retirer » en deux temps.
**Aucun champ ajouté ni retiré ; aucune règle de validation, de tranche, de date ou de vérification changée.**

**RG127 — Rien de cliquable qui sorte d'INFLUXX.** Le lien du profil saisi n'est **jamais rendu cliquable** (RUFS-1),
le pseudo n'est jamais un lien, ni dans la liste, ni dans le titre, ni dans la page.

**RG128 — Ouvrir une page n'est pas changer d'étape.** À l'ouverture d'une page de réseau :
- **pas d'annonce d'étape** (`wizard.announceStep`) ; le **moment n'est pas réévalué** (D97 (1)) : un brouillon complété
  sur la page reste dans l'assistant jusqu'au prochain changement d'étape ;
- **colonne (≥ 1 024 px)** : **aucun quatrième niveau** ; l'**étape 3 reste l'étape active**, seule porteuse de
  `aria-current` (D74, D97 (2)) ; **segments C41** (moment 1, sous 1 024 px) : l'étape 3 reste l'étape courante ;
- la page s'affiche **depuis le haut** ; le **focus va au titre de la page** (RG126, point 2), sauf ouverture par un lien
  de manque (RG133).

**RG129 — Revenir à la liste.** Le **lien de retour**, l'**étape 3 de la colonne** (ou son segment) et le **bouton
Précédent du navigateur** ramènent à la liste. Le **focus est rendu à la ligne du réseau quitté** ; la ligne est
amenée dans la zone visible par ce focus. Aucune annonce supplémentaire (la ligne focalisée se lit avec son état). Si
la ligne n'existe plus : RG132.

**RG130 — Enregistrement : D96 inchangé.**
- Sur la page, l'**enregistrement automatique** de la ligne fonctionne comme aujourd'hui (pause après la dernière
  frappe, une requête à la fois, nouvelle tentative après 5 s, état d'enregistrement dans le cadre C41).
- **Ouvrir ou quitter une page** déclenche l'enregistrement immédiat de ce que la pause retient, comme un changement
  d'étape, **sans attendre la réponse** ; aucune saisie n'est perdue au passage liste ↔ page.
- **Changer d'étape depuis une page** (colonne, « Continuer », « Précédent » du cadre) **attend la fin des
  enregistrements en vol**, comme depuis toute étape (D97 (7)).
- **Aucun bouton « Enregistrer ce réseau »** ; **aucune demande de confirmation en quittant** la page, l'onglet ou le
  profil : l'assistant n'a pas de garde de sortie, il enregistre au fil de l'eau, et la mise en arrière-plan de
  l'onglet déclenche déjà l'enregistrement de ce qui reste (comportement actuel, gardé) (**H5**).
- **Envoi** : inchangé. Moment 1 : « Vérifier et publier » en fin d'assistant (aperçu avec la liste des manques, C20).
  Moment 3 : comportement actuel d'E03.8, pied « Revenir à mon profil » compris, focus rendu au « Modifier » d'origine.
- Le **pied du cadre** de l'assistant est le même sur la liste et sur la page (sous réserve de **Q2**).

**RG131 — Ajouter un réseau mène à sa page.** Les deux gestes actuels restent (choisir le réseau, puis « Ajouter »).
Une fois la ligne **créée par le service**, la **page du nouveau réseau s'ouvre** (`network=<code>`, ou `<code>-n` si le
réseau est déjà tenu), focus sur son titre, état « À compléter ». **Échec** de l'ajout : on reste sur la liste, message
`networks.failed`, focus gardé sur le contrôle d'ajout, aucune page ouverte. Un **second clic** pendant un ajout en
cours n'ajoute **pas** de seconde ligne.

**RG132 — Retirer un réseau, depuis sa page.** Deux temps, textes inchangés (« Retirer » → « Retirer {réseau} et son
audience ? », « Garder » / « Retirer {réseau} maintenant »). « Garder » : on reste sur la page, focus sur « Retirer ».
Retrait **confirmé par le service** : retour à la liste, l'adresse **remplacée** par `?step=3` (le bouton Précédent ne
mène pas vers la page d'un réseau retiré ; s'il y mène malgré tout : RG125), annonce `networks.removed`, focus sur la
ligne qui a pris sa place dans la liste, sinon sur le contrôle d'ajout (règle actuelle). **Échec** : on reste sur la
page, message `networks.failed`.

**RG133 — Un manque mène au bon endroit.** Depuis la liste des manques (aperçu « Vérifier et publier », C20) ou tout
lien qui nomme un champ obligatoire de l'étape 3 (`missingRequired`, jamais recalculé) :

| Manque | Destination | Focus |
|---|---|---|
| `handle`, `profileUrl` | page du **compte principal** (à défaut, de la première ligne) | le champ manquant |
| `followers`, `figuresDate` | page du compte principal (à défaut, de la première ligne) | « Abonnés » |
| `networkLines` | liste | « Ajouter un réseau » |
| `primaryAccount` | liste | titre de l'étape |

Le pli « Facultatif » s'ouvre si le champ visé y est (règle actuelle des replis). Le focus va **directement au champ**,
pas au titre de la page.

**RG134 — Un réseau incomplet reste visible.** Une ligne incomplète ou en erreur **reste dans la liste**, son état en
mots (RG121). Seul le **compte principal** compte pour l'envoi (D96 (2)) : une autre ligne « À compléter » ne bloque
rien. Une erreur de champ refusée par le service (lien d'un autre domaine, `07` RG43 ; valeur hors bornes, RG46) reste
attachée à sa ligne **pour la visite** : « Lien à corriger » dans la liste, message sous le champ quand on rouvre la
page, focus sur ce champ si l'on y arrive par un lien de manque. La valeur refusée n'est jamais enregistrée (inchangé).

**RG135 — Annonces.** « {réseau} est complet. Bravo ! » (`networks.state.completed`) est dite **une seule fois**, au
moment où la ligne devient complète (en pratique sur sa page), **jamais** au retour à la liste ni à la réouverture de la
page. Le changement de compte principal (RG123) et le retrait (RG132) sont annoncés une fois. Ouvrir une page et revenir
à la liste ne produisent **aucune annonce** (le focus suffit). Aucune autre annonce neuve.

**RG136 — Chargement et panne.** Tant que les lignes se chargent, la liste comme la page montrent le squelette
(`networks.loading`). Lecture en échec : `networks.unavailable` et « Réessayer », sur la liste comme sur la page. Session
expirée, hors ligne, enregistrement en échec : comportements actuels de l'assistant, inchangés.

**RG137 — Profil qui se fige.** Si le profil passe **en attente de validation** ou **suspendu** pendant qu'une page de
réseau est ouverte (envoi depuis un autre onglet, décision d'un agent), l'écran devient l'aperçu sans « Modifier »
(D97 (1) : un profil qui devient gelé quitte toute étape à l'instant).

**RG138 — Téléphone d'abord, deux langues.** Sous 1 024 px : pas de colonne, segments C41 au moment 1, **barre du bas
inchangée** (aucune entrée), lien de retour en haut de la page, grilles des champs sur une colonne sous le seuil
actuel (E03.3-CA05), pseudo long **renvoyé à la ligne, jamais tronqué**. Tout texte neuf existe en **français et en
anglais** (au plus deux clés : modèle du titre, libellé du lien de retour s'il ne reprend pas `wizard.steps.3.title`),
relu par `expert-marketing`. Formats de date selon la langue (inchangés).

**RG139 — Bornes.** Aucune route d'API, aucun champ, aucune migration, **aucune lecture serveur nouvelle** ; aucune
page neuve (un paramètre d'adresse) ; aucun token neuf (icônes par `icons.ts`, jetons existants) ; aucune capture de
maquette ajoutée ; clés gelées de D94 à D99 intactes et visibles sans geste ; **aucun montant, taux, tarif ni net**
(D48, D78) ; **ouvrir une page de réseau n'ouvre ni demande de vérification ni code** (D95 : une visite n'ouvre rien).

### 4.3 Hypothèses (comportement le plus prudent, à valider avec la fiche)

| # | Hypothèse | Pourquoi | Valide |
|---|---|---|---|
| H1 | Deux comptes du même réseau : `<code>`, puis `<code>-2`, `<code>-3` selon l'ordre de la liste | L'adresse ne doit porter ni pseudo ni identifiant ; le rang suffit. Retirer le premier compte rend `-2` inconnu : RG125 | `architecte` (vérifier qu'aucun code de référence ne contient de tiret) |
| H2 | `networks.intro` et `layer.revealed` répétés en tête de la page | L'explication précède la saisie (`17` §5.2) ; un texte gelé reste visible sans geste là où l'on saisit | `expert-ux` |
| H3 | Pseudo du titre tel que saisi, sans « @ » ajouté | Certains réseaux n'utilisent pas « @ » ; ne pas réécrire une saisie | `expert-ux` |
| H4 | Focus au **titre** de la page, y compris après un ajout (amende E03.3-CA03 : « focus sur son premier champ ») | Une page neuve s'annonce par son titre ; cohérent avec l'ouverture par la liste | `expert-ux` |
| H5 | Aucune confirmation de sortie | L'assistant n'en a pas ; tout est enregistré au fil de l'eau | fondateur, avec la fiche |

## 5. Cas limites

| Cas | Comportement |
|---|---|
| Aucun réseau | Liste vide : `networks.empty`, « Ajouter un réseau » ; `?network=…` : RG125 (liste). |
| Code inconnu, majuscules, valeur vide, `youtube-9` inexistant | RG125 : liste, adresse réécrite, aucun message. |
| `?network=` sans `step=3`, au moment 2, profil gelé | RG125 : paramètre ignoré et retiré. |
| Deux comptes YouTube, dont un sans pseudo | Deux lignes ; `youtube` et `youtube-2` (H1) ; titres « YouTube · @x » et « YouTube ». |
| Pseudo modifié sur la page | Le titre suit la saisie ; l'adresse ne change pas (elle ne porte que le code). |
| Pseudo vidé sur la page | Titre « {réseau} » ; état « À compléter » ; manque `handle` si c'est le compte principal. |
| Saisie en pause puis retour immédiat à la liste | Enregistrement déclenché au départ (RG130) ; l'état de la ligne se met à jour à la réponse. |
| Lien d'un autre domaine, puis retour à la liste | « Lien à corriger » sur la ligne ; la valeur n'est pas enregistrée ; après rechargement, l'état suit la dernière valeur enregistrée (inchangé). |
| Enregistrement en échec sur la page | Nouvelle tentative après 5 s, état dans le cadre (inchangé) ; on peut revenir à la liste, la saisie reste en mémoire pour la visite. |
| Onglet fermé ou rechargé sur la page | Mise en arrière-plan : enregistrement de ce qui reste (inchangé) ; rechargement : la même page (l'adresse porte le réseau). |
| Lien partagé ou ouvert dans un autre onglet | Même page, mêmes droits (session du créateur seul) ; un autre membre ou une marque arrive sur son propre écran (inchangé). |
| Deux onglets sur le même réseau | Comportement actuel de l'assistant : le dernier enregistrement l'emporte ; aucune garde neuve (hors périmètre). |
| Réseau retiré dans un autre onglet | Au prochain rafraîchissement des lignes, la page n'a plus de ligne : RG125 (liste). |
| Retrait du compte principal | Règle de service inchangée ; le résultat se lit sur la liste (étoile, annonce CA11 si le principal a bougé, manque `primaryAccount` sinon). |
| Retrait de la dernière ligne | Liste vide, focus sur le contrôle d'ajout (RG132). |
| Double clic sur « Ajouter » | Une seule ligne (RG131). |
| Ajout refusé ou service injoignable | RG131 : liste, `networks.failed`, aucune page. |
| Ligne complétée sur la page | Annonce une fois ; jamais redite au retour (RG135). |
| Brouillon devenu complet sur la page (moment 1) | Le moment ne bascule pas pendant la saisie (D97 (1), RG128) ; il se réévalue au prochain changement d'étape. |
| Profil gelé pendant la saisie | RG137 : aperçu. |
| Session expirée sur la page | Comportement actuel (écran « déconnecté ») ; aucune saisie confirmée perdue. |
| Lecture des vérifications en échec | La page montre ses champs ; l'état de vérification suit le comportement actuel de la ligne ouverte. |
| Profil sans alias | Notice seule, aucune étape (inchangé, `17` §5.2) ; `?network=` ignoré. |

## 6. Critères d'acceptation

Numéros réservés dans `07` (CA75 à CA94).

- **CA75** (RG120) — *Étant donné* un créateur à l'étape 3 avec trois réseaux, *quand* la liste s'affiche, *alors* aucun
  champ de saisie n'est présent dans la liste, chaque réseau occupe une ligne, et la phrase de visibilité, la légende de
  l'étoile, `layer.public` et « Ajouter un réseau » sont visibles sans geste.
- **CA76** (RG121) — *Étant donné* une ligne Instagram de pseudo « lea.beauty », complète, compte principal, *quand* la
  liste s'affiche, *alors* la ligne montre l'icône, « Instagram », « lea.beauty » en texte non cliquable, « Complet » en
  mots et l'étoile pleine avec son nom accessible « Compte principal : Instagram ».
- **CA77** (RG121) — *Étant donné* une ligne dont les chiffres datent de plus de 90 jours, *quand* la liste s'affiche,
  *alors* la ligne dit « Chiffres du {date} » en mots, la date au format de la langue.
- **CA78** (RG122, RG124) — *Étant donné* la liste, *quand* le créateur clique sur la ligne YouTube hors étoile, *alors*
  l'adresse devient `…/compte/profil?step=3&network=youtube` et la page YouTube s'affiche ; *quand* il clique sur
  l'étoile d'une ligne, *alors* l'adresse ne change pas.
- **CA79** (RG123) — *Étant donné* Instagram principal et TikTok, *quand* le créateur touche l'étoile de TikTok dans la
  liste, *alors* TikTok devient le seul compte principal et « TikTok est maintenant votre compte principal ; Instagram
  ne l'est plus. » est annoncé une fois.
- **CA80** (RG126) — *Étant donné* la page YouTube d'une ligne de pseudo « @lea », *quand* elle s'affiche, *alors* le
  `h1` est « Mon profil », le titre de la page est « YouTube · @lea », le lien « Vos réseaux et vos chiffres » est au-
  dessus, et les champs sont exactement ceux de la ligne ouverte d'aujourd'hui, dans le même ordre (comparaison champ à
  champ avec le dernier `main` avant RUR) ; sans pseudo, le titre est « YouTube ».
- **CA81** (RG126) — *Étant donné* la page du compte principal avec des tranches servies, *quand* elle s'affiche,
  *alors* « Les marques voient : {tranche} » figure sous les chiffres ; sur la page d'une autre ligne, aucune phrase de
  tranche.
- **CA82** (RG127) — *Étant donné* un lien de profil saisi, *quand* la liste et la page s'affichent, *alors* aucun
  élément `a` ne porte ce lien ni le pseudo (RUFS-1).
- **CA83** (RG128) — *Étant donné* le moment 1 à 1 440 px, *quand* la page YouTube s'ouvre, *alors* la colonne montre
  les cinq étapes sous « Mon profil », l'étape 3 porte le seul `aria-current`, aucun quatrième niveau n'existe, aucune
  annonce d'étape n'est faite, et le focus est sur le titre « YouTube · @lea ».
- **CA84** (RG129) — *Étant donné* la page YouTube ouverte depuis la liste, *quand* le créateur active « Vos réseaux et
  vos chiffres », *alors* la liste s'affiche à `?step=3` et le focus est sur la ligne YouTube ; *et* le même résultat est
  obtenu par le bouton Précédent du navigateur et par l'étape 3 de la colonne.
- **CA85** (RG130) — *Étant donné* la page YouTube, *quand* le créateur saisit « 48200 » abonnés puis revient à la liste
  avant la fin de la pause, *alors* la valeur est enregistrée (une requête envoyée au départ de la page), la ligne
  reflète l'état à la réponse, et rouvrir la page montre « 48200 ».
- **CA86** (RG130) — *Étant donné* la page YouTube au moment 1, *quand* le créateur choisit « Continuer », *alors*
  l'étape 4 s'affiche une fois les enregistrements en vol répondus ; aucune confirmation de sortie n'est demandée.
- **CA87** (RG131) — *Étant donné* la liste, *quand* le créateur choisit TikTok puis « Ajouter », *alors*, une fois la
  ligne créée, `?step=3&network=tiktok` s'affiche, focus sur le titre « TikTok », état « À compléter » ; *quand*
  l'ajout échoue, *alors* la liste reste affichée avec « Cette action n'a pas abouti. Réessayez dans un instant. » et le
  focus sur le contrôle d'ajout.
- **CA88** (RG131, H1) — *Étant donné* un compte YouTube existant, *quand* le créateur ajoute un second compte YouTube,
  *alors* sa page s'ouvre à `?step=3&network=youtube-2`.
- **CA89** (RG132) — *Étant donné* la page TikTok, la deuxième de trois lignes, *quand* le créateur confirme « Retirer
  TikTok maintenant », *alors* la liste s'affiche à `?step=3`, « Réseau TikTok retiré. » est annoncé, le focus est sur
  la ligne qui suivait, et le bouton Précédent du navigateur n'affiche pas de page TikTok.
- **CA90** (RG125) — *Étant donné* un créateur sans ligne Snapchat, *quand* il ouvre `?step=3&network=snapchat` (ou
  `network=inconnu`), *alors* la liste s'affiche, l'adresse devient `?step=3`, aucun message d'erreur n'apparaît ; *et*
  `?step=2&network=youtube` affiche l'étape 2, adresse réécrite en `?step=2`.
- **CA91** (RG133) — *Étant donné* un brouillon dont le compte principal YouTube n'a pas de lien, *quand* le créateur
  suit le manque « Lien de votre profil » depuis « Vérifier et publier », *alors* la page YouTube s'affiche et le focus
  est dans le champ « Lien de votre profil » ; *quand* le manque est `networkLines`, *alors* la liste s'affiche, focus sur
  « Ajouter un réseau ».
- **CA92** (RG134, RG135) — *Étant donné* une ligne TikTok secondaire incomplète et un compte principal complet,
  *quand* la liste s'affiche, *alors* TikTok porte « À compléter » et la liste des manques de l'envoi ne nomme pas
  TikTok ; *quand* le créateur complète TikTok sur sa page, *alors* « TikTok est complet. Bravo ! » est annoncé une fois,
  et pas de nouveau au retour à la liste.
- **CA93** (RG137) — *Étant donné* la page YouTube ouverte, *quand* le profil passe en attente de validation, *alors*
  l'aperçu s'affiche sans « Modifier ».
- **CA94** (RG138, RG139) — *Étant donné* la liste et une page de réseau, à 375 et 1 440 px, en français et en anglais,
  *quand* on les analyse, *alors* axe ne relève aucune violation, chaque cible mesure au moins 44 px, la barre du bas a
  ses cinq entrées, aucun texte français ne reste en anglais, aucun montant ni « € » n'apparaît, et aucune requête
  réseau autre que les lectures et écritures actuelles de l'étape 3 n'est émise.

## 7. Impacts

**Écrans.**
- **E03.3** (étape 3, moments 1 et 3) : devient la liste.
- **E03.9** (nouveau, page d'un réseau) : reçoit le contenu de la ligne ouverte (E03.3-S07 à S11, état de vérification,
  retrait).
- **E03.8** (modification de l'étape 3, `modif-3`) : même découpage, pied « Revenir à mon profil » inchangé.
- **Aperçu « Mon profil »** (moment 2), « Vérifier et publier » (C20) : seules les **destinations** des liens de manque
  de l'étape 3 changent (RG133) ; le « Modifier » de la section réseaux mène toujours à la liste (`?step=3`).
- **Inchangés** : « Mes vérifications » (E14, ses liens `?step=3` mènent à la liste), accueil créateur, étape 4
  (audience par réseau), E02b et E15 (C44 en lecture, côté marque), backoffice.

**Données.** Aucune (aucun champ, aucune migration, aucune lecture neuve).

**Intégrations.** Aucune : rien vers Brevo ni Apollo, aucun consentement touché.

**Indicateurs.** Aucun neuf. Signal utile à la recette F1 seulement : temps pour compléter l'étape 3 sur `staging`.

**Commission, traçabilité.** Aucun montant (D78) ; aucun chemin vers l'extérieur (RG127) ; anonymat inchangé (le
créateur ne voit que ses propres données).

**Composants et documents à amender à la validation de D100** (ligne 00 du jalon, avant tout code ; **faits par `RUH-00`, D101, 2026-12-10** : `07` E ter et CA75 à CA94, `17` §5.3, `02b`, `02c`, `04-animations`, `01`, `07a`, `matrice/createur.md`, `E03a`, `06b`, `18` §12.8, `decisions.md` ; `CLAUDE.md` §9 reste à l'agent principal) :

| Document | Amendement |
|---|---|
| `07` | RG120 à RG139 (nouvelle sous-section « E ter — Étape 3 : liste et pages de réseau ») ; CA75 à CA94 |
| `17` §5.3 | Puce D100 dans le bloc `RUF-00` (« Réseaux dans l'assistant ») |
| `22-refonte-ux-ui/02b` C44 | Ligne-lien à E03.3 (plus d'état ouvert) ; forme d'origine gardée pour E02b.1 et E15.1 (lecture) |
| `22-refonte-ux-ui/02c` C44 | Propriétés : `open`, `onToggle` sans objet à E03.3, remplacés par la destination de la ligne ; état « ouvert » retiré |
| `22-refonte-ux-ui/04-animations` | n° 28 (réseau ouvert) sans objet à E03.3 ; n° 26 (complet) vu sur la page |
| `22-refonte-ux-ui/01`, `07a`, `matrice/createur.md` | Ligne E03.9 ; sélecteurs E03.3-S07 à S11 rattachés à E03.9 |
| `22-refonte-ux-ui/ecrans/E03a` | E03.3-CA03 amendé (ligne → page ; focus au titre, H4) ; section E03.9 |
| `22-refonte-ux-ui/06b` §7 | Ligne du 2026-12-06 « une seule ligne ouverte » : sans objet à E03.3 (D100) |
| `18` §12.8 | Famille RUR-T (RUR-T1 à T6, RUR-AX) dérivée des CA75 à CA94 |
| `decisions.md` | D96 et D97 : « précisée / amendée par D100 » |
| `CLAUDE.md` §9 | D100 parmi les décisions qui cadrent le travail courant (agent principal, sur accord du fondateur) |

## 8. Chevauchement avec le jalon RUH

RUH (fiche et lignes non commitées, **non modifiées ici**) n'a pas démarré : F0 « à faire » dans `ruh/run.md`.

**Ce que RUH place dans l'étape « Réseaux »** (fiche l. 11-14, lignes 11 et 12, demande groupée F0 Q12) : le code de
propriété (affiché, copiable, avec la consigne du réseau), le dépôt facultatif des captures d'audience, et un état par
réseau avant l'envoi groupé.

**Où ces éléments vont avec D100 :**
- **code de propriété, consigne, captures** → la **page du réseau (E03.9)**, dans la zone qui porte aujourd'hui l'état de
  vérification et le lien « Mes vérifications » (RG126, point 5) ; le code naît d'un **geste sur la page**, jamais de son
  ouverture (RG139, D95, invariant 19 de RUH) ;
- **état par réseau avant l'envoi** → la **ligne de la liste** (RG121, point 3, deuxième rang de D97 (6)) **et** sous le
  titre de la page (RG126, point 3) ;
- **bouton d'envoi groupé** (bloc « Publier » de l'aperçu, ligne 12) : inchangé par D100 ;
- **ligne 11** (API, base) : aucun effet.

**Numérotation** : RUH prévoyait D100 pour son commit 00 ; sa consigne (`ruh/00.md` l. 8) prévoit le numéro suivant si
D100 est pris : RUH prendra **D101**. À signaler à la session qui porte RUH.

**Ordonnancement** : question **Q1** ci-dessous.

## 9. Travail de test (à faire par le jalon, rien n'est modifié ici)

| Fichier | Effet |
|---|---|
| `apps/web/e2e/creator-profile.spec.ts` (tests FR l. 518 et EN l. 1146 : E03.3-T01 à T03) | Les gestes sur une ligne ouverte passent par la page ; ajout, étoile, retrait, tranches `[data-band-of]` relus sur la liste ou la page ; nouveaux cas RUR (adresse, retour, focus, code inconnu). |
| `apps/web/e2e/creator-portfolio.spec.ts` l. 544-554, 634-642 (RUFS-1, RUFT-4) | Le champ « Lien de votre profil » n'est plus sur `?step=3` : ouvrir la page du compte principal ; RUFS-1 rejoué sur la liste et la page. |
| `apps/web/e2e/verification-creator.spec.ts` l. 104, 403 (`[data-network-line] [data-network-head]`) | Les états de tête restent sur la ligne ; l'état de vérification détaillé se lit sur la page. |
| `apps/web/e2e/recette-loaders.spec.ts` l. 62-63 | Squelette relu sur la liste et sur la page. |
| `apps/web/e2e/verification-hub.spec.ts` l. 69, 88 ; `member-shell.spec.ts` l. 823 | `href` `?step=3` inchangés : à vérifier verts, sans modification. |
| `apps/web/e2e/state-board.spec.ts`, `fixtures/recette/states.ts`, `fixtures/recette/loaders.ts` | États `etape-3`, `etape-3-tout` : une ligne ouverte n'existe plus ; un état de page de réseau s'ajoute. |
| `apps/web/e2e/support/visual/couples.ts`, `mockups.ts` | Couples `E03.3:etape-3`, `E03.3:etape-3-tout`, `E03.8:modif-3` : la maquette montre une ligne ouverte ; la liste et la page se comparent chacune à sa partie de la maquette, **sans capture neuve**. |
| `apps/web/e2e/visual/app-deviations.ts` (`RUF-E03.3:etape-3-D1` à `D30`, `etape-3-tout-D1` à `D21`, `E03.8:modif-3-D*`, textes l. 958 et 976 « one row open at a time ») | Écarts à réaccorder par cause (cause D100) ; aucune tolérance ni masque assoupli. |
| `apps/web/tests/creator-networks-view.test.ts` | `openLineAtArrival` sans objet ; résolution du paramètre `network` (code, rang, inconnu) en fonction pure testée. |
| `apps/web/tests/creator-profile-view.test.ts` (`controlOfMissing`) | Destination des manques de l'étape 3 (RG133). |
| `apps/web/tests/frozen-keys.test.ts` | Intact (aucune clé gelée touchée). |
| `charter-headings`, `charter-rendering` | Hiérarchie `h1` « Mon profil » puis titre de page ; rejoués. |

Budget e2e : à fixer par le jalon (`chef-de-projet`), au plus celui d'une ligne de RUF.

## 10. Hors périmètre

- L'étape 4 (audience, réseau par réseau) en pages : non demandée.
- Liens directs de « Mes vérifications » ou de l'accueil vers la page d'un réseau : ils restent sur `?step=3`.
- Réordonnancement des réseaux ; navigation « réseau précédent / suivant » entre pages.
- Profil de marque ; aperçu (moment 2) ; côté marque (E02b, E15) ; backoffice.
- Garde contre deux onglets concurrents.
- Contenu de la demande groupée de RUH (code, captures) : reste à RUH ; D100 n'en fixe que la **place**.

## 11. Questions au fondateur (répondues)

**Réponse du fondateur (2026-12-10), mot pour mot :** « oui, je valide les quatre recommandations » : Q1 (a) RUR avant
RUH ; Q2 pied inchangé ; Q3 vérifications datées gardées ; Q4 mention « Compte principal » en lecture. H1 à H5 (§4.3)
restent à valider par leurs arbitres.

**Q1 révisée le même jour, mot pour mot :** « je voudrais ajouter cette fonctionnalité au jalon ruh ». RUR devient la ligne **RUH-11b**
(`ruh/11b.md`), avant RUH-12 ; ses amendements (§7) passent à RUH-00 (D101), ses textes à RUH-01, H1 à A, H2 à H4 à B,
H5 à F0 Q13, sa recette à F1.

| # | Question | Recommandation | Arbitre |
|---|---|---|---|
| **Q1** | **Ordre avec RUH** : (a) RUR **avant** RUH (petit jalon autonome : 00, textes, un commit d'écran, tests, F1) ; (b) RUR **intégré à RUH**, une ligne avant RUH-12 ; (c) RUR **après** RUH. | **(a)**. RUH-12 écrit alors le code et les captures directement dans la page du réseau, une seule fois ; en (c), RUH-12 les poserait dans l'accordéon puis RUR les déplacerait (tests et écarts visuels refaits deux fois) ; (b) alourdit RUH, déjà élargi par la demande groupée (lignes 11 et 12). RUH, non démarré, n'attend rien d'autre de RUR. | Fondateur, après `chef-de-projet` |
| **Q2** | **Pied de l'assistant sur la page d'un réseau** : garder « Précédent » (étape 2) / « Continuer » (étape 4) / « Enregistrer et finir plus tard » (moment 1), « Revenir à mon profil » (moment 3), ou n'y laisser que le lien de retour en haut ? | **Garder le pied inchangé.** Rien n'est perdu (RG130), le créateur peut finir l'étape depuis la page du dernier réseau rempli, et le cadre reste le même partout ; le retour à la liste a son lien en haut. | Fondateur, avis `expert-ux` |
| **Q3** | **Ligne de la liste** : en plus du nom, du pseudo, de l'état et de l'étoile, garder les deux vérifications datées (compte, audience) de D97 (6) ? | **Oui, les garder.** C'est l'entête validé le 2026-12-06 (libellés gelés, textes soumis au juriste) ; les retirer ferait perdre l'information d'un coup d'œil et changerait des textes déjà relus. | Fondateur |
| **Q4** | **Étoile sur la page du réseau** : simple mention « Compte principal » en lecture (le changement se fait depuis la liste), ou étoile active aussi sur la page ? | **Mention en lecture.** Un seul endroit pour changer de compte principal (la liste, où l'on voit l'autre compte qui perd l'étoile) ; la mention explique pourquoi « Les marques voient » n'apparaît que sur cette page. | Fondateur, avis `expert-ux` |
