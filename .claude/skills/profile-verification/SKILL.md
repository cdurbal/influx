---
name: profile-verification
description: Vérifier un profil INFLUXX et attribuer le badge « Vérifié », toujours attribué à la main par un agent INFLUXX (commercial ou administrateur) — ce que le badge affirme et ce qu'il n'affirme pas, les trois niveaux, les pièces acceptées par réseau et leur fraîcheur, la procédure de l'agent qui saisit lui-même les chiffres constatés, la liste fermée des motifs de refus, la péremption à 90 jours, le retrait et la contestation. À invoquer dès qu'une story touche une preuve d'audience, la propriété d'un compte, l'immatriculation d'une marque, le badge ou son affichage.
---

# Vérifier un profil et attribuer le badge

Le badge est la seule chose, sur un profil INFLUXX, qui n'est pas déclarative. C'est ce qui lui
donne sa valeur — et c'est exactement pour cela qu'il est dangereux : **une marque qui s'y fie et
qui découvre des chiffres faux se retourne contre la plateforme, pas contre le créateur.**

Agents concernés : `product-owner` (principal), `expert-conformite-rgpd` (**veto**), `expert-ux`,
`expert-matching`.

## À lire à la demande

Ce fichier garde les règles et les contrôles ; n'ouvrir que la référence du sujet traité.

| Fichier | Quand | Sections |
|---|---|---|
| `references/pieces-et-procedure.md` | pièces acceptées et fraîcheur, saisie du constat, preuve de propriété | Étape 3 — Fixer les pièces acceptées et leur fraîcheur · Étape 4 — La procédure de l'agent, pas à pas · Étape 5 — Prouver la propriété du compte |
| `references/refus-et-vie-du-badge.md` | refuser, périmer, retirer, contester | Étape 6 — La liste fermée des motifs de refus · Étape 7 — Péremption, retrait, contestation |
| `references/stockage-et-cas-limites.md` | bucket des pièces, effet sur la recherche, données de tiers | Étape 8 — Stockage des pièces et publication · Étape 9 — Effet du badge sur le produit · Étape 10 — Données de tiers, et cas limites · Questions ouvertes |

## Principe directeur

> **Le badge engage la responsabilité d'INFLUXX.** Il ne dit jamais qu'un créateur est bon : il dit
> qu'un **fait précis** a été **constaté sur pièce**, par une **personne nommée**, à une **date
> donnée**.

Le badge est **toujours attribué à la main par un agent INFLUXX nommé** — rôle `agent` ou `admin`
(`docs/mvp/03-matrice-des-droits-et-rls.md` §3.2, `docs/mvp/08-verification-et-badge.md` RG9). Aucune
attribution automatique, aucune attribution par un connecteur d'API, aucune attribution par lot au
MVP. Le **retrait**, lui, exige une double validation (voir D51).

---

## Étape 1 — Écrire ce que le badge affirme, et surtout ce qu'il n'affirme pas

C'est la première chose à rédiger, avant toute procédure, parce que **c'est le libellé affiché qui
crée l'engagement**, pas la procédure interne.

| Le badge affirme | Le badge n'affirme **jamais** |
|---|---|
| Que le compte appartient bien à la personne inscrite | Que le créateur est bon, sérieux ou professionnel |
| Que les chiffres affichés ont été **constatés sur pièce** par un agent INFLUXX | **Que les abonnés sont authentiques** |
| La **date** de ce constat | Que l'audience restera stable |
| La **source** du constat (tableau de bord natif du réseau) | Quelle performance une campagne obtiendra |
| Pour une marque : que le domaine et l'immatriculation ont été contrôlés | Que la marque est solvable ou qu'elle paiera |

**Règle non négociable n° 1 : le badge ne garantit ni l'authenticité des abonnés, ni la
performance future, ni la qualité du créateur.** Il garantit qu'un chiffre a été constaté sur
pièce à une date donnée par un agent INFLUXX. Toute formulation qui laisse croire autre chose est
fausse, et c'est INFLUXX qui en répond.

Conséquences opérationnelles, à appliquer sans discussion :

2. **Le libellé affiché doit refléter le périmètre exact.** « Audience vérifiée le 12 mars 2026,
   source : tableau de bord Instagram » est défendable. « Créateur vérifié », « Profil de
   confiance », « Certifié » ne le sont pas.
3. **Aucun superlatif, aucune promesse.** Le badge n'est pas un label de qualité.
4. **La date accompagne le badge partout où il apparaît** — résultat de recherche, fiche, fil de
   messagerie. Un badge sans date est un badge qui ment par omission.
5. **Test de rédaction à appliquer à chaque libellé** : « suis-je capable de défendre cette phrase
   devant une marque mécontente, pièce en main ? » Si la réponse est non, le libellé est à
   réécrire.
6. Sur l'authenticité de l'audience en particulier : INFLUXX ne dispose d'aucun outil de détection
   de faux abonnés au MVP. Le produit ne doit donc **rien** dire, ni laisser entendre, sur ce
   sujet — ni dans le badge, ni dans l'aide, ni dans le discours commercial.

---

## Étape 2 — Les trois niveaux, pour deux populations

Trois libellés, deux populations, deux parcours distincts.

| Niveau | Population | Ce qui est vérifié | Ce qui est publié |
|---|---|---|---|
| **Compte vérifié** | Créateur | La **propriété du compte** sur le réseau est prouvée | Badge + réseau + date |
| **Audience vérifiée** | Créateur | Les **chiffres d'audience** sont constatés sur pièce | Badge + réseau + valeurs en tranches + date |
| **Marque vérifiée** | Annonceur | Le **domaine** et l'**immatriculation** de la société sont contrôlés | Badge + date |

**Règles :**

7. **« Audience vérifiée » suppose « Compte vérifié ».** On ne constate pas les chiffres d'un
   compte dont la propriété n'est pas établie : ce serait constater les chiffres de n'importe qui.
8. **Le badge est par réseau, pas par personne.** Un créateur peut être vérifié sur Instagram et
   pas sur TikTok ; l'interface doit le dire, jamais afficher un badge global.
9. « Marque vérifiée » suit son propre parcours, avec ses propres pièces et ses propres motifs de
   refus. Ne pas mélanger les deux populations dans une même story (`CLAUDE.md` §4).

---

## Checklist avant livraison

- [ ] Le libellé affiché a passé le test « défendable devant une marque mécontente, pièce en main »
- [ ] La section « ce que le badge n'affirme pas » exclut explicitement **l'authenticité des
      abonnés**, la performance future et la qualité du créateur
- [ ] Trois libellés, deux populations, parcours distincts
- [ ] Badge par réseau, jamais global
- [ ] Fraîcheur de 30 jours exigée, source native uniquement
- [ ] **L'agent saisit lui-même les valeurs constatées** ; le déclaré reste à part
- [ ] Preuve de propriété constatée en ligne par l'agent, horodatée avec son identité
- [ ] Liste de motifs de refus **fermée**, message associé à chacun
- [ ] Péremption 90 jours, « à rafraîchir », retrait, contestation spécifiés
- [ ] Pièces en compartiment privé, **jamais accessibles à un annonceur**, accès journalisés
- [ ] Date de vérification affichée partout où le badge l'est ; pièces jamais publiées
- [ ] Valeurs publiées en tranches
- [ ] Instructions de capture et refus des pièces trop larges
- [ ] Attribution **manuelle par un administrateur**, aucune automatisation
- [ ] Revue `expert-conformite-rgpd` (veto) demandée

## Format de sortie

**Ce que le badge affirme / n'affirme pas** → **Niveaux et populations** → **Pièces par réseau et
fraîcheur** → **Procédure de l'agent** → **Preuve de propriété** → **Motifs de refus et messages**
→ **Péremption, retrait, contestation** → **Stockage et publication** → **Effets produit** →
**Données de tiers** → **Cas limites** → **Critères d'acceptation** (via `feature-spec`) →
**Questions ouvertes avec leur arbitre**.

## Quand NE PAS invoquer cette skill

- **Vérification d'identité bancaire ou KYC** → hors MVP (le paiement est hors application).
- **Complétude d'un profil** et champs obligatoires → `feature-spec`.
- **Modération d'un visuel de portfolio** → `backoffice-ops` (file de modération) et
  `design-system-influx` (affichage).
- **File de traitement des demandes de vérification**, verrous, SLA → `backoffice-ops`.
- **Facettes de recherche et pondérations** → `matching-spec`.
- **Tables, stockage, RLS, rétention technique** → `supabase-schema`.
- **Preuve d'intermédiation et pipeline d'affaire** → `intermediation-tracking`.

