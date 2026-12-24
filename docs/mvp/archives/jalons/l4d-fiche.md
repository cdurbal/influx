# Jalon L4D — Les deux parties acceptent, l'identité est révélée, la preuve part par e-mail
> `jalons/lot4-plan.md@L4D` · 2026-12-23 · Statut : validé par le fondateur le 2026-12-23 (« je valide les taches 13 et 15 »), à ouvrir par `/jalon-run` · Annexe : `l4d/annexe.md`

## Objectif et périmètre
Une mise en relation validée (état 3, `13` RG100) devient une invitation que chaque partie lit sur **un seul écran
d'acceptation** (`13` RG66 à RG71, `17` §7.2, maquette écran 23 validée, D128) : accepter, refuser (liste B, RG87) ou
laisser courir. La seconde acceptation révèle (RG74, déjà en base : `0408`), puis chaque partie lit la couche
révélable de l'autre (RG76, RG77) et reçoit l'e-mail de preuve (RG78, RG79). Relances J+3 et J+6 à la seule partie
silencieuse, clôture `expired` à J+7, alertes A4 et A8 (RG91 à RG96, RG106). Le worker rend enfin les e-mails
`intro.*` (aujourd'hui `template_not_supported`, `brevo/index.ts:1509`). Dette en tête : quatrième éclat e2e (L4CT-5).
**Ne change pas :** `reveal_identity()`, `record_introduction_acceptance()`, `record_introduction_decline()` (`0408`),
sauf correction prouvée par un test rouge ; la file 8 et ses décisions (L4C) ; la proposition INFLUXX (L4E) ; le fil
de conversation (L4F : le lien de l'e-mail mène au détail de la mise en relation) ; aucun montant, tarif ni taux.

## Invariants
1. Rien n'est révélé tant qu'une seule partie a accepté ; son écran dit « Vous avez accepté le {date}. Nous attendons
   la réponse de l'autre partie. », sans rien sur l'autre partie (RG73, RG93, T18 d).
2. La révélation reste la seule seconde acceptation, en une transaction, tout ou rien (RG74, T18 f, g ; TM2).
3. Révélée, la marque lit la couche révélable du créateur, le créateur le seul prénom de l'interlocuteur ; c'est une
   politique en base, testée avant et après (RG76, RG77, T1.3, T1.6).
4. Aucune coordonnée directe de l'autre partie (e-mail, téléphone, page de contact), ni à l'écran, ni dans une réponse
   d'API, ni dans un e-mail, pas même vide ou nulle (D46, RG71, RG78).
5. Aucun montant, tarif, net estimé ni taux, à aucun écran, réponse ni e-mail (D48, D78, T16).
6. La case d'acceptation est non pré-cochée, son libellé imposé (RG70), et le serveur refuse une acceptation sans
   confirmation explicite ni version de CGU en vigueur.
7. Un tiers, un agent ou un administrateur qui lit, accepte ou refuse reçoit le même 404 qu'une mise en relation
   inexistante (T18 e, `03` C(18)).
8. Un refus de partie : motif de la liste B, jamais transmis ; l'autre partie lit « INFLUXX n'a pas pu ouvrir cette
   mise en relation. » et rien d'autre (RG82, RG88).
9. Relances à J+3 et J+6 à la seule partie silencieuse ; clôture à J+7 avec sous-motif interne et message neutre aux
   deux ; délais en table (RG91 à RG95).
10. L'e-mail de confirmation porte exactement le contenu de RG78, rien de ses interdits ; `messageId` conservé ; un
    échec définitif lève AL10 (A8), jamais rien au membre (RG79, RG80, `16` RG93).
11. Chaque acceptation, refus, relance et clôture est journalisé (RG72, RG90, RG96, `CLAUDE.md` §5 règle 5).
12. FR et EN, KEO Emerald par tokens, WCAG AA, 375 px, clavier seul ; bouton inactif expliqué par
    `aria-describedby` ; refus aussi visible qu'accepter (`17` §7.2 Accessibilité).

## Lectures
- Toutes les lignes : `docs/mvp/jalons/lot4-plan.md@L4D` ; `archives/jalons/l4a/modele.md` §3, §10 ;
  `l4d/modele.md` (écrit par A).
- Base (01 à 03) : `0408:208-923` (révélation, acceptation, refus), `0406:60-450` (e-mails), `0420:1033-` et
  `0419:165-232` (lectures propres), `0401:120-140` (états, sous-motifs), `0418:980-1060` (tâche périodique).
- Worker (04, 05) : `connectors/brevo/index.ts:180-215`, `:900-960`, `:1325-1520` ; `locales/{fr,en}/email.json` ;
  `leads/repository.ts:480-500` ; `maintenance/periodic.ts:600-686`.
- API (06) : `domains/introductions/routes.ts`, `member-reads.ts`, `repository.ts`.
- Écrans (07, 08) : `17:2334-2468`, `17:1169-1224`, `17:2021-2043` ; maquette
  `docs/audit-ux-ui/prototypes/ecran-23-mise-en-relation.html` (écran « Acceptation », clés i18n de la section 3) ;
  `components/introductions/*` ; `lib/member-paths.ts`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| A | — (arbitrage) | `l4d/modele.md` : invitation servie, case contrôlée au serveur, profil révélé, délais, A4 et A8, e-mails, routes, numéros |
| 00 | `ci(e2e): fourth browser shard` | Dette L4CT-5 : `ci.yml` à `/4`, éclats mesurés sous 7 min 30 |
| 01 | `feat(db): invitation read of an approved introduction` | Lecture de l'invitation (RG69 n° 1 à 5, 8, 10) sans coordonnée ni montant, acceptation avec version de CGU ; **I-4** |
| 02 | `feat(db): revealed profile reads for both parties` | Couche révélable du créateur pour la marque, prénom pour le créateur, par politique en base ; **I-4** |
| 03 | `feat(db): acceptance reminders and seven-day expiry` | Délais en table, relances J+3 et J+6, clôture J+7 et sous-motif, A4, A8, droits du worker ; **I-4** |
| 04 | `feat(worker): render the introduction e-mails` | Les codes `intro.*` rendus FR/EN depuis `email.json`, RG78 exact, `messageId` conservé, AL10 |
| 05 | `feat(worker): periodic acceptance reminders and expiry` | Tâche périodique qui appelle les portes de 03, idempotente, bornée |
| 06 | `feat(api): accept, decline and revealed reads for members` | Routes invitation, accepter (confirmation), refuser (liste B), lectures révélées ; 404 unique |
| 07 | `feat(web): acceptance and reveal screen` | Un écran, trois bandeaux, onze points dans l'ordre, états attente, révélation, refus, clôturée |
| 08 | `feat(web): introduction detail and invitations entry points` | « Invitations », Mes demandes, Mes candidatures mènent au détail ; motif neutre de `introductions_of()` |
| U | — (constats `expert-ux`) | Écrans 07 et 08 contre l'écran 23 et `17` §7.2 : ordre, AA, clavier, libellés |
| 09 | `test(e2e): both parties accept and identities are revealed` | Parcours e2e (budget), script local `--accept` et horloge simulée J+3, J+6, J+7 |
