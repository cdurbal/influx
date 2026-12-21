# Jalon L4B — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Plancher |
|---|---|---|---|
| L4B-T1 | base (01) | P5 : N-ième demande active passe, N+1 refusée en résultat, `cap_reached` journalisé une fois ; deux connexions simultanées ; place rendue au refus, au retrait, à la révélation | 10 |
| L4B-T2 | base (01) | Compteurs lus par leur seul titulaire ; une marque, un agent, un autre créateur : même refus que l'inconnu | 6 |
| L4B-T3 | base (01) | Purge : brouillon d'une campagne fermée, en pause non, inactif 30 j (clé en table), jamais une soumission | 6 |
| L4B-T4 | base (02) | Projection : alias pour la marque, titre et marque pour le créateur, campagne close comprise (`11` RG81) ; rien d'autre de l'autre partie (charge brute comparée) | 8 |
| L4B-T5 | base (02) | RG65 : campagne à son plafond absente du fil, lisible par ses candidats ; RG8 : « en pause » lisible du seul candidat | 6 |
| TM3.3 | API (03) | Demande et candidature par les routes : une entrée `pending_review`, 0 conversation, participant, affaire | 2 |
| T14.1 à T14.5 | API (03, 04) | Chaque route nouvelle : lecture et écriture d'autrui refusées comme l'inconnu, même code et corps ; T14.5 sur une demande refusée | 12 |
| `11` CA19 à CA21, CA29 à CA36, CA48 | API (03, 04) | Champs exacts, objet créé, brouillon hors plafond, P1 à P4, seconde chance, retrait | 14 |
| `11` CA63, `17` §4.6 | web (07, 08) | Huit états, libellés imposés, 2 et 3 confondus, aucune attribution à la marque | 8 |
| L4B-E1 | e2e (09) | Une demande et une candidature déposées à l'écran ; l'autre partie ne voit rien | 2 parcours |

**Budget e2e :** 20 s pour le jalon (09 seul ajoute des parcours, les écrans 05 à 08 ont leurs cas de rendu en
Vitest). La marge des éclats est mesurée par A ; sous 70 s, un quatrième éclat (plan du lot § Risques).

## Critère de fin
- [ ] Une demande de contact et une candidature déposées sur `staging`, en file (`pending_review`), lues par leur
      auteur, absentes de la projection de l'autre partie — preuve : sortie du script de 09 collée dans `run.md`.
- [ ] P5 en table, appliqué et journalisé — preuve : L4B-T1 vert, clé lue sur `staging`.
- [ ] Brouillons purgés à la fermeture et à 30 jours — preuve : L4B-T3, tâche visible dans le worker.
- [ ] Écrans conformes à la maquette validée en F — preuve : captures 375 et 1 280 des cinq écrans, FR et EN.
- [ ] Aucun montant ni taux — preuve : T16 vert, `grep` des clés de libellés ajoutées.
- [ ] `pnpm check` puis `pnpm test:e2e` verts ; CI verte, éclats sous 7:30.

## Écarts, décisions ouvertes, risques
- **P5 (`13` Q9)** : **10 demandes actives par marque** (en file ou validées non révélées), symétrique de P1, en
  table, journalisé, message nommant le plafond sans offre payante. Confirmé par le fondateur le 2026-12-22.
- **P14** : U dessine les cinq écrans, acceptation de L4D comprise (fondateur, 2026-12-22) ; F les fait valider. Les
  écrans 05 à 08 attendent F. Consigne du fondateur : « inspire-toi de la maquette `proto-messagerie-3-ecrans.html`
  pour les conversations ».
- **EC-L4B-1** : `11` CA56 (accusé par e-mail) : le rendu des e-mails de mise en relation vient avec L4D
  (`template_not_supported`) ; L4B rend l'accusé à l'écran seulement, l'e-mail est remis à L4D (fondateur, 2026-12-22).
- **EC-L4B-2** : M5 « depuis la sélection » (plusieurs créateurs, `17` §4.5) n'est pas dans le plan de L4B ; A dit si
  la porte le permet sans changement, sinon remis à L4K.
- **Risques** : D45 (projection, état de paire RG53, erreurs) ; consentement CGU (05, 06) ; `0407` (1 319 lignes) ne
  se recrée pas en entier : 01 remplace la seule fonction touchée.

## Revue
