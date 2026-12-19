# Pièces, procédure de l'agent, propriété du compte

> Extrait de la skill `profile-verification`, lu à la demande.

## Étape 3 — Fixer les pièces acceptées et leur fraîcheur

**Règle non négociable n° 10 : seule une capture du tableau de bord natif du réseau, datée de
moins de 30 jours, montrant simultanément le compte, la période et les valeurs, vaut preuve
d'audience.**

| Réseau | Compte vérifié | Audience vérifiée |
|---|---|---|
| **Instagram** | Code INFLUXX collé dans la bio, constaté par l'agent | Capture des statistiques du compte professionnel : abonnés, couverture, période affichée, pays principaux |
| **TikTok** | Code INFLUXX collé dans la bio | Capture de l'espace analytique : abonnés, vues, période, territoires |
| **YouTube** | Code INFLUXX dans la description de la chaîne | Capture de l'espace créateur : abonnés, vues, période, pays |
| **Autres réseaux** | Même principe : code dans un champ modifiable et public du profil | Capture de l'outil natif équivalent, mêmes exigences |

**Métriques prioritaires (D61, fondateur, 2026-09-25).** En plus des abonnés lus sur la capture,
l'agent constate **sur le profil public du compte** les deux autres métriques prioritaires : le
**nombre de publications permanentes des 30 derniers jours** (ni stories, ni directs) et le **nombre
moyen de commentaires sur les 12 dernières publications, hors jeux-concours**. Ce sont des décomptes
publics, pas une preuve d'audience au sens de la règle n° 10, qui reste entière. Les deux valeurs
sont **obligatoires** pour accorder « Audience vérifiée ». Détail : `docs/mvp/08` RG38bis.

**Pièces refusées d'office**, à inscrire dans la liste des motifs de refus :

- Capture issue d'un **outil tiers** (mesure d'audience, agence, tableur).
- **Chiffres retapés** ou copiés dans un message : ce n'est pas une pièce.
- Capture **sans identifiant de compte visible**.
- Capture **rognée** masquant la période, ou dont la période n'est pas lisible.
- Capture **de plus de 30 jours**.
- Document **retouché** ou dont la cohérence interne est douteuse.

---

## Étape 4 — La procédure de l'agent, pas à pas

11. **Règle non négociable : l'agent saisit lui-même les valeurs constatées.** On ne fait **jamais**
    confiance à la saisie du créateur pour une donnée estampillée « vérifiée ». Si le système
    reprend le chiffre déclaré et le marque « vérifié », le badge ne vérifie rien : il recopie.

Déroulé :

1. **Prendre l'entrée en charge** dans la file « profils à vérifier » (verrou anti-double-traitement,
   cf. `backoffice-ops`).
2. **Contrôler la propriété du compte** (étape 5) avant tout examen de chiffres.
3. **Ouvrir les pièces** dans le compartiment privé. Vérifier : identifiant du compte visible,
   période lisible, date de moins de 30 jours, cohérence entre les pièces.
4. **Saisir les valeurs constatées** dans les champs dédiés — jamais un copier-coller de la
   déclaration du créateur, jamais une validation « telle que déclarée ». Les **trois métriques
   prioritaires** (D61) sont toujours saisies : abonnés (sur la pièce), publications des 30 derniers
   jours et commentaires moyens (sur le profil public). **Seuls des nombres** sont enregistrés :
   jamais un texte de commentaire ni un nom de commentateur.
5. **Comparer au déclaré.** La valeur déclarée reste visible **à part**, étiquetée « déclaré ».
   **L'écart déclaré / constaté est conservé** : c'est un signal de sérieux précieux pour le
   commercial, et il ne coûte rien à garder.
6. **Décider** : accorder le niveau, ou refuser avec un motif typé (étape 6). Jamais de troisième
   voie silencieuse.
7. **La décision est horodatée et porte l'identité de l'agent**, en interne.

12. Toute décision alimente le journal d'audit, qu'elle soit favorable ou non.

---

## Étape 5 — Prouver la propriété du compte

13. INFLUXX **génère un code** à usage unique, rattaché au créateur et au réseau, avec une durée de
    validité courte (à fixer, quelques jours).
14. Le créateur **colle temporairement ce code** dans un champ public et modifiable de son profil
    (bio, description de chaîne).
15. **L'agent constate lui-même le code en ligne**, puis enregistre le constat : horodatage +
    identité de l'agent. Une capture fournie par le créateur ne suffit pas : elle se fabrique.
16. Le créateur peut retirer le code après constat.

**Alternatives acceptées** : aucune au MVP, hormis le même mécanisme adapté au champ public du
réseau concerné.
**Alternatives refusées** : envoi d'un message privé depuis le compte, capture d'écran d'un espace
connecté, attestation sur l'honneur, lien de profil seul.

