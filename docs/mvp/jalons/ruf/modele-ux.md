# RUF-B — Arbitrage `expert-ux` : formes
> 2026-12-05 · modèles P, A · textes neufs : 01 ; clés gelées : S · « écart » : `R06b` §7.

**Bornes.** Ni texte réglementaire, ni date de badge, ni manque masqués ; une mention propre à un champ le suit.

## 1. Cadre
- **Segments** : `current` ; sans manque `done` ; avec manque `gap` avant l'étape courante (relecture : toutes), **`todo`
  après**. Tous liens (écart `E10.1-S05`).
- **F0 Q6** : en méta, après le temps, triangle + « {n} étape(s) à compléter » (alerte), n = segments `gap`, absent à 0 ;
  la marque garde en plus son lien `E10.1-S07` vers `verifier`.
- **C41** gagne `status?` (sous le titre), `toComplete?`, `next?` et `leave?` facultatifs (sans `next`, pas de pied),
  `steps` vide = sans segments (02) ; `check?` (S07), `stepAction?` (« Aperçu ») (08).
- **E03.8, E10.7** : retour « ‹ Mon profil (de marque) » à toute largeur ; E03.8 sans segments, temps (E03-Q18) ni reprise,
  nom d'étape à la place du compteur ; E10.7 garde ses segments.
- **Retour** (E10-Q18, D74) : sous 1 024 px, « ‹ Compte » au-dessus, deux rôles ; jamais deux retours.
- **Correction** (étape ouverte depuis la relecture, en mémoire) : « Revenir à la vérification ».
- **Marque refusée** : **confirmé**, sans `?step` → E10.6 ; « Corriger mon profil » → E10.7 (1re étape avec manque, sinon
  1), pied « Revenir à la vérification » → E10.4, d'où l'envoi (écart : F2 « refusé reprend l'assistant »).

## 2. États non dessinés (RU-27, D88)
Badge C13 = l'état ; notice C17 = motif et geste (F2).

| État | Créateur (E03-Q14) | Marque (E10-Q14, Q15) |
|---|---|---|
| brouillon | assistant, sans badge | `status` : badge neutre « Brouillon » + `E10.1-S04` |
| en attente | E03.7 ; info, sablier ; C17 info `frozen.pending_review` ; lecture seule | E10.6 ; info, sablier ; C17 info `status.pending` + date ; lignes → E10.7 |
| publié | E03.7 ; succès | E10.6 ; succès ; E10.7 : « Publié » + règle `statusText.published`, **jamais « Brouillon »** (Q15) |
| modifications en attente | C17 info `pendingWithPublished` + `pendingFields` | idem, champs nommés par `pendingChanges` |
| modification refusée | C17 alerte `revisionRejected`, message, `revisionKept`, suite | C17 alerte `status.revisionRefused` |
| refusé (± motif) | « À corriger » (alerte, triangle) ; C17 alerte (motif, message, suite), E03.6 et étapes | idem ; E10.6, E10.7 : `status.rejected` (ou `rejectedReason`), `rejectedNext` ; geste sur E10.6 |
| suspendu | E03.7 ; badge **neutre**, cadenas ; C17 info `frozen.suspended` ; lecture seule | E10.6 ; même badge ; C17 info `statusText.suspended` ; lecture seule, ligne du badge accessible |
| sans alias | C08 (carte F2) `page.noStorefront`, aucune étape ; interrupteur inerte dessous | — |

- **Lecture seule** : sans liens, une section par étape (`h2` + C07, valeurs du récapitulatif), toujours visible ; aucun
  champ grisé.
- Chargement C09 ; indisponible C08 + « Réessayer » ; hors ligne C17 alerte. Réseaux, audience : idem ; vide en C08 en
  ligne (`audience.noLines`, lien étape 3).
- Échec d'action ou d'envoi (409, `locked`, `unsaved`) : `ErrorNotice` près du bouton ; envoi : `aria-disabled` ; champ :
  C19 ; enregistrement : C25.

## 3. Écrans
- **E03.6** : récapitulatif ; ligne « compte vérifié » **permanente** (`data-trust-verified` : manque et lien « Mes
  vérifications », ou `trust.verified`) ; interrupteur `visibility.*` (sinon perdu en brouillon et refusé, RG8) ;
  « Publier ». C20 au clic, focalisé : « Étape n — manque » et compte vérifié.
- **E03.7** : liste, puis « Visibilité dans la recherche » **sans lien**, interrupteur et conséquence visibles. Compte non
  vérifié : C17 alerte, lien E14.1. Sous 640 px, état sous le titre (écart).
- **État de ligne** (E03.7, E10.6), le premier qui vaut : « À compléter » (alerte), « Chiffres {réseau} du {date} »
  (alerte), « À enrichir : … » (neutre), « Complet » (coche).
- **Ligne du badge** (E10.4 sous le récapitulatif ; E10.6, 4e) : C06, lien étiré vers sa page. Sans badge : « À demander »,
  `brandBlock.affirms`, `optional` ; demande : info ; refusée, expirée, à rafraîchir : alerte datée ; actif :
  `BrandBadgeLine` ; `noDomain` en C19 ; échec : « Réessayer ».
- **E10-Q23** : fuseau du navigateur ; « aujourd'hui à » : E10.5. **E03-Q21** : X11 : coquille ; X13 : 01.
- **E03-Q10** : C23 livré gardé (sans bouton « Ajouter » : écart) ; liste réelle des réseaux ; retrait en bas de ligne.
- **E03-Q9** : fait (D89).
- **E03-Q12** : tous les réseaux en C22 (pseudo si doublon) ; « Total saisi · Autres » aux trois groupes ;
  `sum_exceeds_100` en C19 ; filet sur un conteneur, pas la `legend`.

## 4. F0 Q4 : replis, ligne d'état
- Repli C26 « Facultatif… (n) », n = champs ou groupes saisissables ; ouvert sur lien, erreur ou manque. E03.2 :
  thématiques secondaires, tons, déplacements, résidence et langue lues (lien « Mon compte » ; résidence manquante : alerte).
  E03.3, par ligne : portée, engagement, pseudonyme. E03.4 : « Ajouter un pays », paires toujours visibles. E03.5 : droits
  (C22 « Non proposé / Inclus / En option »), délai, secteurs refusés, exclusivité, contrepartie.
- Sous les trois chiffres : « Confirmer mes chiffres », source et date, `figures.confirm*`.
- **Ligne d'état** (ligne C44 ouverte, avant « Retirer ») : « Propriété du compte », « Audience », lecture seule :
  `BadgeLine` telle quelle (daté), sinon demande (info, sablier), à reconfirmer, à rafraîchir, refusé, retiré, expiré
  (alerte datée) ou `line.absent.*` ; lien « Mes vérifications » (`#reseau-{code}`) ; gestes à E14.1, assertions
  e2e déplacées (04). Sans pseudo ou lien : `needIdentifier` et le lien `fillIdentifier` actuel.
  Chargement C09 ; échec : « Réessayer ».

## 5. F0 Q5 : étiquettes
C14 **toujours `wrap`** (jamais l'icône seule). Chaque champ : `aria-describedby` vers l'étiquette de son étape, de sa
zone (C24 gagne `titleId?`) ou la sienne.

| Étape | Étiquette | Autres couches |
|---|---|---|
| E03.1 | publique | C24 « interne » : les cinq `identity` ; **e-mail et ville dans un repli à l'intérieur de la zone** (écart) |
| E03.2 | publique | langue du compte : interne |
| E03.3 | révélée | « Compte principal » et « Ajouter un réseau » : publique |
| E03.4 | révélée | listes de pays : publique |
| E03.5 | publique | secteurs refusés : interne |
| E10.1 | publique | site : interne, sur le champ (le code le dit public : 08) |
| E10.2 | publique | — |
| E10.3 | aucune | **fonction publique, prénom révélé**, hors zone, sous la phrase D46 ; C24 : e-mail, téléphone, page |

E10.4 : étiquette par ligne (site, fonction, prénom), jamais « interne » sur la section 3 (écart `E10.4-S09`).

## 6. Composants
**C44** (`ul`)
- Fermé : nom, étoile, état de P (« Complet », « Lien à corriger », périmé « Chiffres du {date} » ; `figures.stale`
  dans le corps), chevron. Ouvert : `surface-raised` ; plusieurs à la fois.
- À l'arrivée : le principal si son étape a un manque ; toute ligne visée ou en erreur.
- Clavier : bascule étendue (`aria-expanded`, anneau sur la ligne), puis étoile ; aucune flèche.
- Étoile : `aria-pressed`, « Compte principal : {r} » / « Faire de {r} le compte principal » ; `size-tag`, `Star`
  (`icons.ts`) en `size-icon-star`, pleine `color-network-primary`, contour `text-tertiary` ; légende visible. Annonces :
  `primary.moved` ; sur la pleine, « {r} est déjà votre compte principal. »
- Retrait en deux temps : « Retirer » → question, focus « Garder » ; « Garder » rend le focus ; confirmé : annonce, focus
  à la bascule suivante, sinon « Ajouter un réseau ».
- Complet : `animate-pop-in`, `animate-done-flash`, « {réseau} est complet. Bravo ! », jamais au chargement. Lecture
  seule : bascules actives, champs et étoile inertes.

**C45** `edit`
- 3 colonnes à toute largeur, `gap-3`, `aspect-photo` ; vignette = bouton « Visuel {n}, {état} » ; dessous, icône + mot :
  approuvé, en modération, modification en modération, refusé, légende non enregistrée.
- Ajout : case en tirets « Déposer un visuel » tant que moins de 8 ; envoi : « Envoi… », `aria-disabled` ; à 8 : absente,
  `portfolio.full`, focus à la dernière vignette. Vide : case + `portfolio.empty`. Gelé : pas de case, dialogue en lecture.
- Sous la grille, toujours : compte, `notice`, `help`, `faceNotice`, échec (« Réessayer ») et, par **visuel refusé**,
  motif et date de suppression (C17 alerte). `offer.negotiation` visible.
- Dialogue C27 `wide` « Visuel {n} » (F0 Q8) : image, état, remplacement, légende et étiquette, `brandConsent` et aide,
  `faceNotice` ; Monter, Descendre, Remplacer, Retirer ; « Fermer » (brouillon gardé, focus à la vignette), « Enregistrer
  la légende ».
- Ordre : bouts `aria-disabled`, focus gardé, « Visuel déplacé en position {n} sur {total}. » Retrait en deux temps dans
  le dialogue ; confirmé : fermeture, annonce, focus à la vignette suivante, sinon la case.

**C46** `choice`
- Réseaux (C21), puis un `fieldset` par réseau coché (surtitre = `legend`, cases, filets) ; UGC selon P. Zéro :
  « Cochez au moins un réseau… ». Plafond : cases libres `aria-disabled`, `limitReached`.
- Clavier natif ; `animate-rise-in` ; « Formats {réseau} affichés. » / « masqués, gardés tant que la page
  reste ouverte. »

## 7. Cibles, logo, tokens
- 44 px (E10-Q13), zones sans chevauchement : étoile, liens C11, retrait de pays, segmentés ; segments : exception RUB-B.
- Logo : C33 64 (vide en tirets), « Déposer / Remplacer », « Retirer » (C11), `E10.1-S16` en C19 ; dessous statut,
  erreur, `logo.review.*`, logo en attente.
- **Tokens : aucun neuf.** **RUET-13** (`EC-RUF-B-1`) : `--color-border-selected` **gardé, justifié** : aucune maquette du
  jalon ne le dessine ; le supprimer toucherait la vitrine (`vitrine-tokens-d59.json`, invariant 3).

## 8. Pour 00 et F1
Écarts : §1, §3, §5. F1 : tête de marque à 375, repli d'E03.1, ligne de vérification, dialogue.
