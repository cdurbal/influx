# RUK-P — règles

`M` = maquette ; `F0` = `ruk/F0.md`. Ligne : réponse · source · `00` (amendement, sinon —). Droits, API et
journal inchangés.

## Fiches de compte
- **E06-Q06** Brouillon : titre (1 à 140) et type ; pas de Langue (absente de la requête) · réponse 2 (2026-11-13), `09` RG94 · `R06a`.
- **E06-Q07** Repli « Corriger statut, pays ou langue » : ajoute Statut et Commentaire facultatif ; Statut, Pays, Langue préremplis ; seul le changé part ; rien de changé : phrase de M · M, RU-26 · `15` RG44.
- **E06-Q08** « Données personnelles » : les deux phrases de M à vide ; sinon liste, échéance, exécution, export, levée Brevo actuels (C06, C18), mêmes droits · RU-26 · `17b` §3.5.
- **E06-Q10** Suspendu : badge warning, bandeau daté (C17), gestes actuels. Supprimé : badge neutre, bandeau, lecture seule, sauf une demande « mes données » non close. Aucun motif (non servi), aucune levée (non codée) · `15` RG80, `17b` §3.6 · `17b` §3.5.
- **E06-Q11** Sous Source : site d'origine, « A connu INFLUXX par » ; sous Responsable : « depuis le » et repli « Historique des responsables » ; donnée absente : pas de ligne · `15` RG49 · `17b` §3.5.
- **E06-Q12** Formes non genrées : « Créateur », « Inscription le », « Particulier » ou « Professionnel », « Le créateur a … » · donnée non servie · —.
- **E06-Q14** Aucun identifiant interne ni lot à l'écran (D46, D84, D86) ; phrases gardées · fiche, invariant 1 · —.
- **E06-Q15** « Rejouer maintenant » ouvre `ReplayPanel` compact sous la ligne (aperçu, motif, confirmation) · `05` RG101, invariant 6 · —.
- **E06-Q16** Ordre : en-tête ; À traiter, Profil, (créateur : Réseaux et audience, Portfolio), (marque : Campagnes), Badges, Activité ; colonne : Compte, Synchronisation, (marque : Interlocuteur), Gestes rares ; une colonne sous 1 280 px. Blocs des Lots 4 et 5 non rendus · M · `15` RG41, RG42 ; `17b` §3.5, §3.6.
- **E06-Q18** Une fonction dans `view-model.ts`, formes de M : phrase « 22/11 à 00 h 53 », colonne et historique « 23/11 · 16 h 20 », date seule « 18/11/2026 » ; année ajoutée à une heure d'une autre année · M, D109 · —.

## Campagne
- **E17-Q01** Publiée et en pause : figées, pas de repli, phrase `actions.frozen` sous les gestes. Repli « Corriger un champ » en brouillon, refusée, validation ; en validation, sous prise en charge seulement (sinon phrase `correct.pending` et lien vers l'entrée), note de M gardée. **Couple N1 à N3 `corriger` : un brouillon, repli ouvert** ; écarts (badge, phrase, gestes) et repli ajouté au couple `validation` en `R06b` §7 · réponse 1 (2026-11-13), RU-39 · `17b` §3.8, `R06b`.
- **E17-Q05** (matching) « Créateurs compatibles » : validation, publiée, en pause ; ni close, ni brouillon, ni refusée. Filtre côté backoffice, API inchangée · M, `10` RG73 · `10` RG73.
- **E17-Q06** Brief entier, sans coupure ni « Tout lire » · RU-39, `17b` §3.8 · `R06b` §7.
- **E17-Q08** Aucune devise sous la tranche · D78 · —.
- **E17-Q09** `CampaignActReason` en liste (C18) dans les replis pause, reprise, clôture, correction : 4 motifs, commentaire exigé pour « Autre », ligne « La marque en est informée… » ; « Contenu à revoir » n'existe pas ; clôture : case et bouton de M · RU-39, `09` RG94 · `17b` §3.8.
- **E17-Q10** Les 21 champs et leurs éditeurs par type ; la liste de 5 de M est un exemple · RU-39 · —.
- **E17-Q11** « version n lue des créateurs » masquée sans version · donnée non servie · —.
- **E17-Q12** Délais, exclusivité, tranche : mots de `campaignReview` ; valeurs de M fictives · contrats · —.

## Recherche identifiée
- **E13-Q04** (matching) Toutes les facettes servies, ordre de M : Thématique (une), Réseaux, Pays d'audience (**un**), « Part du pays » (pays choisi), Langues, Tranche d'audience (5, avec bornes), Formats, Badges ; internes : État du profil, Responsable, Statut déclaré, « Pays de résidence » (au lieu du texte libre, régions non offertes comme aujourd'hui), Secteurs refusés (cases). F1 et F6 à un code pour l'agent jusqu'au Lot 5 · RU-26, `10` RG71, D103 · `17b` §3.3.
- **E13-Q05** Carte de M, plus : alias en tête de ligne 2 ; « à renouveler » sur le badge ; repli « Tout voir » (C26) : autres réseaux, vigilance, secteurs refusés, résidence, ville, statut, date et source. « Ce que voit la marque » et « Valeurs exactes » restent visibles · `10` RG71, RG77 ; RU-26 · `17b` §3.3.
- **E13-Q06** « Voir les résultats », sans compte anticipé · `10` RG78 (recherche journalisée) · `R06b`.
- **E13-Q07** « Page précédente » et « Page suivante » ; « Page n sur m · 20 par page », m = min(⌈total ÷ 20⌉, 50) · total servi, RU-26 · —.
- **E13-Q08** « Vider » : filtres vidés, campagne gardée dans « Liée à » et dans la requête ; le lien « Vider » et la notice « Aucune campagne » sont masqués · annonce de M · `R06b`.
- **E13-Q12** « Ni export ni sélection pour l'instant : la proposition à une campagne arrive avec la mise en relation. » ; « Plus tard : dernier contact INFLUXX, charge en cours, … » · invariant 1 · —.
- **E13-Q13** (matching) Raisons : les codes servis seuls (4 au plus), mots de la marque ; rien d'inventé (dernière publication, thématique secondaire) · `10` RG41 · —.
- **E13-Q14** Un mot par code (table ci-dessous), celui de l'espace membre · D36, F0 2 · `10` RG71.
- **E13-Q15** Grille de cartes, barre et dialogue de filtres ; plus de tableau ni de colonne de facettes ; ni sélection ni proposition avant le Lot 4 · M · `17b` §3.3.

## Administration
- **E21-Q03** Pas de case « tout » (absente de M et de l'écran actuel) ; pagination C32 sans total ; sélection gardée d'une page à l'autre, vidée au changement de vue ou de filtre et après rejeu ; 200 au plus · M, `05` RG101 · `05` RG101.
- **E21-Q04** `ReplayPanel` sous la barre de lot · RU-41, `05` RG101 · —.
- **E21-Q06** Propriétés de l'action : ajouter portée, commentaire de la demande, « Ouvrir la fiche », valeur actuelle et demandée, badges emportés, quand ils sont servis · PD1, RU-26 · `17b` §3.13.c.
- **E21-Q08** Mode dégradé : « Justification écrite » (C18) entre décompte et boutons · RU-41, PD2 à PD5 · `17b` §3.13.c.
- **E21-Q09** Groupes du rail : les noms de M · D109 · `17b` §1.3.
- **E21-Q10** L'exemple « Retirer un badge » reste : action en service (`0231`) · D84 · —.
- **E21-Q11** « Refuser la demande » pour le pair, « Abandonner la demande » si `requestedBy` est soi · M · —.
- **E21-Q13** Agent : ni « Actions à valider » au rail ni l'écran (refus tracé à l'adresse) · invariant 11 · `17b` §1.3.
- **E21-Q16** « Révoquer » : motif fermé dans un petit repli ; « Réinviter » préremplit le formulaire, sans envoi · contrat de révocation, M · `R06a`.
- **E21-Q20** Apollo : croix « Retirer {pays} » sur l'étiquette, motif dans chaque repli, 3e repli « Changer la base légale » (défaut, exceptions par pays) · `05` RG83, RG84 ; RU-26 · `05` RG83.
- **E21-Q22** Toutes les sections de santé actuelles (alertes détaillées, tâches, erreurs filtrées et détaillées, trafic, processus et base), forme `sec2` et C58 · `17b` §3.15, RU-26 · —.
- **E21-Q24** Rail Administration : « Réglages de la recherche » et « Sources de registre » gardées ; double validation dans Files · RU-26, F0 1 · `17b` §1.3.

## Vocabulaire (F0 2, E13-Q14), sur les écrans de RUK
| Code | Mot |
|---|---|
| Campagne `draft`, `pending_review`, `published` | Brouillon, En validation, Publiée |
| Campagne `paused`, `closed`, `rejected` | En pause, Close, Refusée |
| Profil créateur `draft`, `pending_review`, `published`, `rejected`, `suspended` | Brouillon, En attente, Publié, Refusé, Suspendu |
| Statut déclaré `individual`, `business` | Particulier, Professionnel |
| Tranche `nano`, `micro`, `mid`, `macro`, `mega` | Nano, Micro, Intermédiaire, Macro, Méga |
| Motif `brand_request` | Demande de la marque (sauf clé gelée par S) |

## Textes que M ne donne pas
Les libellés actuels de `fr.ts` sont gardés ; ne sont listés que les textes neufs ou remplacés.
- « Compte suspendu depuis le {date}. »
- « Compte supprimé le {date} : les affaires, mises en relation et le registre sont conservés sous forme pseudonymisée. »
- « Site d'origine : {domaine} » ; « Historique des responsables » ; « {prénom} : du {date} au {date} »
- « Commentaire interne (facultatif) »
- « Brouillon : la marque le complète et le soumet. »
- « Refusée : la marque doit la corriger puis la soumettre de nouveau. »
- « Rien à traiter : la campagne est publiée, candidatures jusqu'au {date}. » (remplace « ouverte aux créateurs », F0 2)
- « Rien à traiter : la campagne est publiée, candidatures closes depuis le {date}. »
- Pause autre que la phrase de M : « En pause depuis le {date}, par {la marque | INFLUXX} : aucune candidature n'est acceptée ; les échanges déjà ouverts ne sont pas touchés. »
- « Voir les résultats » ; « Page précédente » ; « Tout voir »
- « Ni export ni sélection pour l'instant : … » et « Plus tard : … » (E13-Q12)
- « Retirer {pays} » ; « Changer la base légale »
