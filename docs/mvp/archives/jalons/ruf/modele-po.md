# RUF-P — Arbitrage `product-owner` : règles
> 2026-12-05 · fiche `../ruf-fiche.md` · F0 « oui à tout, 2 à F1, 7a » · consommateurs : A, B, S, 00 (D96), 01 à 09.

**Bornes.** Aucune réponse n'exige de route, de champ ni de migration, ni ne touche la commission, l'anonymat ou un
texte réglementaire (libellés de couche : S). « Écart » : à inscrire en `R06b` §7. Manques = `missingRequired`.

## 1. Bloquantes
| ID | Réponse | Règle | Amendement en 00 |
|---|---|---|---|
| RU-33 | Part de l'arbitre : Q5, Q6, Q7. « Domaine attendu servi par `packages/domain` » non appliqué (il vit en base ; diff vide). | `07` RG22, RG43 | `R06a` : part écrite ; écart |
| E03-Q5 | Tranches au **seul compte principal** : bandes servies, libellés `reference.*`, jamais calculées ; sans bande, `networks.bands.notYet`. Autre ligne : aucune phrase de tranche. | `07` RG22 | `17` §5.3 |
| E03-Q6 | « Complet » : pseudo, lien, 3 chiffres (abonnés, publications, commentaires) confirmés et datés, sans erreur ni péremption. Périmé : `figures.stale`. Lien refusé : « Lien à corriger » + `issues.wrong_network` actuel, sans domaine. Sinon aucun état. « Complet » n'est pas un calcul de manque. | `07` RG43, RG50, RG87 | `07` : état de ligne ; écart |
| E03-Q7 | Âges, genres, publications, commentaires, identité, expérience : visibles, jamais comptés (résumé, segment, « il reste n »), jamais dits « indispensables ». Aucun manque tiré d'une erreur de lien. `accountVerified` n'appartient à **aucune étape** (ni segment ni reprise) : il figure au résumé d'E03.6, lien vers E14.1. | `07` RG4, RG56 ; `08` RG16 | `17` §5.2 |
| E03-Q13 | `draft` : première étape incomplète, E03.6 si aucune. `rejected` : E03.6, motif en tête. `pending_review`, `published`, `suspended` : E03.7 (gelés : lignes en lecture seule). `?step=` valide : étape (E03.8 si publié) ; inapplicable : écran de l'état. Sans alias : notice, aucune étape. Chargement, indisponible, hors ligne : inchangés. | `07` RG3, RG9, RG10 | `17` §5.2 : écran par état |
| E10-Q4 | Pays du siège **en lecture** (C07), `fields.country.help` et lien vers « Mes informations » ; s'il manque, le lien du manque y mène. Saisie en attente enregistrée avant de partir. | `06` RG2, RG15 | `06` RG2 : modifié au compte ; écart |
| E10-Q6 | Réseau décoché : ses formats sont masqués, gardés **tant que la page reste ouverte**, **jamais envoyés** ; recoché, ils reviennent. Groupe UGC (sans réseau) visible dès un réseau coché ou un format UGC choisi. Format déjà stocké d'un réseau non coché : même régime, aucune écriture sans geste. 01 ne promet pas de mémoire après rechargement. | `06` RG27 ; RU-32 | `06` RG27 : format et réseau ; `17` §4.2 |

## 2. Non bloquantes
| ID | Réponse | Règle | Amendement en 00 |
|---|---|---|---|
| E03-Q11 | Libellé visible court, nom accessible = clé complète actuelle ; chaque groupe garde sa légende visible nommant l'**audience** (`audience.*.legend`). | `07` RG55 ; `17` §5.2 | `17` §5.2 |
| E03-Q17 | Un seul mot : `state.pending_review` « En attente de validation » partout. | `07` RG3 | écart |
| E03-Q19 | Récapitulatif : **toute valeur saisie** (bio, chaque réseau dont YouTube, visuels et leur état, jamais un nom de fichier), internes marqués « (privé) » ; facultatif vide omis ; obligatoire vide « À compléter : … » ; aucun montant. Même règle en E10.4. | `07` RG89 ; `06` RG61 | écart |
| E10-Q3 | PNG, JPEG, WebP (`logo.help`) ; annonce `logo.status.uploaded` / `uploadedInReview` ; récapitulatif « ajouté » ou « pas encore ajouté (recommandé) », jamais le nom du fichier ; « Retirer le logo » gardé. | `06` RG15 (D80) | écart |
| E10-Q5 | Marchés et langues à l'étape 2 : segment, compte et manques les suivent ; résumé trié dans l'ordre des étapes (tri d'affichage). Couche publique inchangée. | `06` RG15, RG61 | `06` RG15, `17` §4.2 : placement |
| E10-Q7 | Contrat : nom ≤ 120, présentation 120 à 1 000, 2 secteurs secondaires, 5 tailles, FR et EN, rythme 3, exclusivité 4, droits en cases multiples sans `none`, thématiques 3, marchés et pays d'audience 5. | `06` RG15, RG27 | écart |
| E10-Q10 | Aide du nom : `fields.companyName.help` actuelle. | `06` RG2 | écart |
| E10-Q16 | Profil publié : `review.regime` sous nom, présentation, site, fonction, secteur principal ; `logo.review.regime` sous le logo ; avant et après saisie. Pour le site (interne, RU-23), 01 écrit une variante sans « visible » ni « affichée ». | `06` RG9 | `06` RG9 |
| E10-Q20 | Ligne du badge facultative aussi avant publication : E10.4 (brouillon) et E10.6 (en attente, refusé, publié, suspendu), jamais un manque, n'empêche pas l'envoi ; place d'E10.4 jugée à F1. E10.5 ne dit pas « ensuite » (01). | `06` RG59 ; D95 | `17` §4.2 ; écart |
| E10-Q21 | Comme E03-Q17 : `state.pending_review`. | `06` RG3 | écart |
| E10-Q22 | **Aucun délai chiffré** (RU-29, D94) : la phrase dit qui relit ; retiré aussi de `publish.submitted`, `submit.done`, `statusText.pendingSince`. « À enrichir : {champ} » = premier facultatif vide de l'étape parmi, créateur : thématiques secondaires, ton, déplacements ; portée ; autres pays, âges, genres ; droits, exclusivité ; marque : logo ; droits. Jamais un champ interne. « Complet » : ni manque ni « à enrichir » ; un manque se dit « À compléter ». Vaut en E03.7 et E10.6. | `06` RG7, RG58 ; `07` RG87 | `17` §4.2, §5.2 : succès sans délai, états de ligne ; écart |
| AP4 | Profil refusé : un seul mot, **« À corriger »** / « To correct » (comme les campagnes), avertissement et icône ; `state.rejected` créateur et marque (colonne comprise). Phrases du motif inchangées. | `07` RG10 ; `06` RG10 | `17` §4.2, §5.2 : libellé d'état |
| EC-L2C-15-1 | 01 relit FR et EN, sens de RG9 et RG10 gardé : `status.revisionRefused`, `review.regime`, `review.pending`, `logo.review.*`, `fieldErrors.emptied`, `statusText.published` (le site n'est plus « visible »), `statusText.suspended` ; relus à F1. | `06` RG9, RG10, RG84 | `06` RG84 : clés ajoutées |

## 3. F0 Q4 : places (validées sur capture à F1)
| ID | Réponse | Règle | Amendement en 00 |
|---|---|---|---|
| E03-Q1 | Étape 3 : état de vérification par ligne ; manque « un compte vérifié » vers E14.1. | `08` RG16 | `17` §5.2, §5.3 |
| E03-Q3 | Replis : résidence et langue du compte (lecture, lien « Mon compte »), déplacements (2) ; pseudonyme (3) ; « Ajouter un pays » (4) ; exclusivité, contrepartie, 3 droits (5). Un repli visé par un lien de manque ou portant une erreur s'ouvre. | `07` RG2 | `07` RG2 ; `17` §5.2 |
| E03-Q8 | « Confirmer mes chiffres » (seul geste qui date), source et date sous les 3 chiffres ; visuel édité en dialogue, toutes actions gardées ; `reference.format.*` à défaut de libellé court. | `07` RG50, RG111 | `17` §5.2 |
| E03-Q15 | E03.7, sixième ligne « Visibilité dans la recherche » : interrupteur et conséquence mot pour mot, mêmes conditions d'affichage qu'aujourd'hui. | `07` RG8 | `17` §5.2 |

## 4. F0 Q5 : règles amendées
| ID | Réponse | Règle | Amendement en 00 |
|---|---|---|---|
| E03-Q20 | Action en fin d'assistant (E03.6, E10.4), jamais désactivée, manques nommés en liens ; plus de bouton permanent. | `07` RG4 ; `06` RG5 | RG4, RG5 ; `17` §4.2, §5.2 ; `18` |
| E03-Q16 | Aucune jauge sur le profil créateur ; elle reste à son accueil. | `07` RG86, RG89, RG90 ; `17` §5.2 | RG90, `17` §5.2 |
| E10-Q8 | Aucune jauge sur le profil marque. **Constat :** l'accueil marque n'en montre aucune (hors périmètre) : le score, toujours calculé, n'est plus vu de la marque ; à dire à F1. | `06` RG57, RG61, RG62 | RG57, RG61 ; `17` §4.2 |
| E03-Q4 | Étiquette par étape et par zone interne, reliée à chaque champ (`aria-describedby`). Un champ d'une autre couche porte la sienne : e-mail de contact et ville restent **internes**, même en repli. Libellés : S. Avis RGPD au Lot 6. | `07` RG21, RG112 | RG21, RG112 ; `17` §5.2 |
| E10-Q9 | Même règle. Fonction : **publique**, hors zone interne (RU-31) ; prénom : **révélé à la mise en relation**, jamais sous « INFLUXX seulement » ; e-mail, téléphone, page, site : internes. | `06` RG35, RG62, RG85 | RG62, RG85 ; `17` §4.2 |
