# RUE-P — Arbitrage `product-owner` : règles
> 2026-12-02 · fiche `../rue-fiche.md` · F0 « oui à toutes les questions » · relecture S : E11-Q15, Q18, Q22 · consommateurs : 00 (amendements, D94), 01 (textes), 02 à 09.

**Bornes.** Aucune réponse n'exige de route, de champ ni de migration ; aucune ne change la commission,
l'anonymat ni une valeur réglementaire (RU-30, invariant 4). Sinon, la maquette s'applique. « Écart » :
à inscrire en `R06b` §7 par 00. Principe commun : **une tâche n'est « Fait » que sur un fait servi par l'API.**

## 1. Décisions
| ID | Réponse (part de l'arbitre) | Règle touchée | Amendement en 00 |
|---|---|---|---|
| RU-29 | Aucun contrat membre ne sert le délai (`06` RG7, `08` Q6 : paramètre en table), RUE ne touche pas l'API : **aucun délai chiffré dans un texte membre neuf** ; la phrase dit qui examine, sans durée. Un chiffre ne revient qu'avec un contrat qui le sert (décision écrite). Clés existantes à « 1 jour ouvré » (`brand-profile.json` l. 194, 302 ; `creator-profile.json` l. 461 ; `verification.json` l. 38) : à leur jalon (RUF, RUG avec E07-Q17, RUI), même règle ; l'accueil ne les affiche pas | `06` RG7 inchangée | 17 §0 (règle), §2.4, §4.1, §5.1 ; R06a : part écrite |
| RU-38 | E20-Q1, E20-Q2, E11-Q18, E11-Q22 ci-dessous ; écarts du fondateur (D87) à écrire : médiation retirée (E11-Q4), repli de suppression (E20-Q16, D72) ; E20-Q3 : A ; E10-Q4 : RUF | `05` RG3, RG22, RG67 ; D72 | 17 §3.1, §6.1, §6.3 ; D72 ; R06a : part écrite |
| RU-02 | Part `product-owner` pour E01 : `08` RG4 sans exception (E01-Q20). Carte photo (D88) hors RUE ; E02b-Q4, E05b-Q6 : RUH, RUI, même règle ; juriste (D34) inchangé | `08` RG4 | R06a RU-02 |
| RU-14 | Tranchée en F0 (EN en 01, relus en F1) : aucune part ici | — | — |
| RU-30 | S ; aucune réponse ci-dessous ne change une clé de l'invariant 4 | — | — |

## 2. Bloquantes
| ID | Réponse | Règle touchée | Amendement en 00 |
|---|---|---|---|
| E01-Q1 | Bascule : **statut servi du profil**. `draft`, `pending_review`, `rejected` : première visite ; `published` (révision en attente comprise) : vue active, « Bien démarrer » retirée ; `suspended` : notice neutre seule (`brand-profile.json` l. 197), ni tâche ni bouton. Tâche 2 faite si `missingRequired` vide ; tâche 3 : verrou tant qu'il manque, lien « Envoyer… » (E01-Q4) si complet, « En cours d'examen » sans lien ni chiffre en `pending_review`, motif servi + lien en `rejected` ; tâches 4, 5 : E01-Q6. Pilule verte : au plus une, sur la tâche 2 ou 3 quand elle revient à la marque. Publié sans campagne : vue active, `campaign.list.empty.*` | `06` RG3, RG8, RG11 ; `17` §2.4 | 17 §2.4 (marque), §4.1 (états) |
| E01-Q11 | Même bascule. Non publié : première visite ; `published` : vue active ; `suspended` : notice neutre seule (`creator-profile.json` l. 468), sans fil ni campagne (`17` §5.1). Tâche 4 : verrou écrit tant qu'il manque (E01-Q15), « En cours d'examen » en `pending_review`, motif + lien en `rejected`. Tâches 3 et 5 toujours ouvertes, jamais « Fait » (rien de servi) : compteur à 2 sur 5 au plus avant publication | `07` RG4, RG90 ; `08` RG16 ; `09` RG99 | 17 §2.4 (créateur), §5.1 |
| E01-Q2 | RU-29 : tâche 3 marque sans chiffre (« examiné par l'équipe INFLUXX », 01) ; « 8 heures ouvrées » abandonné | `06` RG7 | 17 §2.4 |
| E01-Q19 | RU-29 : tâche 4 créateur sans chiffre (« relu par un commercial INFLUXX », 01) | `06` RG7 | 17 §2.4 |
| E01-Q20 | La date accompagne le badge dans les deux lignes : E01.1-S30 (`grantedAt` de `/v1/me/brand-verification`, `toRefresh` si `to_refresh`) ; E01.2-S22 (`brand.badge.since` du fil). Libellés : `brandProfile.badge.label`, `.toRefresh`, mot pour mot ; aucun libellé court (D34). Forme : B | `08` RG4, RG10 | R06b §7 |
| E11-Q15 | Marque : ni statut ni 18 ans, affichés ou envoyés ; champs exactement RG11 ; corps limité à `advertiserSignupBodySchema` | `05` RG11, RG22 | R06b §7 |
| E11-Q18 | « Changer » gardé dans la méta de l'étape 3 : porte après code (E11b §10), adresse vérifiée gardée, aucun nouveau code ; décoche et efface comme le code actuel (RG4, D66) | `05` RG3, RG4 | R06b §7 |
| E11-Q22 | E11.7 après le code, session ouverte (RG67). « Accéder à mon espace » : accueil du rôle réel. « Utiliser une autre adresse » : `POST /v1/auth/logout`, puis étape e-mail de la porte empruntée, champ vide ; déconnexion en échec : reste sur E11.7, erreur de service et « Réessayer », jamais l'étape e-mail avec une session ouverte. Deux sens, textes symétriques (01). L'écran remplace le bandeau de `17` §2.5 | `05` RG67 ; `17` §2.5 | 05 RG67 ; 17 §2.5 |
| E20-Q1 | Marque : « Nom commercial » (`companyName` validé) en lecture seule, jamais « raison sociale » (`06` RG47) ; lien « Modifier dans mon profil » vers `/compte/profil` ; `companyNamePending` écrit à côté ; la page n'envoie plus `companyName` (contrat inchangé) | `06` RG9, RG15 | 17 §6.1 |
| E20-Q2 | Statut déclaré : créateur seul ; absent pour la marque | `05` RG22 | 17 §6.1 |

## 3. Non bloquantes
| ID | Réponse | Règle touchée | Amendement en 00 |
|---|---|---|---|
| E01-Q3 | Maquette : `h1` « Accueil », badge d'état, « Créer une campagne » secondaire, cadre aligné à gauche ; « À traiter » : campagnes `rejected` seules (relations, messages : Lot 4) ; « tarif » retiré de la recherche (D78) | `17` §2.3, §4.1 | 17 §2.3, §4.1 |
| E01-Q4 | « Envoyer à INFLUXX pour validation » (une clé avec E10), tâche 3 et bloc d'état, quand rien ne manque : lien vers `/compte/profil`, l'accueil n'envoie rien | `06` RG61 | — |
| E01-Q6 | Tâche 4 faite dès qu'une campagne existe, brouillon compris, puis lien vers `/campagnes` ; tâche 5 levée à la publication, jamais montrée « Fait » (la vue bascule) | D86 ; `06` RG8 | 17 §2.4 |
| E01-Q10 | 90 jours | `07` RG50 | — |
| E01-Q12 | Vue active : une ligne par réseau du profil sans badge de propriété actif ni demande en cours, principal d'abord, 3 au plus ; puis chiffres de plus de 90 jours ; rien : bloc absent. Jamais une invitation à publier (`08` RG16) | `07` RG50 ; `08` RG16 | 17 §5.1 |
| E01-Q13 | Maquette : `h1` « Accueil » ; le verrou est dit par la tâche 4 ; aucun encart d'argent (D48, D78, inchangé) | `17` §2.4, §5.1 | 17 §2.4, §5.1 |
| E01-Q15 | Tâche 4 sans nombre : le reste n'est compté qu'en tâche 2 | `07` RG90 | — |
| E11-Q2 | Maquette : « Déjà inscrit ? » et « Pas encore de compte ? » relient portes et `/connexion` (« Me connecter ») ; un seul parcours, mêmes réponses avant le code (RG46, RG113) ; adresse inconnue par `/connexion` : porte après code (existant) | `05` RG2 | 05 RG2 ; 17 §3 |
| E11-Q5 | Code actuel : « Modifier » garde la porte | `05` RG3 | — |
| E11-Q21 | Étape 3 : focus au résumé (C7), chaque entrée porte le focus sur son champ ; `aria-invalid` et message relié gardés ; e-mail, code : focus au champ | `05` RG115 | 05 RG115 ; 17 §3.4 |
| E11-Q24 | `signup.success` retiré : accueil du rôle (première visite), focus et annonce sur son `h1` | `17` §3.5 | 17 §3.5 ; 18 |
| 404 membre | `17` §6.7 tient : « n'existe pas ou ne vous est pas accessible », identique dans les deux cas (`12` RG34, `09` RG100) ; texte propre aux pages membres, 404 de la vitrine (`notFound.*`) inchangé | `17` §6.7 | — |
| E20-Q9 | `email.how` entière (« dans les 24 heures ») | `05` RG58 | — |
| E20-Q14 | Maquette : « cet appareil » sans « Fermer », fermé par « Se déconnecter » ; « tout fermer » dit avant qu'il déconnecte cet appareil | `05` RG56 ; `17` §6.4 | 17 §6.4 |
| E20-Q22 | Fermer le repli annule, et efface le mot tapé ; même règle pour « tout fermer » ; code et effacement inchangés côté serveur | `17` §6.3 ; D72 | 17 §6.3 |
| D86 | Accueil marque : brouillon créé quel que soit le statut, sauf `suspended` (création par « Campagnes ») ; il ouvre le formulaire (E01.1-CA07) et se retrouve par la tâche 4 ; envoi refusé tant que le profil n'est pas publié (CA2 inchangé) ; délai de D86 (3) selon RU-29. Test base CA2-bis : RUG-06 | D86 ; `09` CA2 | — |

## 4. Pour 00 et 01
- 00 : `R06a` RU-29, RU-38 « part de l'arbitre écrite (RUE-P) », RU-02 « part `product-owner` (E01) » ; `R06b` §7 : E01-Q20, E11-Q15, E11-Q18 ; `18` : `signup.success`, `auth.goToSpace`, focus au résumé, « Fermer » courant.
- 01 : textes sans chiffre de délai ; libellés du badge repris tels quels ; textes E11.7 dans les deux sens ; 404 membre.
