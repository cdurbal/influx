# L4F — ligne F (fondateur) : écarts ouverts par le modèle

Posée par la ligne A, avant 01. **Ignorée** si `modele.md` n'ouvre aucune question produit (A le note au `run.md`).

**Question.** A recopie ici, mot pour mot, chaque question qu'il n'a pas pu trancher (attendu au plus : préférence
« immédiat » ou « récapitulatif quotidien », `12` CA52 contre `17` §6.5 ; règle d'ouverture sur l'espace qui a du
nouveau ; forme des émojis), avec les options, sa recommandation et l'effet de chaque réponse sur les prompts 01 à 08.

**Effet.** La réponse est recopiée dans la note de la ligne, mot pour mot ; `modele.md` et les prompts touchés sont
repris avant 01.

## Questions de la ligne A (2026-12-25)

**Q1. Préférence de notification des messages.** `12` CA52 demande un choix « immédiat » ou « récapitulatif
quotidien » ; `17` §6.5 n'ouvre aucune préférence par type d'e-mail. L'heure et le fuseau d'un récapitulatif ne sont
écrits nulle part.
- (a) Maintenant : choix par compte, « immédiat » par défaut ; récapitulatif une fois par jour, à une heure que vous
  fixez, dans la langue du compte. Effet : 02 (table de préférence, tâche quotidienne, saut des immédiats), 03 (route
  du réglage), 04 (e-mail `message.digest`, FR et EN), 08 (choix à l'écran).
- (b) **Recommandé** : report au Lot 5, avec le récapitulatif quotidien des agents (RG95), qui fixera heure et
  fuseau ; au Lot 4, immédiat seul, déjà borné par RG93 (deux e-mails par canal et par cycle). Effet : aucun sur 01
  à 07 ; 08 sans choix de notification ; CA52 noté « Lot 5 » dans `12`.
- (c) Abandon : immédiat seul, CA52 retiré. Effet : celui de (b), et `12` amendée.

**Q2. Ouverture du fil quand les deux espaces ont du nouveau.** Un seul espace a des non-lus : il s'ouvre ; aucun :
« À trois ». Les deux en ont :
- (a) **Recommandé** : l'espace privé. Un message écrit par erreur dans le privé reste entre la partie et INFLUXX ;
  écrit par erreur dans « À trois », il est lu par l'autre partie et ne peut être ni modifié ni supprimé. Effet : 06
  (règle de `thread-view.ts` et son test).
- (b) « À trois », la conversation principale. Effet : 06, même endroit.

**Q3. Émojis.**
- (a) **Recommandé** : aucun sélecteur ; les émojis se saisissent au clavier du système et s'affichent comme du
  texte. Aucune dépendance. Effet : 07 seulement (un test : le corps garde les émojis, comptés en points de code).
- (b) Une palette fixe d'une douzaine d'émojis dans la zone de saisie (liste en dur, libellés FR et EN, accessible
  au clavier). Effet : 07 (bouton, palette, tests) ; une valeur visuelle neuve à faire valider (tokens).
- (c) Un sélecteur complet par une bibliothèque. Déconseillé : nouvelle dépendance, poids, suite complète. Effet :
  07, et une décision de dépendance.

**Q4. Lien des e-mails de message.** D130 limite les liens aux e-mails `intro.*` ; RG135 veut que le lien de
l'e-mail d'un aparté ouvre directement l'aparté.
- (a) **Recommandé** : un seul lien, de forme exacte
  `{origine}/{fr|en}/{mises-en-relation|introductions}/conversations/{id}`, suivi de `/prive` ou `/private` pour
  l'aparté, filtré par le contrôle de sortie comme celui de D130 (ni requête, ni fragment, jamais dans l'objet) ;
  D130 étendue à `message.*`. Effet : 04 (rendu, contrôle de sortie, tests) ; 05 et 06 servent ces chemins.
- (b) Aucun lien : l'e-mail nomme « Mes relations » en texte. Effet : 04 sans lien ; RG135 amendée dans `12`.
