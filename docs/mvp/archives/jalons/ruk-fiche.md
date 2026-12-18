# Jalon RUK — Backoffice : fiches, recherche identifiée, administration
> Source : `lot3bis-plan.md` l. 36, `22-refonte-ux-ui/08-plan-de-developpement.md` l. 180-194 · 2026-12-16 · Statut : à valider · Annexe : `ruk/annexe.md`

## Objectif et périmètre
Reproduire **à l'identique** les maquettes `proto-bo-fiche-compte` (marque, corriger, calme, createur), `proto-bo-campagne`
(ouverte, validation, pause, close, corriger), `proto-bo-recherche` (prerempli, libre, vide, chargement) et
`proto-bo-admin` (synchro, synchro-normaux, dv-liste, dv, dv-degrade, invitations, invitation-creee, comptes, apollo,
sante) : E06.1, E06.2, E17.1, E13.1, E21.1 à E21.7. Sans maquette, au gabarit E21 : réglages de recherche, sources de
registre, invitations internes, six autres actions de double validation, confirmation d'identité (`E21b` §10).
**Ne change pas :** API, base, contrats (un champ excepté, invariant 3), domaine (lectures servies par RUD) ; droits agent et administrateur ; journal ;
motifs, plafonds et règles de la double validation ; textes réglementaires ; apps/web/src.
**Hors périmètre :** Suspendre, Réattribuer (E06-Q17) ; désactivation et transfert d'un compte interne (E21-Q17, Lot 5) ;
état `lot4` de la recherche ; état `desactiver` ; téléphone et files du Lot 4.

## Invariants
1. **La maquette est la source de vérité** : structure, ordre, textes, mesures. Rien d'ajouté qu'elle ne montre pas, sauf
   F0, la donnée non servie ou RU-26 ; un doute = arrêt et question au fondateur, jamais un choix silencieux.
2. Réponses F0 (`ruk/F0.md`) appliquées mot pour mot ; elles priment sur la maquette là où elles l'écartent.
3. Diff vide : `apps/api`, `supabase`, `packages/contracts`, `packages/domain`, `apps/web/src`, `packages/ui`, **sauf le champ `setting` de `syncFailureRowSchema` (06a, FA a, fondateur 2026-12-17)**. Aucun token
   neuf sans ligne de B dans `tokens-backoffice.css`. `apps/web/e2e` et ses couples sont dans le périmètre.
4. Aucun geste d'exploitation perdu (RU-26) : chaque « Fonctionnalités à préserver » de E06a, E06b, E17, E13, E21a, E21b
   a sa place et un test vert (RUK-T2).
5. **Double validation intacte** (D84, `03` PD1 à PD7, RU-41) : écran distinct, 60 s, mot de passe et code (B-5),
   justification écrite en mode dégradé, aucun mode dégradé pour les réglages de recherche, objet nommé par `target`,
   jamais par identifiant ; appels et charges inchangés (RUK-T3).
6. Motif fermé et aperçu partout où l'API les exige (rejeu `05` RG101, actes et correction de campagne, correction de
   compte, révocation) ; rejeu plafonné à 200 ; cas normal sans rejeu (RG103) ; échecs et cas normaux jamais additionnés
   (RG100) ; aucun export (RG106, `10` RG76).
7. Lectures journalisées inchangées : fiche une fois par ouverture (`15` RG40), visuel au seul geste (RU-42), chaque
   recherche identifiée (`10` RG78), campagne ; aucun appel sans geste ni en double (RUK-T4).
8. Donnée identifiée dans C62 seulement (RUCS-5 soldé) ; paire bloquée : une phrase, jamais motif ni auteur (`10` RG71).
9. Aucun montant, aucun taux, aucune devise, aucun tarif créateur (D48, D78).
10. Campagne publiée ou en pause figée (réponse 1 du 2026-11-13) ; brouillon par titre et type (réponse 2) ; brief entier,
    21 champs corrigeables et leurs éditeurs (RU-39).
11. Entrées et écrans administrateur invisibles d'un agent ; refus de la santé tracé (RUK-T7).
12. Textes réglementaires mot pour mot (RU-30) : clés gelées de S (RUK-T1).
13. Un gabarit par forme : C61 pour les deux fiches et la campagne, C58 pour les tableaux ; la vue provisoire des échecs
    d'Inscrits part en 06 ; les copies partent avec leur dernier appelant ; aucune logique métier dans un composant ;
    jumeaux de `ui/` identiques à apps/web (G8).
14. Aucune saisie perdue (`15` RG116) : motif, commentaire, valeur, justification survivent à une erreur et à un repli
    refermé.
15. Aucune assertion retirée ni assouplie, aucun plancher baissé ; assertion remplacée listée dans le corps du commit ;
    chaque `CA` couvert nommé dans le titre de son test.
16. axe 0 à 1 440 et 1 024 ; clavier seul ; focus visible ; mouvement réduit ; un seul nom accessible par bouton.
17. N1 à N3 des états dessinés en local (`E2E_VISUAL=app`) ; tolérances et masques intacts ; aucune image au dépôt.
18. e2e : +20 s au plus pour le jalon (annexe § Tests), corrigé du bruit.
19. INFLUXX (deux X) ; français seul (D36) ; hors délai rouge et en mots (D91) ; heure « 09 h 41 » (D109).

## Lectures
`R..` = `docs/mvp/22-refonte-ux-ui/` ; `E06a`, `E06b`, `E17`, `E13`, `E21a`, `E21b` = `R../ecrans/E…` ; `BO` =
`apps/backoffice/src/components` ; `BT` = `apps/backoffice/tests` ; `PW` = `apps/web/e2e` ; `MQ` =
`docs/audit-ux-ui/prototypes`. Communes : fiche ; F0 ; modèles P, A, B, S dès leur ligne faite. Maquettes : **lire la
source HTML** aux lignes citées, 32 Ko au plus par tranche. Chaque commit de code : `pnpm check:fast`, la spec de
l'écran, `E2E_VISUAL=app` de ses couples.
| # | Tranches (le prompt complète) |
|---|---|
| P | §9 de E06a (l. 175-194), E06b (l. 109-116), E17 (l. 147-164), E13 (l. 170-189), E21a (l. 145-162), E21b (l. 150-180) ; `R06a` l. 73, 86-90, 177-215 ; `15` l. 392-480, 844-909 ; `17b` §3.3, §3.5, §3.6, §3.8, §3.13, §3.15 |
| A | §1, §8 des six fiches ; `ruj/modele-archi.md` §3 (archives) ; `BO/bo-nav.ts`, `AccountScreen.tsx`, `AccountsScreen.tsx`, `accounts-failures.tsx`, `DualControlScreens.tsx` |
| B | §2, §3, §5 des six fiches ; `R02c` ; `ruj/modele-ux.md` (archives) ; `BO/ui/RecordLayout.tsx`, `PropertyList.tsx`, `IdentifiedView.tsx` |
| S | modèles P, A, B ; `rud/modele-secu.md`, `ruj/modele-secu.md` (archives) ; `03` l. 120-135 ; `BT/frozen-keys.test.ts` |
| 01, 02 | `MQ/proto-bo-fiche-compte.html` l. 12-94, 121-345 ; E06a ; `AccountScreen` (829 l.), `Account*Block(s)`, `account-*-view.ts`, `account-record-forms.ts` |
| 03 | même maquette (état createur, l. 124-335) ; E06b ; `AccountCreatorBlocks`, `account-creator-view.ts` |
| 04 | `MQ/proto-bo-campagne.html` l. 12-96, 123-281 ; E17 ; `CampaignRecord*`, `CampaignActReason`, `campaign-record-view.ts` (835 l.) |
| 05 | `MQ/proto-bo-recherche.html` l. 12-114, 148-255 ; E13 ; `Identified*`, `identified-search-view.ts` (836 l.) |
| 06, 07 | `MQ/proto-bo-admin.html` l. 12-82, 133-270 ; E21a ; `AccountsScreen`, `accounts-failures.tsx`, `ReplayPanel`, `DualControlScreens`, `ActionFeedback` |
| 08 à 10 | `MQ/proto-bo-admin.html` l. 136-170, 207-230, 271-326 ; E21b ; écrans nommés au prompt |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| F0 | fondateur | Quatre questions de la préparation (`ruk/F0.md`). |
| P | `docs(mvp): RUK arbitration, rules` | `ruk/modele-po.md` : questions bloquantes des six fiches, textes non dessinés. |
| A | `docs(mvp): RUK arbitration, architecture` | `ruk/modele-archi.md` : route E21.1, découpe des fiches, fichiers retirés. |
| B | `docs(mvp): RUK arbitration, UX` | `ruk/modele-ux.md` : états et écrans sans maquette, mesures relevées. |
| S | `docs(mvp): RUK arbitration, security` | `ruk/modele-secu.md` : clés gelées, double validation, lectures, I-4. |
| 00 | `docs(mvp): specifications amended for RUK (D111)` | `15`, `17b`, `05`, `09`, `10`, `R06a`, `R06b`, D111. |
| 01 | `feat(backoffice): the brand record of the mockup` | E06.1 : en-tête, À traiter, sections, colonne C61. |
| 02 | `feat(backoffice): the rare gestures of a record, folded` | Replis : corrections, rôle, Brevo, données, badges, brouillon. |
| 03 | `feat(backoffice): the creator record of the mockup` | E06.2 ; C62 ; vignettes au geste. |
| F1a | fondateur | **Arrêt** : les deux fiches sur `staging`, avant le reste. |
| 04 | `feat(backoffice): the campaign record of the mockup` | E17.1, sept états. |
| 05 | `feat(backoffice): the identified creator search of the mockup` | E13.1 ; U-T2, RUDS-6. |
| 06a | `feat(api): name the missing setting of a sync failure` | E21.1, RG160 point 4 : champ `setting` additif (FA a). |
| 06 | `feat(backoffice): the sync failures queue, out of the registered members` | E21.1 ; vue provisoire retirée. |
| 07 | `feat(backoffice): the actions awaiting a second administrator` | E21.2, E21.3, huit actions. |
| 08 | `feat(backoffice): member invitations and internal accounts` | E21.4, E21.5, invitations internes. |
| 09 | `feat(backoffice): Apollo, search and registry settings in the admin template` | E21.6, `E21b` §10. |
| 10 | `feat(backoffice): technical health in the admin template` | E21.7, six sections. |

Ordre de fin : 10, U (`expert-ux`), F1 (recette `staging`), R (revue groupée, I-4 pour 07 et 08), C (clôture).
