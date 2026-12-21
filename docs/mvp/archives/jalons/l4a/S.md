# L4A-S — avis de sécurité sur le modèle (veto, P2)
Grille `expert-cybersecurite`. Skill `security-rgpd-audit` (§ autorisation, RLS). Aucun code.
**Tranches :** `docs/mvp/jalons/l4a/modele.md` · `03:570-641` · `04:4039-4253` · `04:4427-4465`
**Écrire** la section « Avis de sécurité » à la fin de `modele.md` (2 Ko au plus), une ligne par point : « accordé »,
« accordé si … » (condition vérifiable par un test nommé) ou « refusé » :
1. `assert_message_writable()`, `on_message_inserted()` en `SECURITY DEFINER` (`04` §5.7.1 A2) : propriétaire, accès.
2. Propriétaire unique `influx_intro_owner` pour `matching`, `messaging` et l'affaire : droits colonne par colonne ;
   faut-il un second propriétaire pour les portes d'agent ?
3. `reveal_identity()` : absence de droit, marqueur de transaction, re-vérification ; que gagne un membre qui pose
   lui-même `influx.reveal_ctx` ?
4. Lecture membre (point 3 du modèle) : oracles par présence, état, horodatage, référence, identifiant (C(18), T14).
5. Rattachement (point 4) : ce que chaque partie peut déduire d'une réponse ou d'un délai.
6. Échange direct : isolement de l'autre rôle, messages système.
7. Refus journalisés : sans croissance sans borne (leçon L3DS-1), sans texte ni donnée personnelle (D60).
8. Fonctions ajoutées à `04` §12.1 point 7 et à `03` P7 : texte exact, reporté par 01 à 10.

**Ne pas toucher :** les autres sections de `modele.md` ; une correction demandée s'écrit dans l'avis.
**Arrêt si :** un point est « refusé », ou une condition change une décision de A : `ETAT: arret decision`.
