# RUH, recette du fondateur, retours 4 (2026-12-12)

Verbatim du fondateur : « dans la page de recherche "créateur" on doit pouvoir sélectionner autant de pays d'audience que nécessaire. Et autre remarque plus globale. On doit pouvoir indiquer toutes les langues de publication (pas seulement anglais et français) ».

## Constat A : pays d'audience multiples (recherche créateur)

Le filtre « pays d'audience » de `/createurs` accepte aujourd'hui un seul pays (ou un nombre limité). Attendu : autant de pays que nécessaire, comme la thématique (D103 : OU entre les valeurs, adresse `F1=a,b`, cases à cocher dans le dialogue, pastille « Pays · 2 », « Effacer » par facette). Le seuil k (D38 : 30 et 5 en table) ne s'affaiblit jamais ; l'adresse ancienne à une valeur reste lue ; la vue identifiée du commercial et le préremplissage suivent comme pour la thématique (R3d).

## Constat B : toutes les langues de publication (global)

« Plus globale » : le fondateur veut pouvoir indiquer toutes les langues de publication, pas seulement l'anglais et le français. À arbitrer (R4a) : où cela s'applique (assistant de profil créateur, aperçu, carte, filtre de recherche créateur, profil anonyme, sélections, vue du commercial, fiche de campagne si elle porte une langue de publication), quel catalogue (liste fermée de codes ISO 639, noms affichés selon la langue de l'interface), stockage et migration, anonymat (une langue rare peut identifier : seuil k, tranche), et lien avec la langue de l'interface FR/EN qui reste, elle, limitée à deux langues (D26 et `CLAUDE.md` §1).

## Arbitrage R4a

Réservé à la ligne R4a : elle écrit ici la décision (D105 si structurante, sinon EC), le périmètre exact, les exceptions de jumeaux figés s'il y en a, et les prompts exacts de R4b (pays) et R4c (langues), avec leurs tests.

## Contrôles communs

`pnpm check:fast` ; spec(s) touchées ; migration : toute la suite base ; planchers relevés, jamais baissés ; axe 0 à 375 et 1 440 px ; aucun montant ni identité ; FR/EN ; tests existants inchangés sauf assertion remplacée et listée au corps du commit.
