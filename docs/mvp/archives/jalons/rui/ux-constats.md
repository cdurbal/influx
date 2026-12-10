# RUI-U — constats `expert-ux`
> 2026-12-04 · code jusqu'à 4147566e · aucun commit.

**Limite : aucun navigateur ni terminal.** Tout est lu dans le code. Rien n'est vérifié à l'écran : ni 375, 768,
1 024 ou 1 440, ni FR et EN, ni maquettes en regard, ni débordement, ni contraste mesuré, ni `forced-colors`, ni
mouvement réduit. Aucune capture. Le parcours « Marque vérifiée » n'a toujours pas été contrôlé à l'œil. Aucun
test rejoué.

Chemins relatifs à `apps/web/src/components/`.

## Constats « jalon » (3), aucun « bloquant »

**fix-1. « condition remplie » sur un compte « à reconfirmer »**
- Où : `verification/AudienceScreen.tsx` l.165-168 et 225-251.
- Scénario : demande d'audience en brouillon ou envoyée, puis l'agent exige une nouvelle preuve (pseudo changé,
  RG78). La migration `0233` passe les badges en `to_reconfirm` ; je n'y vois aucune annulation de la demande.
  `audienceJourneyOf` rend `deposit` ou `sent`, et `owned` prend le badge du compte quel que soit son état.
- Effet : badge bleu « Compte vérifié — {réseau}, le {date} » suivi de « condition remplie ». Faux (RG4, RG10, RG78).
- Correctif : condition seulement si `isOwnershipEstablished(line)` ; en `to_reconfirm`, `BadgeLine
  warning="state"` à la place (phrase gelée et consigne, aucune clé neuve).

**fix-2. Renouvellement d'audience refusé : badge absent, aucun bouton**
- Où : `verification/AudienceScreen.tsx` l.179-181 et 312-323.
- Scénario : badge `to_refresh`, nouvelle demande refusée. L'étape rend `affirm` avec `previous` refusé, donc
  `Refusal` seule. `audienceActionOf` rend `refresh`, et `restartable` n'accepte que `restart`.
- Effet : pas de « Redéposer une capture », même quand le refus le demande ; badge à rafraîchir et échéance
  disparus (RUI-B §4). Le hub propose « Rafraîchir » ; un lien direct vers la page est une impasse.
- Correctif : `restartable` vrai pour `restart` ou `refresh` ; `RefreshNotice` au-dessus du refus.

**fix-3. Deux décisions contestables sur une ligne : un seul lien « Contester »**
- Où : `verification/VerificationHubScreen.tsx` l.325 (`refusalContest ?? revocation`) et l.389-411.
- Scénario : badge retiré, nouvelle demande dans la fenêtre, refusée. Retrait et refus s'affichent, le seul lien
  vise le refus. Le bandeau annonce « badge retiré, contestable jusqu'au… » (`dueOf` fait passer le retrait).
- Effet : le retrait n'est pas contestable depuis « Mes vérifications » (RG77, E14.1-CA06).
- Correctif : un lien par décision, avec fenêtre et échéance ; à une seule décision, rendu inchangé.

## Avant production (une ligne chacun)
- Focus perdu après « Générer un nouveau code » depuis un code expiré (`OwnershipScreen` l.267-282,
  `BrandVerificationScreen` l.490-506).
- Focus perdu après « Retirer » ou « Écarter » (C64) : le ramener sur « Ajouter ».
- Hub : deux liens « … pour {réseau} » identiques possibles quand les deux niveaux ont une contestation (EC-RUI-02-4).
- Page de marque : `scroll-padding-bottom` ignore `[data-mobile-action-bar]` (`app/globals.css` l.66-71), un élément
  focalisé peut passer en partie sous la barre (WCAG 2.4.11), à voir à l'écran.
- E14.2 sans demande : bouton encore offert après un refus que le hub juge non relançable (`StartStep`).

## Plus tard (une ligne chacun)
- Hub : un second clic pendant un appel déplace `asked`, le motif peut s'écrire sous la mauvaise ligne (l.169-174).
- Badge d'audience `to_reconfirm` : aucune phrase propre, la ligne dit seulement la condition.
- C64 : « Réessayer » et « Écarter » sans nom accessible distinctif ; `rise-in` du fichier (E14 §5) absent.
- « Voir ses campagnes » : si le titre est déjà visible, le clic à la souris ne montre rien.
- `forced-colors` : le bouton primaire du catalogue n'a pas de contour (antérieur au jalon).
- « Marque vérifiée » : « Votre code » est un `p` d'allure de titre, à côté d'un `h3` (EC-RUI-06-1).

## Par écran (lu dans le code)
| Écran | CA | États de §5, focus |
|---|---|---|
| E14.1 | CA01 à CA05, CA07 présents ; CA06 : fix-3 | Chargement, indisponible, vide, hors ligne, commencée, en cours, expiré, à reconfirmer, retiré, contestation. Bandeau : focus au `h2` du réseau. Une action verte au plus |
| E14.2 | CA01 à CA05 ; CA06 sans délai (RU-29) | Cinq négations et « jamais votre mot de passe » ouvertes ; focus par étape, envoi annoncé |
| E14.3 | CA01 : fix-1 ; CA06 : fix-2 ; CA02 en section ouverte (F1) ; CA03 à CA05, CA07, sans chiffres (EC-RUI-03-1) | Verrou, dépôt, échec par fichier, examen, refus, octroi ; envoi sans pièce : message, annonce, focus |
| E14.4 | CA01 à CA05 | Raison ou texte manquant : focus sur le champ ; après envoi : focus au `h2` ; non contestable : C08. Décision d'un retrait contesté non servie (connu) |
| E05b.1 | CA01 à CA03, CA05 à CA11, CA16 ; CA04 à 3 cases (F1) ; CA12 : réserve posée, 57 px non mesurés ; CA13 à CA15 non contrôlés ici | Chargement, introuvable, erreur, 403, 429, hors ligne, sans badge, logo ou fait, singulier. Ordre DOM conforme à §5 |
| « Marque vérifiée » | Conforme à RUI-B §6 | Trois écrans, focus au `h2` d'étape, champs manquants focalisés. `h2` visible et « Votre code » (EC-RUI-06-1) : acceptés |

- **Badge daté** : partout où un badge est affiché ; seul défaut d'état, fix-1.
- **Contraste** : aucun token, couleur ni icône neufs ; rien de mesuré.
- **Mouvement réduit** : rotation de C64 en `motion-safe:`, durées des tokens ramenées à l'instantané.
- **Textes longs et EN à 375** : retours à la ligne prévus (`break-words`, `break-all`, `flex-wrap`). À regarder : la
  taille d'entreprise en `text-key-figure` sur une demi-largeur. « See » est contenu dans « See its campaigns ».

## Écarts N1 à N3 non corrigés, à soumettre en F1
Tous `submitted` dans `apps/web/e2e/visual/app-deviations.ts`. Avis UX sur leurs motifs (lus, non vus) : **accord
recommandé**.
- **RUI-02-D1 à D20** (hub, propriété) : retour nommé et « Mon compte », données, bandeau en liste, libellés et
  mention gelés entiers, composants du catalogue, affirmations ouvertes, gestes en plus.
- **RUI-03-D1 à D12** (audience) : condition datée, trois listes de consignes, fichiers sans nom, annulation, aucun
  délai chiffré, aucun chiffre à l'octroi.
- **RUI-04-D1 à D10** (contestation) : motif entier, fenêtre en jours, formulaire du catalogue, titre de suivi
  gardé, une colonne sous 480 px, retour final.
- **RUI-05-D1 à D12** (marque) : C68 tel que livré, données de recette, encadré C35, terme « Contrôle INFLUXX »
  visible (RUI-B §5 le voulait hors écran), échéance seule par campagne, libellés des référentiels.
- **Hors identifiants** : colonne des niveaux à `--size-property-label-reading-compact` (EC-RUI-02-5, à garder, sans
  token) ; lignes « F1 » de `modele-po.md` et `modele-ux.md`.
- **Angle mort à dire au fondateur** : le couple E05b.1 n'a ni badge ni fait comparé (EC-RUI-05-2) : S04 et S08 à S12
  n'ont jamais été comparés. À parcourir sur `staging` avec badge, logo et faits, comme « Marque vérifiée ».

## Suite
`fix-1.md` à `fix-3.md`, à valider avant F1. Le contrôle à l'écran reste à faire (agent avec navigateur, ou F1).
