# Jalon L4B — Une marque demande un contact, un créateur candidate ; chacun suit sa demande
> `jalons/lot4-plan.md@L4B` · 2026-12-22 · Statut : validé par le fondateur le 2026-12-22 (« ok pour tout ») · Annexe : `l4b/annexe.md`

## Objectif et périmètre
Les deux déclencheurs membres de la file (`13` RG14) deviennent des gestes à l'écran : la marque demande une mise en
relation depuis un profil anonyme (`17` §4.5, M5), le créateur candidate depuis la fiche d'une campagne (`17` §5.6, C6
et C7, brouillon compris). Chacun suit ce qu'il a déposé : « Mes candidatures » (`17` §5.7, C8) et « Demandes » sous
« Mises en relation » (`17` §4.6, M6). Plus les remises de L4A : plafond par marque (P5), lecture des compteurs, purge
des brouillons, campagne « candidatures closes » retirée du fil (`11` RG65), lecture « en pause » par les candidats
(`09` RG8).
**Ne change pas :** le cycle en base de L4A (`0401` à `0412`, aucune fonction réécrite hors des remises) ; la file 8,
la décision et le tableau de bord (L4C) ; l'acceptation par l'autre partie, les e-mails et la révélation (L4D) ; la
sélection et la demande de sélection (Lot 3) ; aucun montant, tarif ni taux (D48, D78).

## Invariants
1. Aucun geste membre ne crée de conversation, d'affaire ni de participant : il crée une entrée de file (TM3.3).
2. L'autre partie ne voit rien avant `approved` : ni ligne, ni compteur, ni code d'erreur distinct (`03` C(18), T14.5).
3. Un identifiant d'autrui, inconnu ou invisible reçoit la même réponse, code et corps (T14.3, T14.4).
4. La marque ne lit que l'alias du créateur ; le créateur, le titre de la campagne et le nom commercial de la marque ;
   jamais une coordonnée (D45, D46).
5. Le front ne parle qu'à `apps/api` ; aucune règle (plafond, éligibilité, détection) dans un composant React.
6. Chaque plafond est lu en table, tenu par `UPDATE` conditionnel sous verrou, journalisé une fois (`11` RG61, RG64).
7. L'acceptation de l'initiateur porte la version de CGU affichée, case non pré-cochée (`13` RG67, RG70).
8. États 2 et 3 sous un même libellé ; aucun libellé n'attribue un refus ou une clôture à la marque (`11` RG72, RG77).
9. Un brouillon n'est ni une entrée de file ni un compteur ; il disparaît à la fermeture de la campagne (`11` RG52).
10. Aucun montant, tarif, net estimé ni pourcentage, à aucun écran ni dans aucune réponse (D48, D78, T16).
11. La détection de coordonnées signale sans bloquer ni modifier le texte, et ne stocke aucune copie (`11` RG51, C(26)).
12. Écrans : FR et EN, KEO Emerald par tokens, WCAG AA, conformes à la maquette validée en F (D109, D111).

## Lectures
- Toutes les lignes : `docs/mvp/jalons/lot4-plan.md@L4B` ; `archives/jalons/l4a/modele.md` §3, §4, §9.
- Base (01, 02) : `11:522-570` (plafonds), `11@RG52`, `11@RG65`, `09@RG8`, `13:1589-1589` (Q9) ;
  `supabase/migrations/0402_matching_submissions_and_caps.sql:40-70`, `0407:242-627`, `0412:79-263`.
- API (03, 04) : `13:226-256`, `10:620-655` (RG52 à RG54), `18:731-739` (T14) ; modèle `apps/api/src/domains/search/selection-requests/`.
- Écrans (05 à 08) : `17:1112-1224` (M5, M6), `17:1846-2020` (C6 à C8), `11:422-521` (contenu), `11:571-641` (états) ; maquette de U.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| A | — (arbitrage) | Formes de base et d'API de L4B dans `l4b/modele.md`, P5 compris, marge e2e mesurée |
| U | `docs(audit-ux): introduction request, application and follow-up prototype (screen 23)` | Maquette M5, C6 et C7, C8, M6, et l'acceptation (L4D) |
| F | — (fondateur) | Validation de la maquette U : arrêt |
| 01 | `feat(db): 0418 the brand's cap, the member's counters and the purge of drafts` | P5 en table et dans la porte ; compteurs lus par leur titulaire ; purge à la fermeture et à 30 jours |
| 02 | `feat(db): 0419 own introductions read with alias and title, paused and closed campaigns` | Projection membre enrichie (alias, titre, marque) ; RG65 dans le fil ; RG8 pour les candidats |
| 03 | `feat(api): members open, withdraw and read their introductions` | Routes demande, candidature, retrait, suivi ; T14 ; TM3.3 par l'API |
| 04 | `feat(api): the application draft, the counters and the state of a pair` | Brouillon, compteurs, état RG53 d'une paire, signaux de coordonnées |
| 05 | `feat(web): the brand asks for an introduction from an anonymous profile` | Panneau M5, variantes RG53, confirmation |
| 06 | `feat(web): the creator applies from the campaign page, draft and summary` | Formulaire C7, cinq conditions, brouillon, récapitulatif |
| 07 | `feat(web): my applications, eight states and the withdrawal` | Page C8, compteur, retrait, entrée de la colonne |
| 08 | `feat(web): the brand follows its requests under introductions` | Page « Demandes » M6, page-menu, retrait |
| 09 | `test(e2e): a request and an application filed, nothing at the other party` | Parcours e2e, dépôt sur `staging` par script |
