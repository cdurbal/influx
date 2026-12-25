# L4E-U — constats UX du panneau de proposition
Grille `expert-ux` · skill `design-system-influx` · 2026-12-25 · aucun commit · code lu, rien modifié.
Lu : les quatre tranches, les écrans et composants cités, `proposal-view.ts`, `use-list-keys.ts`, contrats.

**Arrêt D45 / D46 / D78 : non déclenché.** Panneau et compte rendu n'affichent que alias et références ; aucun montant, tarif,
« ⚑ » ni taux ; aucune identité révélée. Aucun constat « bloquant ».

## Conforme
- Trois clics à la souris : ① barre, ② clic dans le motif et saisie, ③ envoi ; aucune saisie par destinataire (RG54).
- Six exigences (RG55) présentes, sous réserve de J2. Geste fermé = `aria-disabled` + phrase écrite, campagne non publiée comprise.
- `Échap` garde la saisie, focus rendu au bouton d'origine ; ✕ nommés ; compteur relié par `aria-describedby`.
- Contraste sur `surface-raised` KEO : erreur ≈ 5,1:1, `text-secondary` ≈ 8,7:1. Contrôles 28 px. Aucune valeur en dur.
- Non vérifié : « gabarit E21 » (introuvable dans `17b` et `20`) ; rendu au navigateur (`dev-react-node`).

## Jalon (à corriger avant la clôture de L4E)

**J1 — 20 créateurs : motif et envoi sortent de l'écran, focus sur le titre.**
`ProposalPanel.tsx` L143 (focus `h2`), L287-305 (liste non bornée), L398-425 (actions `mt-auto`, non collantes).
Scénario : « Sélectionner toute la page » (20) : la liste fait ~600 px, le motif passe sous le pli à 900 px de haut, l'envoi plus bas ;
au clavier 23 arrêts avant le champ. « Au moins aussi rapide qu'un coup de fil » (17b §3.2) n'est tenu que jusqu'à ~5 créateurs.
Correctif : liste bornée et défilante (`tabindex="0"`, nom accessible) ou repliée au-delà de 5 noms ; pied d'actions collant
(`sticky bottom-0`, `bg-surface-raised`, filet) : la confirmation reste séparée de la sélection ; focus dans le motif à l'ouverture
(le dialogue est nommé par `aria-labelledby`).

**J2 — L'aperçu promet « 5 mises en relation » quand le plafond du jour n'en laisse partir que 3.**
`ProposalPanel.tsx` L306-308, L381 ; `proposal-view.ts` L229-238. Seul le plafond par envoi borne la sélection ; `remainingToday`
n'est qu'imprimé. Scénario : 3 restantes, 5 cochées : l'encadré annonce 5, le compte rendu en écarte 2 (`proposal_max_per_agent_day`).
L'aperçu obligatoire (RG55) annonce une conséquence fausse.
Correctif : si `count > remainingToday`, ligne de plafond en avertissement, icône **et** phrase, `willCreate` au nombre réel ; ne pas
désactiver (le serveur juge, RG53). FR : « Seules 3 propositions peuvent encore partir aujourd'hui : 2 seront écartées. » EN : « Only
3 more proposals can go today: 2 will be skipped. » Le PO confirme l'ordre d'écart.

**J3 — Un envoi refusé ne répond rien ; « trop court » n'est pas écrit comme une erreur.**
`ProposalPanel.tsx` L215-218, L323-346, L402-410. Scénario : motif de 4 caractères, ‹Entrée› sur « Envoyer » (`aria-disabled`) : seule la
bordure rougit, le compteur reste en `text-secondary` (seul « trop long » le colore), focus immobile, rien d'annoncé. 17b exige
compteur rouge **et** message écrit. `ProposalActDialog.tsx` L69 déplace déjà le focus : les deux dialogues divergent.
Correctif : après tentative, compteur en `feedback-error-text` avec icône et phrase (« Minimum 10 caractères : il en manque 6. »),
focus dans le champ ; pièce commune avec `ProposalActDialog`.

**J4 — `Échap` et ✕ actifs pendant « Envoi… », « Annuler » non.**
`ProposalPanel.tsx` L207-213, L446-453 (sans garde), L417-424 (gardé). Scénario : ‹Échap› pendant l'envoi : le panneau se masque, la
requête aboutit dans un dialogue fermé (focus sur un élément masqué, L151-155), rien n'est annoncé, la barre affiche encore « (5) », la
demande de la file 9 se clôt à l'insu du commercial, qui croit avoir annulé.
Correctif : `Échap` et ✕ inertes pendant `sending` ; à l'arrivée du compte rendu, `announce(report.title)` et réouverture si fermé.

**J5 — Retirer un créateur dans le panneau : focus perdu, rien d'annoncé, état « 0 » absurde.**
`ProposalPanel.tsx` L278-302 ; `IdentifiedSearchScreen.tsx` L457-460 (pas d'`announce`, contrairement à `toggle` L314-325). Scénario :
‹Entrée› sur le ✕ du 3e : le bouton disparaît, le focus tombe sur `body`. Le dernier retiré : « Envoyer les 0 propositions », « 0 mises en
relation distinctes seront créées », envoi grisé décrit par `hintId` (conseil du motif), pas par une raison.
Correctif : focus sur le ✕ suivant (sinon précédent, sinon titre de liste) ; `announce(count)` ; à 0, raison écrite « Aucun créateur
sélectionné : refermez le panneau et cochez-en au moins un. », libellé « Envoyer », puce « créées » masquée.

**J6 — ‹Espace› ne coche pas la carte focalisée (17b:1014).**
`use-list-keys.ts` L56-95 (‹j›/‹k› seuls), `IdentifiedResults.tsx` L445-450, L653-670. La case précède le lien du nom : après ‹j›, ‹Maj+Tab›
puis ‹Espace› par carte ; ‹Espace› sur le lien fait défiler la page. Correctif : option `toggle` du hook (‹Espace› sur un lien de nom
clique la case ; désactivée, lit la phrase de `pickNoteId`) et ligne dans l'aide ‹?› : « Espace : cocher ou décocher ».

**J7 — « Rejouable. » sans geste : « Retour à la recherche » vide la sélection.**
`ProposalPanel.tsx` L189-197 ; `IdentifiedSearchScreen.tsx` L461-465 ; contrat `backoffice-proposals.ts` L134-140 (échec : alias, cause,
`replayable`, sans identifiant). Correctif : garder cochés les écartés rejouables (rapprochement par alias, ou `creatorId` dans
`failures`, arbitrage PO) et annoncer « 1 créateur écarté reste coché ».

**J8 — Phrase fausse.** `IdentifiedResults.tsx` L522-524 : « …ouvrez la recherche depuis une campagne puis cochez-les » s'affiche sous la
barre d'une recherche déjà liée à une campagne. Correctif : seule la première phrase si `pick !== null`.

## Avant production
- P1 File 9 : le compte rendu n'offre que « Retour à la recherche » (`ProposalPanel` L584-586) ; ajouter « Retour à la file », primaire si `queueRequestId`.
- P2 Compte rendu en double (liste L518-529 + repli de liens L567-583) : une liste de liens ; 17b prévoit « Voir les N mises en relation ».
- P3 `ProposalWithdraw.tsx` L38-51 sans `router.refresh()` : après retrait, la fiche garde « clos : validée » et « Réattribuer ».
- P4 Session expirée à l'envoi : `router.replace("/")` (L224-227) perd motif et motifs perso ; session courte (RG116).
- P5 `sendFailureWords` sans cas 403 : « L'envoi a échoué » ; 17b exige le rôle requis nommé.
- P6 `PersonalReason` (L476-490) : `aria-invalid` sans `aria-describedby`, phrase unique qui ne nomme pas le créateur, dès la 1re frappe.
- P7 Sous ~1 400 px, le panneau de 480 px recouvre grille et cases : « voit encore qui il a coché » faux ; réserver une marge à l'ouverture.
- P8 `role="status"` enveloppe le compte rendu entier, boutons compris (L510-516) : le réserver au titre et aux décomptes.
- P9 Ligne de campagne sans échéance (écart L4E, 17b L846) : le contexte ne la porte pas ; ajout API.

## Plus tard
« Reprendre un modèle » absent (17b L826) : conforme si le report de Q1 est la décision, à vérifier dans `F.md` · panneau en français
seul (D36) · `Échap` sans effet quand le focus est hors du panneau.

## À valider par le fondateur
Aucune couleur ni token neuf. J2 et J7 touchent une règle (plafond du jour, rejeu) : le `product-owner` confirme avant correction.
