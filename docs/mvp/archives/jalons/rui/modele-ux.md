# RUI-B — Arbitrage `expert-ux` : UX
> 2026-12-04 · P et A lus, aucune contradiction.

La maquette s'applique, sauf ci-dessous. « F1 » : écart montré au fondateur ; « 01 » : clé à écrire.
Textes du badge mot pour mot.

## 1. Navigation (E14-Q1)
- Créateur : « Mes vérifications », **2e rang** de « Compte », courante aussi sur les trois parcours ; page-menu C56 :
  ligne C06 `hub` sans icône ni compteur ; 01 : « Faire vérifier vos comptes et votre audience, suivre vos demandes. »
- Retour : E14.1 « ‹ Mon compte » sous 1 024 px ; E14.2 à E14.4 « ‹ Mes vérifications » partout.

## 2. Gabarit E14 (E14.1 à E14.4, « Marque vérifiée »)
- `PageFrame narrow`, `PageHeader titleSize="section"`, étape en `meta` ; C03 à filet haut, **sans carte**.
- Chargement : C09 (E14.1 : `row` × 3 ; parcours : `line`). Lecture en échec : C17 `warning` + « Réessayer ».
- **Refus, retrait** : `Notice warning announce={false}` (parcours) ou C13 `error` (E14.1) ; jamais `ErrorNotice
  announce={false}` (ni `RequestState`, ni `DisputeNotice`, ni `BrandRequestState` pour eux). Échec d'un **geste** : `ErrorNotice` sous le bouton.
- Annonces : `Announcer` (C29) seul ; les `Notice` des écrans portent `announce={false}`.
- Badge : `VerifiedBadge`, sous-ligne RG10 dessous. « À rafraîchir », « à
  reconfirmer » : C13 `warning` `variant="text"`, phrase `verif.badge.*` entière.
- **Une** action verte au plus par écran. `data-*` de `E14` §7 conservés.

## 3. E14.1
Bandeau : C17 `warning`, titre ICU (01), un lien par ligne due (44 px) vers
`#reseau-{code}`, focus sur son `h2` (`tabindex=-1`). Section : `h2` réseau + pseudo (ou son manque). Ligne : `h3` (« Propriété », « Audience ») à 14 px, colonne `size-property-label-reading-compact`
(F1), une colonne sous 480 px. Pied : `verif.advertiser.disclaimer` citée (`text-xs`).

| État | Forme, puis action (suffixe lu « pour {network} ») |
|---|---|
| Vérifié ; échéance proche | badge + sous-ligne ; + `verif.expiry.reminder`, rafraîchir |
| À rafraîchir, à reconfirmer | C13 `warning` + `verif.expiry.toRefresh` ou `verif.reconfirm.notice` ; bouton (le premier de la page est vert) |
| Expiré | `verif.expiry.removed` ; redéposer |
| Absent ; propriété non établie | phrase `line.absent.*` ; « Faire vérifier » ou rien |
| Identifiant manquant | `line.needIdentifier` ; lien C11 |
| Commencée, en cours | C13 `info` (horloge) `state.started` ou `requested` ; reprendre, voir |
| Code expiré | C13 `warning` `variant="text"` ; nouveau code (lien, E14-Q2) |
| Refusé | C13 `error` daté, motif, message, suite ; redemander ; « Contester » + `appeal.window`, `appeal.until` |
| Retiré | C13 `error` « Badge retiré le {date} » (01), `verif.revoked.notice`, message ; même suite |
| Contestation (tous états) | `appeal.state.*` + « Voir ma contestation » ; issue en E14.4 |
| Aucun réseau | C08 `empty` + lien vers le profil |

## 4. Parcours
**E14.2 (E14-Q10).** Affirme : **`h2` hors écran** `ownership.affirm.title`, `affirm.intro`, C65 à deux
colonnes en `h3` : « Ce que le badge « Compte vérifié » affirme » (01 ; `yes`, 4 lignes) et `affirm.not.title` (`no`,
**les 5**), ouvertes. Teintes livrées de C65 (maquette bleu, gris : F1).
- Étape 1 : affirme ; `h2` « Votre code » : C52 (`surface-raised`, `radius-md`, 16 px, contour transparent AP1,
  valeur 20 px `tracking-code`, `break-all` ; « Code copié » 2 s ; échec écrit dessous ; les deux annoncés) ;
  validité ; C51 trois consignes (P) ; `verif.ownership.neverAsk` en C17 `info` ; C26
  `fold` « Ce qui ne suffit pas, et le compte privé » (01) : `code.public`, `notAccepted.*` entiers ; section ouverte
  « Ce que les marques verront » (aperçu actuel) ; bouton ; dessous, en texte : nouveau code, annuler, `renewHelp`.
- Bouton : libellé maquetté (01), **à la ligne**, pleine largeur sous 480 px.
- Sans demande : affirme, `affirm.todo`, aperçu, `neverAsk`, bouton actuel. Refus ou expiré antérieur : C17 `warning`.
- Étape 2 : C17 `success` `confirm.body` (sans `h2` répété), `state.requested`, code **avec « Copier »** et consigne du
  réseau (L2FU-1 ; F1), `confirm.keepCode`, `neverAsk`, retour, annuler. Focus `h1`.
- Code expiré : C17 `warning` + nouveau code, annuler. Octroi : `ownership.done.*`, badge, retour.

**E14.3** (une page). En-tête : badge `accountVerified` daté + « condition remplie » (01).
- Verrou : C17 `info`, titre et corps `audience.locked.*`, lien vers E14.2 ; aucun dépôt.
- Sans demande, puis dépôt : RG96 **ouvert** avant le dépôt (la demande s'ouvre depuis E14.1 : le repli maquetté
  cacherait négations et authenticité ; F1, S) : `h2` hors écran, C65 affirme (4) / n'affirme pas (5),
  aperçu public / interne (C65 `plain`). Sans demande : `affirm.todo`, bouton. Dépôt : `h2` « La capture attendue »
  (01), pièce du réseau, C65 `see.text` (`yes`) / `hide.text` (`hide`) / `never.text` (`no`), `why`, `thirdParty`,
  fraîcheur.
- C64, `h2` « Vos captures » : formats et `private` au-dessus ; ligne = icône 20 | nom + `detail` | action, filets
  `border-subtle`, repli de l'action sous 480 px. Nom = `pieces.item` (S), détail « Déposé » (01) ; attente, envoi :
  `attempt.*` (icône de chargement) ; échec : icône `circle-alert`, motif en texte d'erreur, « Réessayer » s'il se
  peut, « Écarter ». « Retirer » : 44 px, `removeLabel`. Ajout, retrait, échec annoncés. Ajout : clés actuelles
  (F1).
- Envoi : vert, `aria-disabled` sans pièce valide ; au clic : C19 `submitHelp`, focus sur l'action de la ligne en
  échec, sinon sur « Ajouter ». Échec à côté de pièces valides : envoi permis (F1).
- Examen : C17 `info` `sent.body`, `state.requested`, pièces servies en lecture seule.
- Refus : C17 `warning` seule (date, motif, message, suite ; « Redéposer une capture » ; « Contester » + échéance).
- Octroi : badge + sous-ligne (période, authenticité), chiffres en C07 `reading`, échéance, renouvellement ; un badge
  à rafraîchir se montre au-dessus du dépôt avec `affirm.refresh`.

**E14.4.** Décision (phrase, motif secondaire, `appeal.window`, **`appeal.until` en gras**) ; C21 radios, C18, mention
sans pièce jointe, second regard (01, `text-xs`) ; vert + « Annuler » (texte, vers E14.1).
- Suivi : `h2` actuel (focus), C17 `success` `sent.received` tant qu'ouverte, `appeal.state.*`, C07 « Votre raison »,
  « Votre explication » (01). Issue : `h2` `outcome.title`, C17 `success` si infirmée ; `warning` pour maintenue (trois
  formes, « Redemander » en lien), nouvelle demande, autre, sans objet (`E14` §5).
- `appeal.gone` : C08 `closed`, titre « Contestation impossible » (01), retour « Mes vérifications ».

**Empilement (E14-Q10).** Toute C07 du jalon : une colonne sous 480 px (par `className`).

## 5. E05b.1
`PageFrame wide`, `gap="reading"`, C40, `stickyBar="reading"`, réserve étendue de 768 à 1 023 px. Retour C11
« Campagne « {titre} » ». C68 **tel que livré** (fond uni, sans halo : F1), badge daté, « secteur · pays » (pays seul
sans secteur).
- **E05b-Q8, sans logo** : initiales de C33 telles que livrées (précédent E01-Q14 ; « T& » : F1), nom accessible = nom.
- **Encadré, 3 cases au plus** (`h2` hors écran) : le badge occupe **seul la première rangée à toutes largeurs**
  (`brandProfile.badge.label` entier avec date, terme hors écran « Contrôle INFLUXX », 01), filet, puis campagnes
  et taille à parts égales (une seule : toute la largeur). Sans badge : cette seule rangée. Taille : valeur
  `brandProfile.companySize.*` entière, libellé « Taille ». En une rangée : 112 px par case à 1 024 px (F1).
- « Ce qui vous concerne » (`h2` hors écran) : C36 (thème : `ListChecksIcon` ; pays : `MapPinIcon`), puis « pas un
  score » (`text-xs`) ; sans fait, section absente.
- Présentation : 4 lignes ; bouton secondaire `aria-expanded` si le texte déborde.
- « Campagnes ouvertes » : `h2` ciblable (`tabindex=-1`), C06 `campaign` (titre, échéance avec horloge), mention des
  10 sous la liste si `more`.
- « Ce qu'elle recherche » : deux colonnes dès 640, `h3` + C38 par groupe servi (P) ;
  groupe vide absent. « Façon de travailler » : C07 `reading`, puis la phrase des conditions financières.
- Encadré C39 (≥ 1 024) : nombre, échéance la plus proche, « Voir ses campagnes » (vert), filet, non-contact, « Compléter
  mon profil ». Barre (< 1 024, 57 px) : deux lignes + « Voir » taille `bar`, nom accessible « Voir ses campagnes ».
  Les deux focalisent le `h2` (défilement instantané en mouvement réduit).
- **E05b-Q10** : sous 1 024 px, non-contact et lien de profil en **fin de page** (filet, `lg:hidden`).

États : chargement, `h1` « Page de la marque » (01), C09 `card`, `row`, `line` ; introuvable, erreur, 403, 429, hors
ligne : formes actuelles de la fiche ; donnée absente : élément absent ; singulier ICU ; « 10+ ».

## 6. « Marque vérifiée » (E18 §10)
Gabarit §2 ; étapes, focus au `h2` d'étape et retour « Mon profil » inchangés.
1. Affirme : badge en cours s'il y en a un ; refus antérieur en C17 `warning` (`data-request`, `data-reason`) ; `todo`,
   `intro`, C65 `h3` « Ce que le badge « Marque vérifiée » affirme » (01 ; 2 lignes) / `brand.affirm.not.title` (4),
   `byHand`, aperçu, `brandBlock.optional`, bouton vert + retour.
2. Publier : C52 (code, validité), deux façons en liste, `public`, `neverAsk` en C17 `info`, `screenshot`, bloc interne,
  envoyer (vert), nouveau code, annuler.
3. Suivi : C17 `success` `brand.sent.body`, état en attente (`BrandRequestState` admis ici), code tant qu'il vit,
   `keepCode`, `state`, retour, annuler. Octroi : `BrandBadgeLine` (date, à rafraîchir), échéance, renouvellement.

## 7. Tokens, écarts
- **Aucun token, couleur ni icône neufs** : aucun contraste à calculer.
- `EC-RUI-B-1` : C35 `figures` à moins de 4 cases suit §5 ; la case vérifiée prend `labelHidden` (4 cases inchangées).
- `EC-RUI-B-2` : C64 reçoit ses libellés en propriétés (hors `R02c`) ; aucun nombre maximal écrit.
- À S : repli ou ouvert (aperçus, RG96, tout texte dit « ouvert »), nom et détail de C64.
