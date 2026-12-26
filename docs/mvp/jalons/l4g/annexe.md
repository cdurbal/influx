# Jalon L4G — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Ligne |
|---|---|---|---|
| L4G-T1 | base | T5.1 (= X1 : aucun `SELECT` d'agent ni d'admin), T5.2 (une ligne par appel), T5.3 (participation enregistrée, jamais condition), T5.4 (aucun contenu), T5.6 (membre, `aal1`, suspendu refusés) ; TA5 et T19 a) sur `conversation_access_log.channel` ; motif préalable, `suivi_de_l_affaire` refusé au non-participant (CA29 à CA32, CA67, CA68) | 01 |
| L4G-T2 | base | Liste : participant actif seulement, recherche sans texte de message, dernier message sans extrait, non-lus par espace, « À répondre » ; curseur d'agent jamais accusé (CA28) ; envoi idempotent dans les trois espaces (RG153 à RG155, RG52, RG116) | 02 |
| L4G-T3 | base | Gestes : pause, reprise, clôture, réouverture, archivage, motif, message système, transition journalisée, refus d'une partie ; écriture selon l'état (CA69, CA71) ; ajout d'un agent nommé ; P9 selon A | 03 |
| L4G-T4 | base | T5.7 (lecture du journal journalisée) ; classement X4 journalisé, apartés non participants isolés (RG134) ; alerte à 41 conversations sur 24 h, seuil en table (CA33) ; rapprochement X3 rendu ; archivage à 90 jours | 04 |
| L4G-R1 | route | Liste, fil, lecture par canal, curseur, envoi : `aal2`, 404 unique, 400 sans canal ou sans motif, `read_session_id`, `no-store`, aucune coordonnée ni montant (T1, T14, T16) | 05 |
| L4G-X2 | statique | T5.5 (= X2) : `messaging.messages` n'apparaît que dans le `repository.ts` déclaré et la liste fermée des fonctions SQL | 05 |
| L4G-R2 | route | Gestes, ajout, journal, X4 : motifs fermés, 409 par état, admin et agent ; tâches X3, RG61 et archivage dans `periodic.ts` | 06 |
| L4G-R3 | route | T19 d) côté agent : réponses brutes de liste, fil et compteurs d'une partie identiques avant et après lecture d'agent et message d'agent dans l'aparté de l'autre partie | 10 |
| L4G-S1 | e2e | Liste (non-lus par espace, sans extrait), fil à trois espaces, bandeau « Lecture enregistrée », aucun écran de motif pour le participant | 07 |
| L4G-S2 | e2e | Saisie par espace et phrase d'audience, émojis ; pause, clôture, réouverture ; ajout d'un agent ; porte du motif avant tout message | 08 |
| L4G-S3 | e2e | Journal des lectures (admin) et classement X4, l'annonce « Cette consultation est enregistrée » | 09 |
| L4G-E1 | e2e | Bout en bout : le participant répond dans le commun et un aparté, la partie le lit ; un non-participant motive sa lecture ; la ligne paraît au journal | 11 |

Planchers : T1, T14, T16, T18 et T19 restent verts ; `t1-anonymisation` reçoit l'inventaire des routes neuves ;
`expected-rights.ts` suit chaque droit retiré ou ajouté. Budget e2e : **20 s** (07 : 4 s, 08 : 5 s, 09 : 3 s, 11 :
8 s), mesuré en suite et noté au `run.md` ; éclats sous 7 min 30.

## Critère de fin
- [ ] T5.1 vert en CI (L4G-T1) ; X2 vert (L4G-X2).
- [ ] Conversation à trois tenue de bout en bout en local (L4G-E1) ; sur `staging` : CI verte et migrations
      appliquées (run cité) ; la tenue sur `staging` par le fondateur va au reliquat (aucun accès agent, `CLAUDE.local.md`).
- [ ] Lecture hors participant motivée et visible au journal (L4G-T1, L4G-S2, L4G-S3).
- [ ] CA28 à CA34, CA60, CA67, CA68, CA75 (écran de l'agent) tracés vers un identifiant (renvois de L4F compris).
- [ ] I-11 : X3 nocturne et X4 en place (L4G-T4, L4G-R2) ; P8 et P9 écrits (A).
- [ ] Constats UX « bloquant » et « jalon » corrigés ; revue soldée ou au reliquat ; attestation I-4 de 01 à 04.

## Écarts, décisions ouvertes, risques
- **P8** : avis d'`expert-cybersecurite` à rendre par A (accepté par le fondateur, D113) ; texte des CGU : juriste.
- **P9** : hypothèse « agent, avec motif » ; A tranche avec les grilles `product-owner` et `expert-paiement-facturation`.
- **T5.1 sur `conversations`** : 0404 donne aux agents un `SELECT` par colonne en `aal2` ; `has_table_privilege` ne
  voit pas un droit par colonne. A dit si ce droit est retiré (liste par porte) et quelle assertion vaut X1.
- **X3** : `pg_stat_statements` exige un droit de lecture des statistiques au rôle du worker ; A dit si c'est tenable
  sur Supabase hébergé, sinon la forme dégradée et son alerte.
- **En-tête** : `17b` §3.4.b montre un montant d'affaire ; D78 et le Lot 5 (pipeline) : A dit ce qui s'affiche.
- **RG21** (alerte après 14 jours de silence) et note interne : avec le pipeline (Lot 5), sauf avis contraire de A.
- **Risque** : retirer un droit lu par un écran existant casse le backoffice ; 01 le vérifie avant le `REVOKE`.

## Revue
