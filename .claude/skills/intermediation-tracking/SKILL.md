---
name: intermediation-tracking
description: Tracer une mise en relation courtée INFLUXX, de son origine à la commission encaissée — les trois déclencheurs dont la proposition initiée par le commercial, la file de validation, l'attribution, la révélation d'identité horodatée, le registre d'audit, le pipeline d'affaire et les données à conserver pour la V2. À utiliser pour toute fonctionnalité touchant une mise en relation, une négociation ou une affaire.
---

# Tracer une mise en relation courtée

Au MVP, le contrat part **hors plateforme** (e-mail, DocuSign, main propre) et le paiement se fait
**à la confiance** (arbitrage A1 du 2026-09-18). INFLUXX n'encaisse rien dans l'application.

> **Ce que la plateforme retient n'est donc plus la signature : c'est la trace et l'homme.**
> La meilleure protection contre le contournement n'est pas une clause juridique, c'est un
> commercial présent, visible et nommé dans la conversation. Le dispositif de preuve reste utile,
> mais il vient en second.

Cette skill décrit comment tracer une mise en relation de son origine jusqu'à la commission
réellement encaissée, sans jamais calculer cette commission.

Agents concernés : `expert-paiement-facturation` (principal), `product-owner`,
`expert-conformite-rgpd`, `expert-database`, `expert-cybersecurite`.

Document de référence : `docs/mvp/01-intermediation-courtee.md`.

---

## À lire à la demande

Ce fichier garde les règles et les contrôles ; n'ouvrir que la référence du sujet traité.

| Fichier | Quand | Sections |
|---|---|---|
| `references/objet-introduction.md` | créer ou modifier une mise en relation, un état, une transition | Étape 2 — L'objet `introduction` |
| `references/file-et-revelation.md` | file, prise en charge, attribution, double acceptation, révélation | Étape 3 — La file de validation · Étape 4 — La révélation d'identité |
| `references/registre-et-pipeline.md` | journal d'audit chaîné, affaire, montants saisis, commission encaissée | Étape 5 — Le registre append-only chaîné · Étape 6 — Le pipeline commercial |
| `references/v2-cgu-indicateurs.md` | données à garder pour la V2, clause du juriste, coordonnées, mesures | Ce qu'il faut conserver pour la V2 · Checklist CGU, à destination du juriste · Détection de coordonnées — version allégée · Indicateurs |

## Étape 1 — Qualifier le déclencheur

Trois déclencheurs, et trois seulement. Aucun d'eux n'ouvre une conversation : ils créent un objet
`introduction`. La conversation n'existe qu'après décision d'un commercial.

| Déclencheur | Qui initie | Ce qui est exigé | Passe par la file | Qui devient responsable |
|---|---|---|---|---|
| **Demande de contact** | Une marque, depuis un profil créateur **anonymisé** | Campagne rattachée si elle existe, motif court obligatoire, acceptation à l'écran | **Oui** | Le commercial qui valide |
| **Candidature** | Un créateur, depuis une campagne publiée | Campagne obligatoire, contenu de candidature, plafond de candidatures actives, acceptation à l'écran | **Oui** | Le commercial qui valide |
| **Proposition INFLUXX** | **Le commercial lui-même**, sans demande préalable d'aucune des deux parties | Campagne obligatoire, un ou plusieurs créateurs sélectionnés dans la recherche en vue identifiée, **motif écrit obligatoire** | **Non — court-circuitée** | L'auteur de la proposition, d'office |

### Règles de qualification

1. **Une `introduction` = une marque + un créateur.** Une proposition INFLUXX portant sur cinq
   créateurs crée **cinq `introduction` distinctes**, tracées séparément, avec cinq références. Il
   n'existe aucun objet « lot » : un envoi groupé qui produirait un seul objet rendrait la preuve
   d'intermédiation inexploitable créateur par créateur.
2. **Le motif écrit est obligatoire pour la proposition INFLUXX.** C'est le geste métier qui la
   justifie, et c'est la seule chose qui distingue un rapprochement réfléchi d'un envoi de masse.
3. **Le déclencheur est immuable.** `origin` ne se modifie jamais après création : c'est lui qui
   qualifie l'antériorité et l'initiative d'INFLUXX.
4. **Doublon** : une `introduction` active (non refusée, non expirée) pour le même couple
   marque / créateur sur la même campagne bloque la création d'une seconde. Le déclencheur est
   rattaché à l'existante.
5. La proposition INFLUXX doit être **au moins aussi rapide qu'un coup de fil** : trois clics depuis
   la recherche identifiée. Si elle est plus lente, le commercial reprendra son téléphone et la
   trace n'existera pas.

---

## Règle absolue

> ## **AUCUN TAUX ET AUCUN CALCUL DE COMMISSION DANS LE CODE AU MVP.**
>
> **La seule arithmétique autorisée est l'addition et la soustraction de montants saisis.
> Aucune multiplication par un taux, nulle part — ni serveur, ni front, ni export, ni e-mail.**
>
> La table `commission_rates` est **créée et reste vide**.

Pourquoi c'est une règle et pas une préférence : `CLAUDE.md` §2 impose que le calcul de la
commission n'existe **qu'à un seul endroit** dans tout le code. Un moteur écrit à moitié
maintenant — un `0,35` dans un composant, un `× 0,20` dans un export — créerait exactement la
duplication que l'invariant interdit, sans être utilisable. **Pire que rien.**

### L'exemple de référence, en régime MVP

| Élément | Valeur | Qui la produit |
|---|---|---|
| Montant du contrat (coût total annonceur) | **2 000,00 EUR** | **Saisi** par le commercial |
| Part annonceur INFLUXX (20 %) | 400,00 EUR | Barème commercial, **hors application** |
| Part créateur INFLUXX (15 %) | 300,00 EUR | Barème commercial, **hors application** |
| Commission INFLUXX totale (35 %) | **700,00 EUR** | **Saisie** par le commercial |
| Net créateur | **1 300,00 EUR** | Affiché par simple soustraction 2 000,00 − 700,00 |
| Vérification | 400,00 + 300,00 + 1 300,00 = 2 000,00 EUR ✅ | Faite par un humain |

L'application a enregistré 2 000,00 et 700,00, affiché 1 300,00, et **n'a appliqué aucun taux**.
Elle a vérifié que 700,00 > 0 et que 700,00 ≤ 2 000,00. C'est tout ce qu'elle a le droit de faire.

Si un écran doit montrer les deux parts (400,00 et 300,00), elles sont **saisies** ou absentes —
jamais dérivées d'un pourcentage écrit dans le code.

---

## Quand NE PAS invoquer cette skill

| Sujet | Skill à utiliser |
|---|---|
| Inscription, capture et synchronisation des leads | `lead-pipeline`, `brevo-campaign`, `apollo-lead-sync` |
| Contenu des profils, vérification, badge | `profile-verification` |
| Format des messages, notifications, entrée d'un agent dans un fil | `messaging-spec` |
| **Calcul de la commission, arrondis, factures, prestataire de paiement, reversement** | `contract-commission` — **et c'est la V2, pas le MVP** |
| Recherche, facettes, tri, k-anonymat | `matching-spec` |
| Anatomie générique d'une file backoffice, actions de masse | `backoffice-ops` |
| Modélisation, migrations, RLS | `supabase-schema` |

---

## Checklist de livraison

- [ ] Les trois déclencheurs sont couverts, dont la **proposition INFLUXX** (motif écrit, une
      `introduction` par créateur, file court-circuitée)
- [ ] `origin` immuable ; doublons bloqués
- [ ] Transitions de statut limitées au tableau, toutes journalisées
- [ ] Pays des deux parties et versions de CGU **copiés** sur l'`introduction`
- [ ] `identity_revealed_at` **write-once**, jamais posé sans le consentement des deux parties
- [ ] Proposition INFLUXX : révélation **simultanée**, après acceptation des deux côtés
- [ ] Verrou anti-double-traitement sur la prise en charge
- [ ] Motifs de refus typés et fermés
- [ ] SLA mesuré, dépassement visible, **aucune expiration silencieuse**
- [ ] E-mail transactionnel aux **deux** parties, avec référence `MER-…`, `messageId` conservé, rejeu en cas d'échec
- [ ] Registre : `REVOKE UPDATE, DELETE` + trigger + chaînage + vérification périodique
- [ ] Aucun vocabulaire de « preuve certifiée » dans l'interface ou les documents
- [ ] **Aucun taux, aucune multiplication** ; `commission_rates` créée et vide
- [ ] Montants en entiers ou `numeric` exact, devise ISO 4217, jamais de flottant
- [ ] Toute modification de montant ou de date historisée
- [ ] Pas d'affaire sans `introduction`
- [ ] Documents joints contrôlés dans le fil commun (D112) ; coordonnées signalées, ni masquées ni bloquées (D30)
- [ ] Indicateurs instrumentés, **commission encaissée** en premier
- [ ] Points juridiques listés pour le juriste, sans rédaction juridique de notre part

## Format de sortie attendu

**Déclencheur** (lequel des trois, ce qui est exigé) → **Objet `introduction`** (champs, statut,
pays et CGU historisés) → **Décision et attribution** (file, verrou, motif, SLA) →
**Révélation et preuves produites** (horodatage, registre chaîné, e-mails et `messageId`) →
**État de l'affaire et montants saisis** (exemple chiffré complet avec devise, jamais calculé) →
**Données historisées** → **Impacts** sur les écrans et les documents →
**Points à faire valider** par le fondateur, un juriste ou un expert-comptable.
