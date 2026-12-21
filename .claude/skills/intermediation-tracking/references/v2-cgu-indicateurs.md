# V2, CGU, détection, indicateurs

> Extrait de la skill `intermediation-tracking`, lu à la demande.

## Ce qu'il faut conserver pour la V2

Chaque ligne répond à la même question : *pourquoi maintenant et pas plus tard ?*

| Table / colonne | Pourquoi maintenant |
|---|---|
| `terms_versions` + `terms_acceptances` | Une clause qu'on n'a pas fait accepter **à la date de la mise en relation** n'est opposable à personne. Reconstituer a posteriori qui avait accepté quoi est impossible. |
| `introductions.identity_revealed_at` | Date de naissance de la créance V2 et point de départ de la fenêtre de non-contournement (D29). Non reconstituable. |
| `introductions.*_country_at_intro` | Le droit applicable, la fiscalité et la validité de la clause dépendent du pays **au jour de la mise en relation**. L'utilisateur déménage, la preuve non. |
| `introductions.origin` + `origin_reason` | Prouve l'initiative d'INFLUXX, en particulier pour la proposition INFLUXX où aucune des parties n'a rien demandé. |
| `introductions.owner_agent_id` | Intéressement commercial, futur portefeuille de clients, et mesure du plafond de croissance. Savoir six mois plus tard qui a fait quoi est impossible sans cette colonne. |
| `introduction_events` chaîné | Une chaîne de preuve qui commence après les faits ne prouve rien. Elle doit démarrer au premier événement. |
| `deals` | Seule mesure du revenu réel et **seule assiette disponible** si la commission devient exigible en V2. |
| `commission_rates`, **vide** | Créer la table maintenant force le développeur de la V2 à lire les taux **en base**, au lieu d'écrire `0.35` en dur. Vide, elle rend tout calcul impossible au MVP. C'est un garde-fou, pas une anticipation. |
| `conversations` / `conversation_participants` / `messages` / `message_reads` | Le commercial est un participant de première classe ; les lectures par un agent doivent être journalisées (A10). |
| `contact_detections` | Signal de contournement et corpus qui servira à régler la détection. |
| `messageId` des e-mails transactionnels | Le lien entre notre registre interne et la preuve détenue par des tiers. Sans lui, on ne sait pas retrouver l'e-mail chez le prestataire. |

---

## Checklist CGU, à destination du juriste

> **Je ne suis pas avocat.** Ce qui suit est de la **matière première**, pas une rédaction
> juridique. Un professionnel du droit rédige, adapte par pays et valide avant toute mise en ligne.

La clause de non-contournement doit au minimum couvrir :

- [ ] **Définition de la mise en relation** : identifiée par sa référence (`MER-2026-000123`), sa
      date de révélation d'identité et l'identité des deux parties.
- [ ] **Fait générateur** : toute collaboration rémunérée conclue entre les deux parties et
      **issue de** cette mise en relation.
- [ ] **Assiette et barème** : renvoi au barème en vigueur (35 %, part annonceur 20 %, part créateur
      15 %) **et non un taux figé dans le corps des CGU** — sinon toute évolution du barème impose
      une nouvelle acceptation de tout le monde.
- [ ] **Durée de la fenêtre** — **D29**, à trancher par le fondateur avec le juriste.
- [ ] **Obligation de déclarer** toute collaboration issue d'une mise en relation, dans un délai
      défini.
- [ ] **Justificatifs raisonnables** côté annonceur B2B (proportionnés, limités à l'objet).
- [ ] **Clause de sauvegarde « relation préexistante »** : la partie qui prouve un contact antérieur
      à la mise en relation échappe à la clause. Sans elle, la clause est déloyale et fragilise
      l'ensemble.
- [ ] **Moratoire du pilote (A5)** : voir l'avertissement ci-dessous.
- [ ] **Langue, droit applicable et juridiction** — dépend de D25.

### Rédaction asymétrique — obligatoire

| Partie | Régime | Pourquoi |
|---|---|---|
| **Annonceur (B2B)** | **Ferme** : obligation de déclaration, indemnité forfaitaire envisageable, justificatifs | Rapport professionnel équilibré, clause pénale usuelle entre professionnels |
| **Créateur particulier (B2C)** | **Loyauté et obligation de déclaration, sans clause pénale** ; au plus une résiliation du compte | Une clause pénale à sens unique imposée à un consommateur **risque la nullité pour clause abusive** (droit de la consommation de l'UE et équivalents ailleurs). Une clause annulée ne protège personne, et son annulation contamine la crédibilité du reste. |

**Dans l'interface, jamais une menace.** Le ton est celui d'un partenaire : « dites-nous ce que
cette mise en relation a donné ». La clause vit dans les CGU ; elle n'a rien à faire dans un bandeau
d'avertissement, un e-mail de relance ou un écran de conversation. Une plateforme qui menace ses
utilisateurs perd les deux côtés de son marché avant d'avoir encaissé quoi que ce soit.

### Avertissement — le moratoire du pilote

L'arbitrage A5 pose la clause dès le jour 1 mais annonce qu'INFLUXX n'en fera pas usage pendant le
pilote. **Une annonce publique de non-usage peut s'analyser en renonciation au droit** : après six
mois de « nous ne l'appliquons pas », l'invoquer devient difficile, et une partie pourra soutenir
qu'elle a contracté sur la foi de cette annonce.

Rédaction qui limite le risque, à faire valider par le juriste :

- un moratoire **daté** (« jusqu'au JJ/MM/AAAA ») et non un engagement indéfini ;
- **révocable** avec préavis, et applicable seulement aux mises en relation postérieures à la
  révocation ;
- **conditionné à la déclaration de l'affaire** : INFLUXX renonce à réclamer sa commission sur les
  affaires qui lui sont déclarées, pas sur celles qui lui sont dissimulées ;
- formulé comme une **tolérance commerciale**, jamais comme une renonciation de droit.

**C'est au juriste de trancher.** Aucun agent ne rédige ce paragraphe seul.

---

## Détection de coordonnées — version allégée

> **Au MVP : on signale au commercial, on ne masque pas, on ne bloque pas.**

Le commercial est dans le fil et voit tout en temps réel. Masquer automatiquement gênerait un
échange légitime qu'il supervise déjà, et transformerait chaque faux positif en incident.

| Règle | Détail |
|---|---|
| Motifs détectés | Adresse e-mail, numéro de téléphone (**formats internationaux**), identifiant social, lien de messagerie tierce, IBAN |
| Effet | Un **signalement** visible par le commercial sur le fil, et une entrée dans la liste d'alertes du backoffice |
| Ce qui n'arrive pas | Aucun masquage, aucun blocage d'envoi, aucune sanction automatique |
| Faux positifs | Assumés. Un nom de domaine dans un brief n'est pas une tentative de contournement. |
| **Pièces jointes** | **Interdites dans la messagerie** — vecteur de contournement, surface de sécurité et charge de modération hors de portée au MVP |
| Ce qu'on stocke | Le **type** de motif et sa position, pas une copie du message (il est déjà stocké) |
| Score pondéré | **Reporté.** Pas de calcul nocturne au MVP : deux alertes suffisent — coordonnées repérées, et fil silencieux depuis 14 jours sans état commercial mis à jour. |

Politique exacte et formulation du signalement : **D30**.

---

## Indicateurs

| Indicateur | Pourquoi | Ce qu'il déclenche s'il dérive |
|---|---|---|
| **Commission encaissée** (par devise, par mois, par commercial) | **L'indicateur principal.** C'est le revenu réel. | Revue du barème et du pilote |
| **Affaires traitées par commercial et par semaine** | Le plafond de croissance est humain, pas technique | Recrutement, ou simplification du parcours commercial |
| Taux de transformation par déclencheur (`approved` → `signed`) | Dit lequel des trois déclencheurs produit du revenu | Réallocation de l'effort commercial |
| Délai de la file : prise en charge, décision (p50 / p90), % hors SLA | Premier risque produit (D39) | Escalade, renfort, révision du SLA |
| Écart commission convenue / encaissée | Taux de recouvrement réel | Relances, révision des conditions de règlement |
| Mises en relation révélées sans état commercial mis à jour à 30 jours | Signal de contournement **ou** de saisie négligée | Appel du commercial, jamais une accusation automatique |

