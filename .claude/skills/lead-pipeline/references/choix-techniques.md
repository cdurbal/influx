# Nouvelle étape et choix techniques

> Extrait de la skill `lead-pipeline`, lu à la demande.

## Concevoir une nouvelle étape du pipeline

1. **Nommer l'événement** au passé, dans le domaine métier (`contract.signed`, pas `sendEmail`).
2. **Définir la charge utile** : identifiants stables uniquement, jamais de donnée sensible
   inutile. Le consommateur relit la base pour l'état à jour.
3. **Lister les consommateurs** et, pour chacun, l'action attendue et la clé d'idempotence.
4. **Définir la politique d'erreur** par consommateur (cf. skills `brevo-campaign` et
   `apollo-lead-sync`).
5. **Définir ce que voit le backoffice.**
6. **Écrire les tests** : service indisponible, rejeu, consentement retiré entre émission et
   consommation, ordre des événements, quota dépassé. *(Ajouté le 2026-09-19.)* Si l'étape produit
   un e-mail, ajouter les tests T1 à T10 applicables — et **d'abord T3 et T4** : file saturée et
   interrupteur actionné, le code de connexion part quand même.
7. **Choisir la priorité** *(ajouté le 2026-09-19)*. Toute étape qui envoie un e-mail déclare sa
   priorité `P0`, `P1` ou `P2` **explicitement** (règle 10). En cas de doute, une seule question :
   *si cet e-mail n'arrive pas, la personne est-elle empêchée d'utiliser le produit ?* Si oui,
   c'est un `P0`, et il n'y en a presque aucun.

## Choix techniques

> **Mise à jour du 2026-09-19. La formulation précédente est abrogée** : elle présentait le
> mécanisme de file comme une « décision ouverte » alors que **D18 est tranchée depuis le
> 2026-09-18** (`docs/mvp/02-architecture-3-espaces.md`). Laisser une décision tranchée écrite
> comme ouverte est le meilleur moyen qu'elle soit re-tranchée différemment par le prochain
> lecteur.

**D18, tranchée :** table **`leads.outbox_events`** + worker `FOR UPDATE SKIP LOCKED`, **verrou
consultatif de transaction**, **priorité aux révocations**. Ni Redis, ni BullMQ. Le worker est
issu du même paquet que `apps/api` et déployé comme **service Railway distinct**. La file
transporte aussi les e-mails transactionnels de révélation d'identité — c'est-à-dire, dans le
vocabulaire de cette skill, les **`P1`**.

Ce qui reste vrai de l'ancien texte : le critère de choix — *la solution la plus simple qui
garantisse persistance, ordre par lead, réessai et rejeu manuel, sans infrastructure difficile à
exploiter sur Railway* — et il continue de s'appliquer à toute évolution.

### Le chemin `P0` — **D43, tranchée le 2026-09-19 par `architecte`**

> **La question ouverte laissée ici le 2026-09-19 est close le jour même.** Exposé complet —
> options écartées, grille, énumération de comptes, famine, contrat d'implémentation :
> `docs/mvp/02-architecture-3-espaces.md` **§18 (D43)**, qui fait foi.

**D18 n'est pas remise en cause** : `P1` et `P2` restent dans `outbox_events`. **Seul le `P0` en
sort.**

| # | Décision |
|---|---|
| **a** | **(i) — appel synchrone dans la requête**, depuis `apps/api`, sans file. Le délai est garanti par construction, et un `P0` n'a **rien à découpler** : son échec ne laisse derrière lui aucune action métier à préserver (`16` RG87). Cinq garde-fous en font partie : délais d'attente bornés (GoTrue 2 s, Brevo 3 s, budget total 5 s), **une seule tentative, aucun réessai**, **plancher de réponse constant de 1 000 ms sur toutes les issues**, **aucun appel externe pendant qu'une transaction est ouverte**, grappe de connexions élevée plafonnée. (ii) fait du délai un réglage et rend l'échec invisible ; (iii) rouvre exactement le risque que `05` RG59 ferme |
| **b** | **(i) — journal seul.** `leads.transactional_sends` n'est **jamais** une file : aucun `FOR UPDATE`, aucun index de prise, aucun consommateur, aucun rejeu. Pour un `P0`, `status = 'queued'` signifie « tentative engagée, issue inconnue », **pas** « travail à prendre » — c'est un indicateur d'exploitation |

**Deux conséquences qui débordent l'intégration**, et qu'il faut connaître avant d'écrire le
connecteur : **c'est `apps/api` qui envoie l'e-mail, pas Supabase Auth** (le code est obtenu de
GoTrue sans qu'aucun e-mail parte, puis envoyé par nous — sans quoi ni `messageId`, ni phrase de
correspondance, ni cause d'échec affichable) ; et **la non-énumération se tient en supprimant la
branche, pas en la masquant** : même suite d'appels pour une adresse connue et inconnue, plus le
plancher constant.

**Reste ouvert, et ce n'est pas un sujet d'intégration :** l'**expéditeur de secours** pour le seul
`P0` (`16` **Q8**, arbitre : **fondateur**). Au MVP, il n'y en a pas — une panne durable de Brevo
empêche toute connexion de membre. Limite assumée et écrite.
