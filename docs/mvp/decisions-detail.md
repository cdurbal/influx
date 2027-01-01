# INFLUXX — Registre des décisions, texte intégral (D1 à D95)

> Texte **mot pour mot** des colonnes Sujet, Arbitre, Statut et Échéance de chaque décision, déplacé de `decisions.md` le 2026-10-31 (PL-11, K10). **Fait foi en cas d'écart avec le registre** `decisions.md`, qui n'en garde qu'un résumé. Hors index des spécifications ; à lire par section (`Grep "^## D66 "`), jamais en entier.

## D1 — Framework React

**Sujet** : Framework React : Vite (SPA) vs Next.js (SSR/SEO) — impacte fortement le SEO de la partie publique, bilingue

**Arbitre** : `architecte`

**Statut** : **Tranchée (2026-09-16)** : Next.js (App Router), pages publiques pré-rendues par langue, sans logique métier dans le front — voir `docs/landing-page/01-architecture.md`

**Échéance** : —

## D2 — Framework backend Node

**Sujet** : Framework backend Node : Express / Fastify / NestJS

**Arbitre** : `architecte`

**Statut** : **Tranchée (2026-09-18)** : Fastify 5 dans `apps/api`, plus un worker issu du même paquet déployé comme service Railway distinct — voir `docs/mvp/02-architecture-3-espaces.md`

**Échéance** : —

## D3 — Structure du dépôt

**Sujet** : Structure du dépôt : monorepo (front + back + backoffice) vs multi-repo

**Arbitre** : `architecte`

**Statut** : **Tranchée (2026-09-16)** : monorepo pnpm 11 (`apps/*`, `packages/*`), sans orchestrateur ; ne tranche pas D12

**Échéance** : —

## D4 — Librairie UI

**Sujet** : Librairie UI : headless + utilitaire CSS, ou bibliothèque de composants — doit servir la charte noir/vert

**Arbitre** : `architecte` + `expert-ux`

**Statut** : **Tranchée (2026-09-16)** : Tailwind CSS v4 alimenté uniquement par un fichier de tokens unique, sans bibliothèque de composants ; nommage des tokens à confirmer par `expert-ux`

**Échéance** : —

## D5 — Accès aux données

**Sujet** : Accès aux données : client Supabase direct, ORM (Prisma/Drizzle) ou couche d'accès maison

**Arbitre** : `expert-database` + `architecte`

**Statut** : **Tranchée (2026-09-18)** : Drizzle, migrations en SQL relu dans `supabase/migrations` (`drizzle-kit push` interdit), `@supabase/supabase-js` cantonné à `apps/api`, connexion sous **rôles Postgres dédiés sans `BYPASSRLS`**, **un schéma par domaine** et rien dans `public`

**Échéance** : —

## D6 — Palette

**Sujet** : Palette exacte : nuance de vert de marque, échelle de gris, tokens clair/sombre

**Arbitre** : `expert-ux` + Fondateur

**Statut** : **Tranchée (2026-09-17)** : dark theme par défaut sur toute la plateforme, noir profond nuancé, vert de marque recalibré pour le fond sombre (WCAG AA) — voir `apps/web/src/styles/tokens.css` et §5.1. **Précisée le 2026-09-24** : le succès a sa propre teinte (sarcelle), distincte du vert de marque (`20` Q5). **Amendée par D73 (2026-10-28)** : ces valeurs ne régissent plus que la vitrine ; les espaces connectés suivent la charte KEO Emerald ; vert de marque unique `#1dd68a`, vitrine comprise (D73 F2, 2026-10-29)

**Échéance** : —

## D7 — Traitement fiscal de la commission

**Sujet** : Traitement fiscal de la commission : montants hors taxes ou taxes comprises ; TVA / GST / sales tax sur chaque part, selon le pays de la société et celui des parties

**Arbitre** : `expert-paiement-facturation` + expert-comptable + Fondateur

**Statut** : Ouverte (dépend de D25)

**Échéance** : Avant le Lot 4

## D8 — Flux financier

**Sujet** : Flux financier : INFLUXX encaisse et reverse, ou facture sa seule commission

**Arbitre** : `expert-paiement-facturation` + Fondateur

**Statut** : **Tranchée (2026-09-16)** : INFLUXX encaisse le montant du contrat et reverse le net créateur via un prestataire de paiement agréé

**Échéance** : —

## D9 — Prestataire de paiement

**Sujet** : Prestataire de paiement (Stripe Connect ou équivalent) : compatible avec le pays de la société, les reversements internationaux et le multi-devises

**Arbitre** : `expert-paiement-facturation` + `architecte`

**Statut** : Ouverte, **bloquante** (dépend de D25)

**Échéance** : Étude au Lot 2, tranchée avant le Lot 3

## D10 — Signature électronique des contrats

**Sujet** : Signature électronique des contrats : solution tierce ou acceptation en ligne horodatée (valeur juridique selon les pays)

**Arbitre** : `expert-conformite-rgpd` + `architecte`

**Statut** : Ouverte

**Échéance** : Avant le Lot 4

## D11 — Version 1 du matching

**Sujet** : Version 1 du matching : règles explicites pondérées ou approche par score appris

**Arbitre** : `expert-matching`

**Statut** : Ouverte, repoussée : pas d'algorithme au MVP, collecte des données dès les Lots 2 et 3

**Échéance** : Après le MVP

## D12 — Backoffice

**Sujet** : Backoffice : application séparée ou espace protégé de l'app membres

**Arbitre** : `architecte` + `product-owner`

**Statut** : **Tranchée (2026-09-18)** : **application séparée** `apps/backoffice`, hôte distinct, `noindex`, MFA, session courte, inscription impossible. Marque et créateur restent dans `apps/web` : deux applications, trois espaces

**Échéance** : —

## D13 — Périmètre du MVP et ordre de livraison des lots

**Sujet** : Périmètre du MVP et ordre de livraison des lots

**Arbitre** : `chef-de-projet` + Fondateur

**Statut** : **Re-tranchée (2026-09-18)** : MVP **place de marché courtée**, **7 lots (0 à 6)**, 18 à 25 semaines — voir `docs/mvp/00-cadrage-mvp-v2.md`. *Abroge l'arbitrage du 2026-09-16 (« MVP opéré par l'équipe », Lots 0 à 5, `docs/cadrage-mvp.md`, document périmé).*

**Échéance** : —

## D14 — Modèle d'abonnement complémentaire à la commission

**Sujet** : Modèle d'abonnement complémentaire à la commission (à moyen terme)

**Arbitre** : Fondateur

**Statut** : Ouverte

**Échéance** : Après le pilote

## D15 — Influenceurs mineurs

**Sujet** : Influenceurs mineurs : exclusion ou régime spécifique

**Arbitre** : Fondateur + `expert-conformite-rgpd`

**Statut** : **Tranchée (2026-09-16)** : exclus au MVP. **Précisée le 2026-10-08 (fondateur)** : la seule règle d'âge est **« 18 ans ou plus »**, pour tous et dans tous les pays ; aucun libellé ne renvoie plus à la majorité du pays de résidence (`05` RG19, `17` §3.4 et C6). Les CGU `draft-2` (« au moins 18 ans et majeur selon la loi de votre pays ») sont à aligner dans une nouvelle version relue par le juriste

**Échéance** : —

## D16 — Pseudos et liens réseaux visibles ou non avant la signature

**Sujet** : Pseudos et liens réseaux visibles ou non avant la signature

**Arbitre** : Fondateur + `expert-ux` + `expert-conformite-rgpd`

**Statut** : **Tranchée (2026-09-16), étendue le 2026-09-18 (A2), précisée le 2026-09-24 (D45)** : masqués (statistiques vérifiées, portfolio, badge). Le MVP n'ayant pas de signature dans la plateforme, le point de révélation devient **la seconde acceptation des parties, après validation par un commercial** (D45). Voir D40 et D46 pour la symétrie côté marque

**Échéance** : —

## D17 — Qui peut signer un contrat

**Sujet** : Qui peut signer un contrat

**Arbitre** : Fondateur + `expert-paiement-facturation` + `expert-conformite-rgpd`

**Statut** : **Tranchée (2026-09-16)** : tout créateur majeur, particuliers compris

**Échéance** : —

## D18 — Mécanisme de file d'attente pour la synchronisation des leads

**Sujet** : Mécanisme de file d'attente pour la synchronisation des leads

**Arbitre** : `architecte`

**Statut** : **Tranchée (2026-09-18)** : table `outbox_events` + worker `FOR UPDATE SKIP LOCKED`, verrou consultatif de transaction, priorité aux révocations ; elle transporte aussi les e-mails transactionnels de révélation d'identité

**Échéance** : —

## D19 — Règle d'arrondi

**Sujet** : Règle d'arrondi sur les deux parts et dans chaque devise, attribution du reliquat

**Arbitre** : `expert-paiement-facturation`

**Statut** : Ouverte

**Échéance** : Lot 4

## D20 — Paiement, annulation, litige, remboursement

**Sujet** : Moment du paiement, annulation, litige, remboursement : sort de chaque part

**Arbitre** : `expert-paiement-facturation` + Fondateur

**Statut** : Ouverte

**Échéance** : Lot 4

## D21 — Influence commerciale par pays ouvert

**Sujet** : Règles de l'influence commerciale et statut d'INFLUXX par pays ouvert (loi française du 9 juin 2023, FTC, ASA, Bureau de la concurrence du Canada, CONAR…) ; DSA pour les utilisateurs de l'UE

**Arbitre** : `expert-conformite-rgpd` + juristes

**Statut** : Ouverte

**Échéance** : Niveau de base avant le Lot 1 ; chaque pays avant son ouverture

## D22 — Facturation électronique selon le pays de la société

**Sujet** : Facturation électronique selon le pays de la société

**Arbitre** : `expert-paiement-facturation` + expert-comptable

**Statut** : Ouverte (dépend de D25)

**Échéance** : Lot 4

## D23 — Structure des factures quand la commission est incluse dans le contrat

**Sujet** : Structure des factures quand la commission est incluse dans le contrat : qui facture quoi à qui, mentions, taxes

**Arbitre** : `expert-paiement-facturation` + expert-comptable

**Statut** : Ouverte

**Échéance** : Étude dès le Lot 1, tranchée avant le Lot 4

## D24 — Créateurs particuliers et fiscalité

**Sujet** : Créateurs particuliers : déclarations fiscales de la plateforme (DAC7, 1099…), part créateur facturée à un consommateur, risque de requalification

**Arbitre** : `expert-conformite-rgpd` + `expert-paiement-facturation` + expert-comptable

**Statut** : Ouverte

**Échéance** : Lot 2

## D25 — Pays d'établissement de la société

**Sujet** : **Pays d'établissement de la société.** Critères : prestataire de paiement et reversements vers les zones visées, compte bancaire multi-devises, taxes sur les commissions, déclarations fiscales de la plateforme, droit applicable aux CGU, obligations RGPD, crédibilité auprès des annonceurs, coût

**Arbitre** : **Fondateur** + avocat fiscaliste international ; dossier préparé par `expert-paiement-facturation` + `expert-conformite-rgpd`

**Statut** : **Tranchée (2026-10-08, fondateur)** : société créée en **Angleterre** ; droit applicable aux CGU : Angleterre et pays de Galles. Textes `draft-2` (`apps/api/legal/`) rédigés en conséquence par `expert-conformite-rgpd` ; identité de la société en marqueurs `[…]` à remplir. Restent à instruire : D7, D9, D22, D23 (TVA HMRC, prestataire), représentant UE (RGPD art. 27, DSA art. 13), data protection fee, relecture solicitor

**Échéance** : —

## D26 — Pays ouverts aux contrats

**Sujet** : Pays ouverts aux contrats : première vague (1 à 3 pays recommandés) puis vagues suivantes

**Arbitre** : Fondateur + `expert-conformite-rgpd` + `expert-paiement-facturation`

**Statut** : Ouverte

**Échéance** : Étude au Lot 2, tranchée avant le Lot 4

## D27 — Devises

**Sujet** : Devises : liste fermée liée aux pays ouverts, devise fixée par contrat, prise en charge des frais de conversion

**Arbitre** : `expert-paiement-facturation` + Fondateur

**Statut** : Ouverte

**Échéance** : Avant le Lot 2

## D28 — Librairie de traduction

**Sujet** : Librairie de traduction (français et anglais au lancement, formats de nombres et montants selon la langue)

**Arbitre** : `architecte`

**Statut** : **Tranchée (2026-09-16)** : next-intl, messages JSON ICU par langue, parité des clés FR/EN vérifiée à la compilation

**Échéance** : —

## D29 — Durée de la fenêtre de non-contournement et régime de la clause

**Sujet** : Durée de la fenêtre de non-contournement et régime de la clause (**rédaction asymétrique** : ferme côté annonceur B2B, loyauté et obligation de déclaration côté créateur particulier, où une clause pénale risque la nullité)

**Arbitre** : **Fondateur** + juriste, dossier par `expert-conformite-rgpd`

**Statut** : Ouverte

**Échéance** : Avant le Lot 1 (CGU)

## D30 — Politique de signalement des coordonnées dans la messagerie

**Sujet** : Que faire quand une coordonnée (e-mail, téléphone, identifiant, lien, IBAN) est écrite dans un message : signaler,
masquer ou bloquer

**Arbitre** : Fondateur

**Statut** : **Tranchée (2026-12-19)**, fondateur : « oui, mets à jour les spécifications avec D112 et D30 », sur la
recommandation « prévenir l'auteur et signaler au commercial, sans masquer ni bloquer ».

L'auteur est prévenu avant l'envoi et choisit « Modifier » ou « Envoyer quand même ». Le message part tel quel, le commercial
reçoit le signalement et le classe. Rien n'est masqué ni bloqué, aucune sanction n'est automatique, le destinataire n'est pas
prévenu. La règle vaut aussi pour les messages des agents et dans les apartés. Pièces jointes : D112.

**Confirme** : D46 (INFLUXX n'affiche jamais lui-même l'e-mail ni le téléphone de l'autre partie).

**Conséquences** : `12` RG42 à RG50 et RG139, confirmées ; Q2 close. Reste *(proposé)* : le site et les comptes connus de la marque
de la conversation ne sont pas des coordonnées (`12` RG47).

## D31 — Sans objet (suite donnée par les utilisateurs)

**Sujet** : *Sans objet.* La déclaration de la suite donnée par les utilisateurs est remplacée par la saisie de l'issue par le commercial (arbitrage A8)

**Arbitre** : —

**Statut** : **Close (2026-09-18)**

**Échéance** : —

## D32 — Portée de la clause de non-contournement pendant le pilote

**Sujet** : Portée de la clause de non-contournement pendant le pilote

**Arbitre** : **Fondateur**

**Statut** : **Tranchée (2026-09-18, A5)** : clause posée dès les premières CGU, **usage suspendu pendant le pilote** par un moratoire daté, révocable et conditionné à la déclaration de l'affaire. Rédaction à valider par un juriste

**Échéance** : —

## D33 — Périmètre de la synchronisation vers Apollo

**Sujet** : Périmètre de la synchronisation vers Apollo : tous les inscrits ou annonceurs + créateurs professionnels seulement

**Arbitre** : `expert-conformite-rgpd` (**veto**) + Fondateur

**Statut** : **Ouverte.** Orientation du fondateur (A7, 2026-09-18) : **tous les inscrits**, particuliers compris — **prise contre la recommandation**. Veto maintenu, **validation d'un juriste obligatoire avant la mise en ligne du Lot 1**. Périmètre lu en configuration, valeur d'attente conservatrice. **Pays (fondateur, 2026-10-19, contre le veto, qui reste opposable à l'entrée en `production`, D71)** : prospection Apollo ouverte **dans tous les pays par défaut**, `staging` et production ; un administrateur peut **exclure** des pays (`apollo_excluded_countries`, vide par défaut, migration 0141, motif `country_excluded`). La base légale (`apollo_legal_basis`, défaut `consentement_requis`) et le périmètre restent inchangés

**Échéance** : Lot 1

## D34 — Badge « Vérifié » : libellé, niveaux, péremption

**Sujet** : Libellé, niveaux et péremption du badge « Vérifié » — ce qu'il affirme et ce qu'il n'affirme pas (**il ne garantit ni l'authenticité des abonnés, ni la performance**)

**Arbitre** : `product-owner` + `expert-conformite-rgpd`

**Statut** : Ouverte. **Hypothèse de `staging` validée par le fondateur le 2026-11-01** (découpage du Lot 2, `jalons/lot2-plan.md`) : libellés de `08` RG10 ; péremption de 90 jours pour « Audience vérifiée », aucune péremption calendaire pour « Compte vérifié », 12 mois pour « Marque vérifiée » (`06` RG54), toutes en table ; la relecture des libellés par un juriste est une porte de `production`

**Échéance** : Lot 2 (hypothèse) ; avant `production` (libellés relus)

## D35 — Saisie libre d'adresses pour les e-mails du backoffice

**Sujet** : Plafonds et conditions de la saisie libre d'adresses pour les e-mails du backoffice ; définition d'« adresse professionnelle » ; rôle habilité

**Arbitre** : `expert-conformite-rgpd` (**veto**) + Fondateur

**Statut** : Ouverte

**Échéance** : Lot 5

## D36 — Langue du backoffice

**Sujet** : Langue du backoffice (français confirmé ou bilingue)

**Arbitre** : Fondateur

**Statut** : Ouverte

**Échéance** : Lot 5

## D37 — Méthode d'authentification

**Sujet** : Méthode d'authentification

**Arbitre** : `architecte` + `expert-cybersecurite` + `expert-ux`

**Statut** : **Tranchée (2026-09-18)** : membres = **code à 6 chiffres par e-mail, sans mot de passe** ; backoffice = mot de passe + **TOTP obligatoire** ; pas de connexion Google / Instagram / TikTok au MVP. **Validée sous conditions par `expert-cybersecurite`**, avec **clause de caducité** : l'absence de second facteur côté membres n'est acceptable que parce qu'un compte ne contient aucune coordonnée bancaire au MVP — **dès que l'encaissement entre dans l'application (V2), un second facteur devient obligatoire**

**Échéance** : —

## D38 — Masse critique de profils publiés avant d'ouvrir la recherche libre aux marques

**Sujet** : Masse critique de profils publiés avant d'ouvrir la recherche libre aux marques (une recherche vide est pire que pas de recherche)

**Arbitre** : `chef-de-projet` + Fondateur

**Statut** : **Tranchée le 2026-11-20** (fondateur, « oui aux 4 questions » de l'annexe de L3G, question 2) : ouverture **globale** (pas par thématique) ; seuils de départ **30 profils publiés** et **5 par thématique principale**, tenus en table (`search.search_settings`, clé `critical_mass_thresholds`) ; leur atteinte lève une alerte (AL65, `0331`), jamais l'ouverture ; l'ouverture (`is_open_to_advertisers`) reste la décision d'un admin sous contrôle d'un pair (D84, `0332`) ; interrupteur fermé sur `staging` et en production d'ici là. Réalisée au L3G ; lu sur `staging` le 2026-11-21 (interrupteur faux)

**Échéance** : —

## D39 — SLA de la file de validation

**Sujet** : SLA de la file de validation

**Arbitre** : **Fondateur** + `product-owner`

**Statut** : **Tranchée (2026-09-18)** : **1 jour ouvré** pour traiter une demande de contact ou une candidature. Délai affiché aux deux parties, alerte interne au bout de quelques heures, escalade au-delà. Le respect du délai est un indicateur suivi : un délai affiché puis non tenu abîme plus la confiance qu'un délai plus long tenu

**Échéance** : —

## D40 — Masquage symétrique des coordonnées côté marque

**Sujet** : Masquage symétrique des coordonnées côté marque

**Arbitre** : Fondateur + `expert-ux` + `expert-conformite-rgpd`

**Statut** : **Tranchée (2026-09-18), précisée le 2026-09-24 (D46)** : **oui, masquage symétrique**. Nom, logo, site et secteur de la marque restent publics ; le **prénom** de l'interlocuteur n'est révélé qu'à l'ouverture de la mise en relation ; son **e-mail, son téléphone et sa page de contact ne sont jamais montrés aux membres** (D46). Sans cela, un créateur contacte la marque en direct et le commercial est contourné dans l'autre sens

**Amendement (2026-11-30, D87 RU-23, D93)** : le **site web** de la marque n'est plus public : donnée interne (agents, Apollo), absente de toute réponse servie au créateur (`06` RG15, RG17, RG74 ; `09` RG98). Nom, logo et secteur restent publics

**Échéance** : —

## D41 — Un compte peut-il être à la fois annonceur et créateur ?

**Sujet** : Un compte peut-il être à la fois annonceur et créateur ?

**Arbitre** : Fondateur + `product-owner`

**Statut** : **Tranchée (2026-09-18)** : **un rôle par compte au MVP**, parcours nets et anonymisation garantie ; mais **le modèle de données prévoit dès le Lot 0 la liaison compte ↔ rôles**, pour que l'ouverture ultérieure ne coûte qu'un écran au lieu d'une migration sur des données en production

**Échéance** : —

## D42 — Renouvellement d'une collaboration

**Sujet** : **Renouvellement d'une collaboration** entre deux parties déjà mises en relation sur une même campagne

**Arbitre** : Fondateur + `chef-de-projet` + `product-owner` (avis `expert-matching`)

**Statut** : **Tranchée (2026-09-24)** : renouvellement possible **uniquement par proposition INFLUXX**, une fois l'affaire précédente terminée, avec un **lien vers la mise en relation d'origine** ; la créance (D29) reste rattachée à la première révélation. Définition exacte de « terminée » (perdue, annulée ou soldée) et champ de lien dans le modèle : `product-owner` + `expert-database`

**Échéance** : —

## D43 — Chemin d'envoi du code de connexion

**Sujet** : **Chemin d'envoi du code de connexion** (e-mail transactionnel critique, priorité P0) : appel synchrone, file dédiée ou file partagée

**Arbitre** : `architecte` (avis `expert-cybersecurite`, veto)

**Statut** : **Tranchée (2026-09-19)** : **envoi synchrone dans la requête, par `apps/api`** (pas par Supabase Auth, dont le Send Email Hook exigerait d'exposer publiquement l'API) ; délais bornés, **une seule tentative sans réessai**, **plancher de réponse constant de 1 s** et `200` uniforme pour ne pas révéler l'existence d'un compte ; `leads.transactional_sends` est **un journal, jamais une file** ; `P1` et `P2` restent dans `outbox_events`. Contrat d'implémentation : `docs/mvp/02-architecture-3-espaces.md` §18.10. **Limite assumée : pas d'expéditeur de secours, une panne durable de Brevo empêche toute connexion de membre** (`docs/mvp/16-backoffice-emails-brevo.md` Q8, décision de risque du fondateur)

**Échéance** : —

## D44 — Statut du code existant

**Sujet** : **Statut du code existant**

**Arbitre** : **Fondateur**

**Statut** : **Tranchée (2026-09-24)** : tout le code, **sauf la landing page**, est une **maquette de démonstration jetable**, destinée à faire valider la vision du MVP par des partenaires ; jamais mise en production, jamais reprise. Le produit réel repart du Lot 0 de `docs/mvp/00-cadrage-mvp-v2.md`. Voir §16

**Échéance** : —

## D45 — Moment de la révélation d'identité

**Sujet** : **Moment de la révélation d'identité**

**Arbitre** : **Fondateur**

**Statut** : **Tranchée (2026-09-24) : double acceptation.** Le commercial valide, puis chaque partie accepte à l'écran ; les identités sont révélées **à la seconde acceptation**, simultanément. Sans réponse sous 7 jours : clôture sans suite, rien n'est révélé. `13` et `01` font foi ; `00` §4.2 et D16 sont alignés

**Échéance** : —

## D46 — Coordonnées de contact après l'ouverture

**Sujet** : **Coordonnées de contact après l'ouverture (portée de D40)**

**Arbitre** : **Fondateur** (+ `expert-conformite-rgpd`)

**Statut** : **Tranchée (2026-09-24) : l'identité, jamais les coordonnées.** À l'ouverture, la marque voit les pseudos et réseaux du créateur ; le créateur voit le nom de la marque, le prénom et la fonction de l'interlocuteur. **L'e-mail, le téléphone et la page de contact ne sont jamais montrés aux membres**, dans aucun sens : le commercial envoie lui-même le contrat. `12` RG29 fait foi ; `06` RG35 à RG42, `13` RG76, `11` et `04` sont alignés (restriction du droit de lecture à signaler à `expert-database`)

**Échéance** : —

## D47 — Apartés privés commercial ↔ une seule partie dans une conversation

**Sujet** : **Apartés privés commercial ↔ une seule partie** dans une conversation

**Arbitre** : **Fondateur** + `expert-conformite-rgpd` (veto) + `product-owner`

**Statut** : **Tranchée (2026-09-24) : conservés, et annoncés.** Le commercial peut échanger en privé avec la marque seule ou avec le créateur seul ; les CGU, la politique de confidentialité et l'écran d'information avant le premier message le disent aux deux parties. **Précisée le 2026-09-24 : un membre peut aussi ouvrir lui-même l'aparté** (l'onglet « Vous et INFLUXX » est toujours présent pour les deux parties, ce qui ne révèle l'existence d'aucun aparté donné), et **un aparté est lu par tous les agents participants**, chaque lecture journalisée. Spécification écrite le 2026-09-24 : `12` §K (RG113 à RG146), **soumise au veto d'`expert-conformite-rgpd`** (information, confidentialité, droit d'accès) ; interface : `20` §7 ; **modèle de données : `04` §5.7.1**, droits : `03` C(23) à C(27). **Arbitrages du fondateur du 2026-09-24 sur le modèle** : cloisonnement **par règle d'accès à canal constant, doublée d'une contrainte en base** (et non par tables séparées) ; un signalement visant un message de l'**administrateur unique** reste en file sans instructeur, avec une alerte sans détail, jusqu'à l'arrivée d'un second administrateur. Reste l'avis d'`expert-cybersecurite` sur les deux fonctions privilégiées ajoutées (`04` §5.7.1 A2). **Confidentialité de l'aparté vis-à-vis de l'autre partie tranchée le 2026-09-24 (`12` Q12) : confidentiel par défaut.** Le commercial fait ses propres propositions (« INFLUXX propose 1 200 EUR ») mais ne rapporte jamais à l'autre partie ce qu'une partie lui a confié sans son accord (`12` RG122). Reste la rédaction de cet engagement dans les CGU, validée par un juriste, avant le Lot 1

**Échéance** : —

## D48 — Discours public pendant le MVP

**Sujet** : **Discours public pendant le MVP**

**Arbitre** : **Fondateur** (+ `expert-conformite-rgpd`)

**Statut** : **Tranchée (2026-09-24) : aligner, sans taux.** La landing page est réécrite pour le MVP courté (commercial intermédiaire, contrat et paiement hors plateforme, révélation à l'ouverture) avant sa mise en ligne. **Pendant le pilote, aucun pourcentage ni aucun net estimé n'est affiché**, ni sur la landing ni dans les espaces membres : « commission INFLUXX incluse, précisée par votre commercial ». Le net créateur estimé de `07`, `11` et `13` est suspendu. Le barème de 35 % reste le barème par défaut (§3)

**Échéance** : —

## D49 — Dépassement du délai de la file de validation

**Sujet** : **Dépassement du délai de la file de validation**

**Arbitre** : `chef-de-projet` + `product-owner`, **arbitré par le fondateur**

**Statut** : **Tranchée (2026-09-24) : l'entrée reste en file** jusqu'à décision, marquée hors délai ; l'initiateur est prévenu, un administrateur est alerté à J+1 (`13` RG26, RG99). Aucune expiration au seul écoulement du délai ; le skill `intermediation-tracking` est aligné

**Échéance** : —

## D50 — Qui écrit sur une affaire

**Sujet** : **Qui écrit sur une affaire**

**Arbitre** : `expert-cybersecurite` + `chef-de-projet`, **arbitré par le fondateur**

**Statut** : **Tranchée (2026-09-24) : le commercial responsable et l'administrateur seulement** (`14` RG39). Un autre agent lit et demande la réattribution, journalisée. `03` §3.5 est à aligner par `expert-cybersecurite`

**Échéance** : —

## D51 — Qui retire un badge

**Sujet** : **Qui retire un badge**

**Arbitre** : `architecte` + `product-owner`, **arbitré par le fondateur**

**Statut** : ***Amendée par D84 (2026-11-16)** : un agent retire seul (re-authentification, motif, membre notifié, contestation) ; l'avis d'un pair est facultatif ; le mécanisme de `0231` reste en vigueur sur `staging` jusqu'au jalon DV.* **Tranchée (2026-09-24) : un agent demande, un administrateur distinct approuve** (`03` §3.2, `08` RG75) ; tant qu'une seule personne cumule les deux rôles, confirmation différée journalisée. `06` est aligné

**Échéance** : —

## D52 — Suivi de l'exécution après signature

**Sujet** : **Suivi de l'exécution après signature**

**Arbitre** : `chef-de-projet` + `product-owner` + `expert-paiement-facturation`, **arbitré par le fondateur**

**Statut** : **Tranchée (2026-09-24) : suivi léger par le commercial.** Dans la fiche d'affaire, le commercial saisit la date de publication prévue et réelle, le lien de publication et la validation par la marque (déclarée par lui) ; un **qualificatif « livraison »** (attendue · publiée · validée · en retard), cumulable avec l'état comme `stalled` et `disputed`. Aucun écran membre. Lot 5. Cadre : additif de `14`

**Échéance** : —

## D53 — Affaires hors plateforme et relations préexistantes

**Sujet** : **Affaires conclues hors plateforme, relations préexistantes et mesure de départ du pilote**

**Arbitre** : **Fondateur** + `expert-paiement-facturation` + `expert-conformite-rgpd`

**Statut** : **Tranchée (2026-09-24) : mesure de départ + registre, aucune affaire hors plateforme.** (1) Avant le pilote, mesure de l'activité au téléphone (affaires traitées par semaine) pour disposer d'un point de comparaison ; (2) **registre des relations préexistantes**, déclarées à l'arrivée d'un client, qui matérialise la clause de sauvegarde (`01` §8.1) ; (3) les clients du réseau du fondateur entrent par invitation (D54) puis **proposition INFLUXX** ; `14` RG2bis maintenue

**Échéance** : —

## D54 — Invitation nominative par un commercial

**Sujet** : **Invitation nominative par un commercial**

**Arbitre** : `chef-de-projet` + `product-owner` + `expert-marketing`, **arbitré par le fondateur**

**Statut** : **Tranchée (2026-09-24) : lien d'invitation nominatif.** Le commercial génère une invitation pour une personne ; l'inscription reste faite par elle (CGU, consentement, attestation) ; à l'inscription, le commercial devient son **commercial responsable** et la source « invitation » est enregistrée (D55). Aucun profil pré-rempli par un tiers. L'e-mail d'invitation suit les règles de la saisie libre (D35). Lot 1. Cadre : additif de `05`

**Échéance** : —

## D55 — Source d'acquisition à l'inscription

**Sujet** : **Source d'acquisition à l'inscription**

**Arbitre** : `expert-marketing` + `expert-conformite-rgpd`, **arbitré par le fondateur**

**Statut** : **Tranchée (2026-09-24) : UTM + question.** Enregistrement des paramètres UTM, du site d'origine et du code d'invitation **de la session d'inscription**, sans traceur de suivi entre visites, plus une question facultative « Comment avez-vous connu INFLUXX ? » (liste fermée). Transmis à Brevo comme attributs de segmentation. Lot 1. Cadre : additif de `05` ; absence de traceur à valider par `expert-conformite-rgpd`

**Échéance** : —

## D56 — Protection de la démonstration

**Sujet** : **Protection de la démonstration**

**Arbitre** : **Fondateur** + `expert-cybersecurite`

**Statut** : **Tranchée (2026-09-24) : URL protégée.** La maquette n'est montrée hors du poste local que sur une URL **protégée par un mot de passe** communiqué à chaque partenaire, avec un bandeau « Démonstration — données fictives », **non indexée**, et **jamais sur le nom de domaine de production**. Mission 6.4 de `implementation_plan.md` (branche `demo`)

**Échéance** : —

## D57 — Politique de sauvegarde du produit réel

**Sujet** : **Politique de sauvegarde du produit réel**

**Arbitre** : `architecte` + `expert-database` + `expert-conformite-rgpd`, **arbitré par le fondateur**

**Statut** : **Tranchée (2026-09-24) : perte maximale de quelques minutes.** Restauration à un instant donné (option payante de Supabase, coût à chiffrer par `architecte`) dès la mise en production, et **test de restauration régulier** (pas seulement au Lot 6). L'architecte fixe au Lot 0 la fréquence des tests et la reprise des purges RGPD après une restauration (`02` addendum du 2026-09-24)

**Échéance** : —

## D58 — Vue mobile du backoffice

**Sujet** : **Vue mobile du backoffice**

**Arbitre** : **Fondateur** + `architecte` + `expert-cybersecurite`

**Statut** : **Tranchée (2026-09-24) : oui, limitée à deux gestes** — lire et répondre dans une conversation dont l'agent est participant ; prendre en charge, valider ou refuser une entrée de la file. Le reste du backoffice reste un poste de travail (`17b` M4). Mêmes garanties qu'au bureau (D12, D37 : hôte distinct, second facteur, session courte) ; conditions de session sur téléphone à fixer par `architecte` + `expert-cybersecurite`, écrans en additif de `17b` par `expert-ux` (`20` Q3)

**Échéance** : Conditions avant le Lot 4

**Complétée (L4K, 2026-12-29, P13 close ; `archives/jalons/l4k/modele.md` §1 ; avis `expert-cybersecurite` favorable)** : conditions sur téléphone : celles du poste de travail, tenues par le serveur pour toute session : hôte distinct, second facteur, 8 h au plus, 30 min d'inactivité, réauthentification de moins de 5 min avant toute révélation et toute action sensible. Le serveur ne reconnaît pas l'appareil ; la vue téléphone n'est pas une mesure de sécurité. Aucun code de session n'a été nécessaire. Vues : `17b` §1.7 (quatre chemins, trois gestes de la file, deux gestes du fil).

## D59 — Direction visuelle de la landing

**Sujet** : **Direction visuelle de la landing**

**Arbitre** : **Fondateur** (+ `expert-ux`)

**Statut** : **Tranchée (2026-09-24) : carte métallisée premium conservée**, avec un **budget d'effets** : un seul effet spectaculaire par écran visible. Revue visuelle de la page rendue par `expert-ux` pour appliquer ce budget (`20` Q4)

**Échéance** : Revue avant la mise en ligne du Lot 1

## D60 — Surveillance de production

**Sujet** : **Surveillance de production : journaux, erreurs, lenteurs et pics d'appels**

**Arbitre** : **Fondateur** ; conception `architecte` + `integrateur`, avis `expert-cybersecurite` et `expert-conformite-rgpd` (**veto**)

**Statut** : **Tranchée (2026-09-24) : tout en interne**, aucun outil de surveillance externe (Sentry et sonde externe écartés). Journaux `pino` dans Railway ; erreurs serveur et navigateur (espaces membres et backoffice, **jamais la landing**) regroupées dans un schéma `ops` de notre base ; temps de réponse et volume d'appels agrégés chaque minute par route ; **sonde interne** (le worker vérifie le site chaque minute, l'API surveille le worker) ; alertes par e-mail et écran « Santé technique » au backoffice. **Risque accepté** : une panne complète de Railway n'est signalée par personne chez INFLUXX (parade : notifications des pages d'état des prestataires). **Rodage de 30 jours** après chaque mise en ligne. Interdits : corps de requêtes, messages, e-mails, codes, jetons, **enregistrement de session**. Restent ouverts : destinataires des alertes la nuit et le week-end, offre Railway Pro, rodage. Détail : `02` §20

**Échéance** : Collecte au Lot 0 ; alertes, sonde et écran actifs avant la mise en ligne du Lot 1

## D61 — Métriques prioritaires des créateurs

**Sujet** : **Métriques prioritaires des créateurs**

**Arbitre** : **Fondateur** ; définitions et bornes : `expert-matching` + `product-owner`

**Statut** : **Tranchée (2026-09-25)** : pour chaque réseau d'un créateur, INFLUXX suit **en priorité** trois chiffres : la **taille de la communauté** (nombre d'abonnés), le **rythme de publication** (publications des 30 derniers jours) et le **nombre moyen de commentaires par publication** (12 dernières publications, hors jeux-concours). Ils sont **obligatoires** sur chaque ligne de réseau *(amendé le 2026-11-01, `07` Q15 : seul le nombre d'abonnés du compte principal est obligatoire, le reste est facultatif)*, **affichés en tête de ligne** (en tranches avant l'ouverture de la mise en relation, en valeur exacte après), **constatés par l'agent** lors de la vérification d'audience et **historisés** pour suivre leur évolution. Le taux d'engagement et la portée deviennent des indicateurs **secondaires**. Règles : `07` §E bis (RG113 à RG119), `08` RG38bis, `10` F24 et F25 ; modèle de données : `04` §12.12. **Tranché le 2026-11-01 (fondateur)** : seuls les abonnés du compte principal sont obligatoires (`07` Q15, RG113) ; définitions et bornes de départ de RG114 et RG115, référentiel global (`07` Q16) ; les trois chiffres constatés pour « Audience vérifiée » (`07` Q17) ; historique conservé tant que le compte existe (`07` Q18). **Restaient ouverts avant cet arbitrage** : définitions et bornes des tranches (`07` Q16), constat sur le profil public et charge de l'agent (`07` Q17, `17b` geste 5a), conservation de l'historique (`07` Q18, veto `expert-conformite-rgpd`), entrée des deux nouveaux filtres dans le socle de la recherche (`10` Q13)

**Échéance** : Q15 et Q16 avant le Lot 2

## D63 — Consentement à l'enregistrement dans Brevo et Apollo obligatoire à l'inscription

**Sujet** : **Consentement à l'enregistrement dans Brevo et Apollo obligatoire à l'inscription**

**Arbitre** : **Fondateur** ; `expert-conformite-rgpd` (**veto**)

**Statut** : **Tranchée par le fondateur (2026-09-25), contre la recommandation** : sans consentement, **aucun compte n'est créé**. Chaque inscription devient un contact Brevo (sous 1 h) et, quand la configuration l'autorise, un contact Apollo (sous 24 h). Abroge `05` RG30 (« refuser n'empêche jamais de créer un compte »). **Risque inscrit, non levé** : un consentement conditionnant l'accès au service risque de ne pas être « libre » au sens du RGPD (art. 7 §4) et d'être invalide — ce qui priverait alors l'envoi Brevo et Apollo de toute base légale. Le retrait ultérieur du consentement reste possible à tout moment et ne supprime pas le compte (`05` RG34, RG94). **Validation d'un juriste obligatoire avant la mise en ligne du Lot 1**, comme D33

**Échéance** : Avant la mise en ligne du Lot 1

## D62 — Clés Brevo et Apollo sur le poste de développement

**Sujet** : **Clés Brevo et Apollo sur le poste de développement**

**Arbitre** : **Fondateur** ; conditions relues par `expert-cybersecurite`

**Statut** : ***Amendée par D70 (2026-10-18)** : le fichier local porte désormais les valeurs de `staging`, et les « comptes de test » sont ceux de `staging` ; les conditions ci-dessous ne valent plus que pour la pile locale et la CI.* **Tranchée (2026-09-25) : comptes de test dédiés.** Un poste local peut porter les clés de **comptes Brevo et Apollo.io de test**, ouverts spécialement et distincts des comptes de production, dans `apps/api/.env.local` (ignoré par Git ; pas `.env`, que la maquette charge). Les clés de production restent en production seule. Conditions cumulatives : aucune donnée réelle dans les comptes de test ; Brevo jamais en `live` (`redirect` vers les adresses internes au plus) et sans aucun des trois sous-domaines d'envoi de production ; Apollo sans boîte d'envoi ni séquence active, `live` seulement avec la liste blanche ; ces clés n'entrent ni en CI ni dans Railway, les tests automatisés restent sur la doublure. `staging` n'est pas concerné. Règles : `16` RG115 et RG148, skill `env-secrets` règle 6

**Échéance** : Conditions à relire par `expert-cybersecurite` avant le Lot 0

## D64 — Socle technique du jalon J1

**Sujet** : **Socle technique du jalon J1** : exécution de `apps/api`, dépendances, passe-plat

**Arbitre** : `architecte` (avis `expert-cybersecurite` sur le passe-plat)

**Statut** : **Tranchée (2026-09-25)** : `apps/api` **sans étape de construction** (effacement des types par Node, **Node ≥ 24.12 en production**) ; versions exactes fixées (Fastify 5.12.5, zod 4.6.5, pino 10.3.1, Drizzle 0.45.3, postgres 3.4.9, ~~supabase-js 2.117.1~~ **auth-js 2.117.2** (révisé au J3, `21` J3-B), **Next.js 16.3.6 pour les deux fronts**, correctif de sécurité) ; `tsup`, `fastify-type-provider-zod` et `pino-pretty` écartés ; **un secret interne par front**, liant `/v1/bo/…` au backoffice ; **G5 levée au J1** avec sa garde de remplacement (EC-13). Détail : `21` §4, J1-A à J1-I ; écarts ouverts EC-19 à EC-24

**Échéance** : Le secret par front est soumis à `expert-cybersecurite` à sa revue de fin de J2

## D65 — Connexion OAuth YouTube et trajectoire de remplacement des challenges de bio

**Sujet** : **Connexion OAuth YouTube et trajectoire de remplacement des challenges de bio**

**Arbitre** : **Fondateur** ; cadrage technique : `architecte` + `product-owner`

**Statut** : **Tranchée (2026-09-30) : OAuth YouTube en fin de MVP.** Pour la vérification de compte (propriété de chaîne et relevé de métriques), l'intégration OAuth directe est ajoutée en **fin de MVP pour YouTube** (Google OAuth 2.0 / YouTube API). Pour les autres réseaux (Instagram, TikTok, etc.), le **challenge de bio temporaire** (code public constaté par un agent, `08` RG21 à RG30) est la méthode de départ au lancement, et a vocation à être **progressivement remplacé par du OAuth** au fil des agréments API. Cadre : `00` §6.2 et §8, `08` §C et Hors périmètre, `07` Hors périmètre, `21` §7

**Échéance** : Fin du MVP (Lot 6 / transition V2)

## D66 — Reprise du parcours d'inscription après rechargement ou changement de langue

**Sujet** : **Reprise du parcours d'inscription après rechargement ou changement de langue** (`05` RG111, `17` §3 « Changement de langue », RG130) — issu du J5 commit 5

**Arbitre** : `architecte` (avis `expert-cybersecurite` à la revue de fin de J5)

**Statut** : **Tranchée (2026-10-08) : aucun stockage nouveau, deux mécanismes.** *Contexte* : le commit 5 renvoie à l'écran 1 sur rechargement ou changement de langue aux écrans 2-3, faute de stockage navigateur (02 §13.2, D37, garde ESLint/test). *Options* : (a) brouillon de parcours en base côté `apps/api` — écarté : nouvelle donnée personnelle de non-inscrits (nom, société), purge, RLS, durée de conservation, pour un gain marginal ; (b) exception `sessionStorage` — écartée : brèche dans une garde transverse, lisible par tout script de la page, survit sur poste partagé, précédent ; (c) **retenue** : l'état du parcours est déjà détenu côté serveur dans les deux jetons signés `httpOnly` existants (connexion 15 min : adresse, phrase ; inscription 30 min : adresse vérifiée). *Décision* : **(1) rechargement** — `GET /v1/auth/journey` (sans base, sans GoTrue, `no-store`) lit ces cookies et rend l'étape (`none` · `code` avec adresse, phrase, délai de renvoi restant · `details` avec adresse) ; la porte vient de l'URL, jamais du jeton ; les champs saisis à l'écran 3 **ne sont pas conservés** au rechargement (RG111 exige le profil et l'étape, pas la saisie : précision, pas amendement) ; `POST /v1/auth/journey/reset` efface les deux cookies quand la personne change d'adresse ou recommence. **(2) changement de langue** — navigation client : l'état complet (étape, porte, adresse, phrase, saisie de l'écran 3) passe par une variable de module **en mémoire** du front, consommée au remontage dans l'autre langue ; jamais de stockage. L'URL est resynchronisée sur la porte choisie (`history.replaceState`). *Conséquences* : 2 routes, 1 schéma de contrat, aucun schéma SQL ; l'adresse revient au navigateur de son propriétaire pendant la vie du jeton. *Réversible* : suppression des deux routes et du module. Détail : `archives/jalons/j5-fiche.md` « Issu du commit 5 »

**Échéance** : J5, avant la clôture

## D67 — Une configuration de synchronisation manquante est un incident

**Sujet** : **Une configuration de synchronisation manquante est un incident, jamais un cas normal** (listes et modèles Brevo, réglages Apollo, clé absente en production) — issu du constat `staging` du 2026-10-17

**Arbitre** : `architecte` ; avis `expert-cybersecurite` (refus de démarrage, garde en base) à la revue de fin de J9

**Statut** : **Tranchée par `architecte` le 2026-10-17, avec amendements** (proposée le même jour par `expert-integrations-api`). *Arbitrages d'`architecte`* : **(i)** la remise en file automatique est une étape de la boucle E-3 `leads.drain_outbox`, sur le modèle de la reprise des orphelines (au démarrage, puis au plus une fois par minute) — ni tâche E-4, ni déclencheur sur `leads.sync_settings` : aucune entrée ni aucun motif nouveau au `03` §P7, aucun `GRANT` nouveau, et la préparation du connecteur reste **seule juge** de la validité d'un réglage (pas de seconde validation en SQL) ; une ligne repart quand la clé de réglage en cause a été modifiée **après le début de la tentative** qui a échoué, ou, pour `credentials_missing`, quand le processus a démarré après (`05` RG161) ; **(ii)** garde « jamais `NULL` » par déclencheur validée dans son principe, conception à `expert-database` ; seule une migration relue peut la lever ; **(iii)** contrat de préparation complété par l'ordre d'évaluation (`05` RG164) ; **(iv)** `credentials_missing` en production seulement validé — en pratique Apollo seul, Brevo exigeant déjà clé et expéditeur au démarrage en production ; **(v)** journal `settings.changed` écrit par un déclencheur sur `leads.sync_settings`, quel que soit le chemin (écran ou SQL) ; écran `admin` des identifiants Brevo non exigé, renvoyé au Lot 5 comme option ; **(vi)** points de revue `expert-cybersecurite` listés dans `05` additif D67, « À relire ». *Constat* : liste Brevo `NULL` (valeur de départ de `0103`) ⇒ `skipped` `list_not_configured`, évalué avant le `dry_run`, rangé en « cas normal » non rejouable (`sync-causes.ts`, `actions-routes.ts`) : en production, chaque inscrit serait perdu pour le CRM sans alerte. *Options* : (a) refus de démarrage seul — écarté : ces réglages vivent en base et changent à chaud ; arrêter le worker à chaud bloquerait aussi les retraits et suppressions, au délai légal ; (b) maintien en attente sans tentative — écarté : invisible dans les compteurs d'échec, retient les lignes suivantes du même compte ; (c) **retenue** : quatre pièces. **(1)** Échec de nature incident, sans réessai, alerté (AL25, `02` §20.6), compté dans RG79 et RG105, rejouable, **remis en file automatiquement** dans les 15 min suivant la correction, même clé d'idempotence (`05` RG160, RG161). **(2)** Refus de démarrage du worker **en production** limité aux réglages indispensables à tout inscrit et non modifiables par écran : listes des deux rôles, deux modèles de bienvenue, `retry_schedule`, `rate_limits`, réglages Apollo lisibles si une clé Apollo est présente (`05` RG162, `02` §12.5). **(3)** Un identifiant Brevo renseigné ne redevient jamais `NULL`, contrôle en base (`05` RG163). **(4)** En `dry_run`, la trace `would_send` précède le verdict ; `staging` porte les identifiants du compte Brevo de test (`05` RG164). *Structurante* (pas un `EC-*`) : elle change la sémantique « ignoré / échec » que lisent le backoffice, les alertes et l'objectif de 99 %, et ajoute une condition de démarrage en production. **Inchangés** : `no_consent` (RG80, RG103), RG84, les verrous de `02` §12.4, D33, D63. *Réversible* : retour des codes en `skipped`, retrait du contrôle de démarrage et des deux déclencheurs (une migration). *Arbitrages `chef-de-projet` du 2026-10-17* : bienvenue rattrapée sans âge limite (sous RG161) ; aucun écran `admin` des identifiants au MVP, variables du `worker` (D68) ou SQL (RG163). Règles : `05` additif D67 (RG160 à RG164, CA82 à CA88), `16` RG161, `15` AL25, `18` TM1.11 à TM1.16

**Échéance** : Avant la mise en production du Lot 1 (`21` §5.8)

## D68 — Identifiants Brevo par variables d'environnement

**Sujet** : **Identifiants Brevo (listes et modèles) fournis par variables d'environnement du worker** — issu de la configuration du poste du fondateur, 2026-10-17

**Arbitre** : **Fondateur**

**Statut** : **Tranchée par le fondateur le 2026-10-17 (option 1 : l'environnement alimente la base) ; amendée par D69 le 2026-10-18 : listes seulement, plus aucun modèle.** *Contexte* : les identifiants des listes et des modèles Brevo ne se posaient que par SQL dans `leads.sync_settings` (`0103`, EC-8, runbook `staging` étape 5) ; le fondateur exige de les configurer comme le reste, par variables d'environnement. *Options* : (1) **retenue** : les variables alimentent la base au démarrage du worker, la base reste la source de vérité lue à chaque consommation (`05` RG37) ; (2) variables seules, table ignorée — écartée : reprise de `0103`, des contrôles de D67 et des tests, redéploiement à chaque changement. *Décision* : cinq variables **facultatives, `worker` seul** : `BREVO_LIST_ID_ADVERTISERS`, `BREVO_LIST_ID_CREATORS` (→ `brevo_list_ids`), `BREVO_TEMPLATE_ID_WELCOME_ADVERTISER`, `BREVO_TEMPLATE_ID_WELCOME_CREATOR`, `BREVO_TEMPLATE_ID_EMAIL_CHANGED_NOTICE` (→ `brevo_template_ids`) ; entier positif, contrôlé au démarrage (refus nommant la variable, jamais la valeur). Au démarrage, avant la première boucle E-3 et sous son motif `leads.drain_outbox` (aucun motif nouveau au `03` §P7), le worker appelle `leads.apply_brevo_ids_from_environment(jsonb, jsonb)` (`0139`, `SECURITY DEFINER`, propriétaire `influx_leads_definer`, `EXECUTE` à `influx_worker` seul) : seules les sous-clés **fournies** sont fusionnées, liste fermée, jamais de `NULL` (une variable absente ne touche pas la base, cohérent avec `05` RG163) ; une clé modifiée écrit `settings.changed` {key, from, to, reason_code `environment`} sur le sujet de EC-J8-28, `updated_by_account_id` remis à `NULL` ; une valeur identique n'écrit rien. Un échec (valeur refusée, base injoignable) **arrête le worker** (sortie 1, redémarrage par Railway) : il ne tourne jamais avec une base qui contredit son environnement. *Précédence* : une variable renseignée l'emporte à chaque démarrage sur une valeur posée par SQL ; pour changer un identifiant à chaud, on modifie la variable (redémarrage) ou on la retire et on passe par SQL. *Nouveau droit* : `influx_leads_definer` reçoit `UPDATE (value, updated_by_account_id)` sur `leads.sync_settings`, borné par politique aux deux clés Brevo. *Articulation D67* : le contrôle de démarrage RG162 s'évalue **après** cette étape ; quand le déclencheur de journal de D67 (v) sera livré, la fonction cesse d'écrire elle-même `settings.changed` (pas de double ligne). *Réversible* : retrait des variables et de l'étape, une migration (`drop function`, retrait du droit et de la politique). Revue `expert-cybersecurite` groupée en fin de J9

**Échéance** : J9

## D69 — Tous les e-mails de la file sont rédigés par INFLUXX

**Sujet** : **Tous les e-mails de la file sont rédigés par INFLUXX, Brevo n'assure que le transport** (bienvenue annonceur et créateur, avis de changement d'adresse) — issu de la configuration du poste du fondateur, 2026-10-18

**Arbitre** : **Fondateur**

**Statut** : **Tranchée par le fondateur le 2026-10-18.** *Contexte* : `16` RG67 place déjà le texte des e-mails transactionnels dans les fichiers de traduction d'INFLUXX ; EC-8 avait pris le raccourci de modèles Brevo référencés par identifiant pour `account.welcome_advertiser`, `account.welcome_creator` et `auth.email_changed_notice`, alors que `auth.new_device`, `privacy.request_received` (`0128`) et `privacy.export_ready` étaient déjà rédigés par INFLUXX. Le fondateur refuse les modèles Brevo. *Décision* : **(1)** les trois e-mails sont rédigés par le worker à partir de `apps/api/src/locales/{fr,en}/email.json` (sujet, HTML, texte brut ; corps `POST /smtp/email` sans `templateId` ni `params`), un texte par rôle pour la bienvenue (`05` RG86 : aucun contenu promotionnel, ni montant ni pourcentage, D48), un texte par côté pour l'avis (`previous` / `current`, aucun ne nomme l'autre adresse) ; **(2)** **aucun lien** (choix du fondateur) : le contrôle de sortie de RG158 s'applique à tous les e-mails rédigés par INFLUXX ; **(3)** `0140` vide `brevo_template_ids` (`{}`, la clé reste dans la liste fermée, plus rien ne la lit) ; une ligne de code inconnu échoue `template_not_supported` ; une fois par compte (RG76, RG90) et idempotence inchangées ; **(4)** **D68 amendée** : la fonction ne reçoit plus que les listes (`apply_brevo_ids_from_environment(jsonb)`), les variables `BREVO_TEMPLATE_ID_*` sont **refusées au démarrage** (« no longer read »), jamais ignorées ; `BREVO_LIST_ID_ADVERTISERS` et `BREVO_LIST_ID_CREATORS` restent. *Articulation D67* (documents en cours) : le contrôle de démarrage RG162 et RG164 ne peuvent plus exiger « deux modèles de bienvenue » ; seules les listes restent des réglages Brevo indispensables. À répercuter dans `05` additif D67, `02` §12.5, `21` §5.8 et le runbook `staging` étape 5. *Textes* : rédigés par l'agent, **relecture du fondateur requise** avant la production (D48). *Réversible* : une migration remet les clés, le connecteur retrouve la voie par modèle (historique `git`). Revue `expert-cybersecurite` groupée en fin de J9

**Échéance** : J9

## D70 — staging iso-production

**Sujet** : **`staging` se comporte exactement comme la production, et les agents IA l'exploitent seuls** (envois réels, listes Brevo, contacts Apollo ; déploiement et configuration Railway et Supabase ; `.env.local` = valeurs de `staging`) — demande du fondateur, 2026-10-18

**Arbitre** : **Fondateur** ; mécanisme : `architecte` ; conditions relues par `expert-cybersecurite` (revue groupée de fin de chantier) ; `expert-conformite-rgpd` à la revue du Lot 6

**Statut** : **Tranchée par le fondateur le 2026-10-18, contre la recommandation de `03` §6.8** (verrous 2 et 3, « aucune clé Apollo en `staging` »). **(1) Iso-production.** `staging` envoie réellement (code de connexion, bienvenue, avis), inscrit les contacts dans les listes Brevo et crée les contacts Apollo **comme la production** : `BREVO_MODE=live` (`api` et `worker`), `SYNC_MODE=live`, sans redirection ni liste blanche, mêmes exigences de démarrage que la production (webhook Brevo, exécution « mes données », purge GoTrue, contrôle D67 RG162) et mêmes réglages `leads.sync_settings` que ceux prévus pour la production. **Seules différences admises (liste fermée)** : la valeur d'`INFLUX_ENV` ; des comptes et des clés propres à `staging` (Supabase, Brevo, Apollo, Railway) ; un domaine d'envoi propre à `staging`, **jamais** les trois sous-domaines de production (`16` RG9) ; `noindex` et bandeau d'environnement (`16` RG118) ; le marqueur `influx_staging` et les scripts de démonstration ; des données synthétiques ou de testeurs internes. Toute autre différence est un défaut. **(2) Verrous** (`02` §12.4, `03` §6.8) : verrou 1 **maintenu** (une clé de production n'existe qu'en production) ; verrous 2 et 3 **levés pour `staging`**, conservés pour la pile locale, la CI et les tests de bout en bout (doublure ; `16` RG148 et `21` §0 règle 4 inchangées : aucun test automatisé n'appelle un service réel) ; verrou 4 **inchangé** (aucune donnée de production dans `staging`). Un envoi réel depuis `staging` n'est plus un incident ; en sont un : un envoi réel depuis la pile locale ou la CI, une clé de production hors production (`16` RG120 amendée). **(3) Fichier local.** `apps/api/.env.local` (et ceux des fronts) porte les valeurs de **`staging`, et uniquement `staging`** ; tous les agents peuvent le lire et l'employer (lecture ouverte par le fondateur dans `.claude/settings.json`). Interdits : y placer une valeur de production ; recopier une valeur dans une réponse, un document, un commit, un journal ou un ticket ; le charger dans un test automatisé. `apps/api/.env.staging.local` n'existe plus. **(4) Autonomie des agents sur `staging`**, sans demander : Railway (variables, réglages, redéploiement et retour arrière, journaux), Supabase (`config push`, SQL de données et de réglages, clés du projet de `staging`), environnement GitHub `staging` (secrets et variables), comptes Brevo et Apollo de `staging` par API (listes, attributs, webhooks), comptes de démonstration et publication des documents. **Restent sur confirmation du fondateur** : toute action sur la production, **lecture comprise** ; création ou suppression d'un projet, d'un environnement ou d'un service ; remise à zéro de la base de `staging` ; DNS et domaines d'envoi. Inchangés : migrations par le seul job « Migrate staging » (`supabase db push` interdit), aucun `railway up` (traçabilité du commit déployé), production sur accord explicite (`CLAUDE.md` §7 règle 4). **(5) Mécanisme, tranché par `architecte` le 2026-10-18** (option recommandée du plan, précisée) : `INFLUX_ENV` prend trois valeurs, **sans valeur par défaut** (absente ou inconnue ⇒ refus de démarrage) : `development` (pile locale lancée par Playwright, CI, tests ; verrous 2 et 3, doublure), `staging`, `production`. **Un seul prédicat**, `isDeployedEnvironment`, dans `apps/api/src/config/`, écrit en négatif (« toute valeur autre que `development` ») : une valeur ajoutée un jour prend d'office les exigences strictes. Il remplace chacun des tests `=== "production"` des schémas de configuration d'`api` et de `worker`. **Le code métier ne lit plus l'environnement** : la configuration remet au connecteur son filtre de destinataires (liste blanche en `development`, « sans restriction » en environnement déployé ; valeur discriminée, jamais `null`), ce qui retire le test de `drain.ts`. En environnement déployé, `BREVO_TEST_RECIPIENTS` et `NON_PRODUCTION_RECIPIENT_ALLOWLIST` sont **refusées**, jamais ignorées (une variable dormante revivrait au premier changement d'`INFLUX_ENV`). **Ajout** : `INFLUX_ENV=development` est refusé au démarrage quand `RAILWAY_ENVIRONMENT_NAME` est présent (un service Railway ne se relâche pas en changeant une variable). Restent sur `production`, à dessein : la garde des scripts d'exploitation (`scripts/script-guards.ts`, qui doivent tourner sur `staging`) et `noindex` (`apps/web/next.config.ts`, différence admise). *Variantes écartées* : (i) déduire « déployé » de `RAILWAY_ENVIRONMENT_NAME` — moins de fichiers touchés, mais **ouverte en cas d'échec** : un hébergement sans cette variable ferait tourner la production en `dry_run`, muette ; (ii) garder deux valeurs, tests en `staging` — impossible sans appeler le vrai Brevo (URL officielle exigée en environnement déployé, `16` RG148) ; (iii) indicateur de test distinct d'`INFLUX_ENV` — une variable et une combinaison interdite de plus pour le même effet. Le verrou 1 n'est pas affaibli : il est d'exploitation (comptes et clés distincts, jeton Railway limité à `staging`), et aucun prédicat ne lit ni ne relâche une clé. Sites et exigences : `02` §12.4. **Risques inscrits, non levés** : (a) tant que `staging` est joignable par tous, une personne réelle peut s'y inscrire et devenir un contact des comptes Brevo et Apollo de `staging`, hors du cadre juridique de la production (D25, D33, D63) — **accès restreint refusé par le fondateur le 2026-10-18** (comptes Supabase, Brevo et Apollo de `staging` distincts de ceux de la production) : **risque accepté** ; (b) la réputation du domaine d'envoi de `staging`, **`influx.cadaero.ovh`** (fondateur, 2026-10-18 ; production probablement `influxx-app.com`), authentifié dans le compte Brevo de `staging` (constat par l'API le même jour, avec `cadaero.com` ; `influx` n'est sur `cadaero.com` qu'un sous-domaine de marque pour les liens de suivi, pas un domaine d'envoi) — les expéditeurs sont encore en `@cadaero.com`, à basculer sur `@influx.cadaero.ovh` avant les envois réels ; (c) **Railway héberge `staging` et la production dans un seul compte et un seul projet** : constat du 2026-10-18, la CLI du poste tourne sur la **session OAuth du compte du fondateur** (aucun `RAILWAY_TOKEN`), qui atteint aussi la production ; seules les règles de permission l'en empêchent. Un **jeton de projet limité à l'environnement `staging`** est donc exigé (`archives/jalons/d70-plan.md` P3) — **en place le même jour** (`RAILWAY_TOKEN` dans `.claude/settings.local.json`, session du fondateur retirée du poste) : la production n'est plus joignable depuis le poste. Supabase : la CLI est connectée au compte de `staging`, qui ne voit que le projet de `staging` (constat du 2026-10-18) ; aucun jeton supplémentaire. *Réversible* : variables Railway remises en `dry_run` / `disabled` et retour du commit de configuration. **Revue de fin de chantier (2026-10-19, `expert-cybersecurite`, arbitrage du fondateur)** : `INFLUX_STAGING_MIGRATION_URL` (rôle `postgres` de `staging`) **acceptée dans `apps/api/.env.local`**, par dérogation à `21` §0 et à la skill `env-secrets`, aux conditions : `staging` seulement ; consommateurs limités aux scripts opérateur de `apps/api/scripts` et `packages/test-kit/scripts`, chacun avec `refuseProduction`, `assertStagingMarker` et la cohérence du projet Supabase ; `staging:check` en lecture seule ; valeur jamais recopiée (y compris dans une erreur d'URL) ; rotation à l'ouverture de `staging` à des personnes réelles et au moindre soupçon, `DIRECT_DATABASE_URL` mis à jour en même temps. Au Lot 6bis, remplacement par un rôle `influx_staging_operator` `NOBYPASSRLS` limité aux écritures des scripts. Les processus déployés refusent la boucle locale et tout mélange de projets Supabase. Plan d'exécution : `archives/jalons/d70-plan.md`

**Échéance** : **Close (2026-10-19)**

## D71 — Revues sécurité et RGPD bloquantes sur la seule branche `production`

**Sujet** : **Revues sécurité et RGPD bloquantes sur la seule branche `production`** — demande du fondateur, 2026-10-18

**Arbitre** : **Fondateur**

**Statut** : **Tranchée par le fondateur le 2026-10-18, amendée le 2026-11-25.** Les vetos de `expert-cybersecurite` et `expert-conformite-rgpd` et le contrôle de CI I-4 (`security-reviewed:`, `03` I-4, `18` C-8) **ne bloquent plus ni le build, ni la CI, ni le déploiement de `staging`** depuis `main`. Sur `main`, l'étape « Security review markers » de `.github/workflows/ci.yml` tourne encore et signale les commits non attestés, sans faire échouer le job (`continue-on-error`). **Comportement d'origine conservé pour la branche `production`** (à créer, depuis `main`) : la CI tourne sur chaque push vers `production` et chaque Pull Request vers elle, et l'étape I-4 y est **bloquante** ; un commit non attesté ne peut donc y entrer qu'après la revue groupée et un commit d'attestation `security-reviewed: <date> covers <sha>…` poussé sur `main`. La revue globale de `expert-conformite-rgpd` (Lot 6) devient la condition d'entrée dans `production`. Inchangés : les revues groupées de fin de jalon (désormais non bloquantes sur `main`), le reste de la CI (format, types, lint, tests, migrations, parcours), la confirmation du fondateur pour toute action sur la production (`CLAUDE.md` §7 règle 4). **Branche `production` créée le 2026-10-19** depuis `main` (`888bdc6`) ; sa première CI est rouge à l'étape I-4, comme voulu. **Pas de protection de branche** : GitHub la refuse (ainsi que les *rulesets*) sur un dépôt privé sans GitHub Pro ; un push direct sur `production` reste donc possible, et le blocage tient à la CI rouge plus « Wait for CI » côté Railway. **Amendement du 2026-11-25 (fondateur) : gel d'une version par tag SemVer et promotion par Pull Request.** Toute version destinée à la production est d'abord **figée sur un commit de `main`** (CI verte, validé sur `staging`, contrôle I-4 vert depuis l'ancre) par un **tag annoté immuable `vMAJOR.MINOR.PATCH`** (`v0.4.0`, strictement croissant, créé par `pnpm release:cut -- --version=vX.Y.Z` et publié en GitHub Release par `.github/workflows/release.yml` avec la liste des migrations SQL). **`production` n'avance que par une Pull Request `release/vX.Y.Z → production` fusionnée par commit de fusion (`--no-ff`)** sur accord explicite du fondateur : le commit de fusion est neuf (Railway ne peut pas reprendre le résultat vert obtenu sur `main`), la CI de la PR exécute I-4 en mode bloquant avant la fusion, et `main` peut continuer d'avancer sans modifier le périmètre de la version figée. **Reste à faire** (confirmation du fondateur) : faire déployer l'environnement Railway de production depuis `production` avec « Wait for CI » ; GitHub Pro si une protection de branche et des tags `v*` est voulue. *Risque accepté* : `staging` peut porter un défaut de droits non encore revu

**Échéance** : À la création de `production`

## D72 — Suppression d'un compte sans approbation d'un admin

**Sujet** : **La suppression d'un compte demandée depuis l'espace membre s'exécute sans approbation d'un `admin`**, après la double validation du membre (mot à taper + code frais `account_deletion`) — demande du fondateur, 2026-10-27

**Arbitre** : **Fondateur** ; mécanisme : `architecte` (validé le 2026-10-27)

**Statut** : **Tranchée par le fondateur le 2026-10-27.** Modifie EC-14 et la décision 6 du J7 pour ce seul cas ; l'export (`access`) et un effacement reçu par un autre canal restent approuvés par un `admin`. Exécution par `identity.submit_member_erasure()` (`SECURITY DEFINER`, propriétaire `influx_identity_definer`, sans `BYPASSRLS`), contrat `erasure_authorised`, e-mail de confirmation lu via une fonction `influx_privacy_definer`. Détail : commits D72-1a à D72-3 (`21`, « Hors jalon »), points ouverts DZ ci-dessous. Revue `expert-conformite-rgpd` au Lot 6, **veto possible sur `production`** (DZ-7, D71)

**Échéance** : Avant `production` (Lot 6)

## D73 — Charte KEO Emerald

**Sujet** : **Charte « KEO Emerald » pour les espaces membres marque et créateur et pour le backoffice**, responsive (mobile et poste de travail), navigation en colonne à gauche sur poste de travail (référence de comportement : Railway) — choix du fondateur parmi quatre propositions (`design-proposals/`), 2026-10-28

**Arbitre** : **Fondateur** ; correspondance des tokens et gabarits : `expert-ux` ; mécanique : `architecte` ; tests : `testeur`

**Statut** : **Tranchée par le fondateur le 2026-10-28.** Proposition 4 (`design-proposals/proposition-4-keo-emerald.html`, valeurs `keo-emerald.css`) retenue. **Amende D6** pour ces surfaces : vert de marque et d'action `#1dd68a`, fond `#0a0b0a`, surfaces graduées, Manrope (titres, chiffres) et Source Sans 3 (corps) auto-hébergées, rayon de carte 16 px, boutons en pilule. **Frontière** (arbitrage `chef-de-projet`, `02` §21.2) : KEO pour le parcours d'inscription et de connexion, les accueils, « Mon compte », les écrans des Lots 2 à 5 et le backoffice entier ; **la vitrine (landing, pages légales publiques, 404 de niveau `[locale]`, bandeau cookies) garde D6 et D59** (sauf le vert de marque, unique depuis F2). **Invariants maintenus** : succès distinct du vert de marque (`CLAUDE.md` §4), rouge « danger » opaque (D72, G3b), violet réservé au backoffice, couleur jamais seule porteuse (`20` P7), WCAG AA calculé sur chaque surface, D48 ; la maquette n'est qu'une référence, ses éléments contraires au MVP ne sont pas repris (`20` §11.6). **Gabarits** : colonne gauche de 16 rem (membres) et rail de 15 rem (backoffice) à partir de `breakpoint-lg`, barre du bas à 5 entrées sous `lg` (membres), aucun repli persisté (D37) ; entrées de navigation sans écran masquées jusqu'à leur lot. **Mécanique** : `02` §21 (un `tokens.css` par front portant deux chartes, bloc `[data-theme="keo"]`, `next/font/local`, un seul `<nav>` restylé, gardes G3c à G8). **Charte** : `20` §11 ; gabarits : `17` §2.2–2.3, `17b` §1.7 ; skill `design-system-influx`. **Exécution** : Jalon DS (`archives/jalons/ds-fiche.md`), avant le Lot 2. Points soumis au fondateur : `20` §11.9 (F1 à F7) et fiche DS § « Décisions ouvertes ». **F4 et F5 tranchés par le fondateur le 2026-10-28, selon la recommandation de `20` §11.9** : F4, couleurs de rôle sable (marque) et rose (créateur) en marque visuelle seulement, liste fermée de quatre usages (§11.3) ; F5, affectations différentes de la maquette sans valeur nouvelle (succès KEO `#3ccfcf`, vitrine inchangée ; rouge D72 conservé ; fonds opaques validés au lieu des `rgba` ; contour du bouton secondaire `#78827d` ; badge séquestre, vert « disponible », `surface-5` et trois couleurs de données non repris). **F1 et F2 tranchés par le fondateur le 2026-10-29** : F1, pages légales publiques en vitrine (défaut de `02` §21.2 confirmé, contre la recommandation d'`expert-ux`) ; F2, **un seul vert de marque, `#1dd68a`, landing comprise** (recommandation de `20` §11.9), par le commit DS-14 (G3e mise à jour par liste explicite des noms, revue visuelle D59 par `expert-ux`). **F3 et F6 tranchés par le fondateur le 2026-10-29, selon la recommandation de `20` §11.9** : F3, badge vérifié en bleu KEO (`verified-*`), jamais une coche seule ni collé à un nom, « Vérifié · ⟨réseau⟩ · ⟨mois année⟩ » sur la ligne du réseau (§11.3) ; F6, **contre la recommandation**, halo d'en-tête, agrandissement au survol et soulèvement des cartes **gardés** (sous `motion-safe:` seulement, jamais `transition: all`, durées et halo par tokens, aucun token de la vitrine ; amende l'arbitrage `chef-de-projet` du 2026-10-28 et `02` §21.5 point 7 ; G8 assouplie à DS-5), ombre lumineuse du bouton principal gardée (token de rôle), panneaux flottants autorisés là où ils sont pertinents (jugement `expert-ux`, écran par écran), réduction à l'appui seule écartée (§11.5 à §11.7)

**Échéance** : F1 à F6 tranchés (DS-2, DS-4 et DS-5 débloqués, DS-14 ajouté) ; **F7 tranché par le fondateur le 2026-10-29, selon la recommandation** : compromis `chef-de-projet` (backoffice complet dès 768 px, navigation compacte de 768 à 1 023 px) **plus une condition de hauteur** : écran « poste de travail » si la largeur est sous 768 px **ou** la hauteur sous 500 px, pour qu'un téléphone tenu à l'horizontale ne voie pas le backoffice complet (`17b` §1.7) ; règle d'écran, pas mesure de sécurité ; DS-10 débloqué ; jalon avant le Lot 2

## D74 — Sous-navigation dans la colonne

**Sujet** : **Sous-navigation dans la colonne : les pages d'une rubrique deviennent un sous-menu de la colonne de gauche (poste de travail) et une page-menu (téléphone et tablette), à la place des liens de section en pilules et des onglets de rubrique** — demande du fondateur, 2026-10-29

**Arbitre** : **Fondateur** ; mécanique : `architecte` ; composants : `expert-ux` ; tests : `testeur`

**Statut** : **Tranchée par le fondateur le 2026-10-29, selon les recommandations `chef-de-projet` sauf SN-D.** *(Amendée par D97, 2026-12-06 : troisième niveau, les étapes de l'assistant de profil sous « Mon profil », pendant la saisie seulement.)* *(Amendée par D109, 2026-12-14 : sur le tableau de bord du backoffice, « Files » est dépliée avec ses compteurs.)* **Amende D73** (`17` §2.2, §2.3 ; `17b` §1.7 ; `20` §3 et §11.8 ; `02` §21.5), qui rangeait les pages sœurs en liens en tête de contenu, « pas en sous-menu ». **(SN-A)** côté membres, sous 1 024 px, une rubrique à plusieurs pages ouvre une **page-menu** (liste de liens pleine largeur, phrase d'explication, compteur éventuel), et chaque sous-page porte « ‹ ⟨rubrique⟩ » au-dessus du `h1` ; la barre du bas ne porte jamais de sous-entrée. **(SN-B)** à partir de 1 024 px, les sous-entrées sont une liste imbriquée dans l'entrée **active seulement**, dans l'unique `<nav>` « Navigation principale » ; rubrique ancêtre sans `aria-current`, un seul `aria-current` par page ; rien à mémoriser (D37). **(SN-C)** membres et backoffice ; au backoffice, le lien d'une entrée ouvre son premier écran (pas de page-menu, faute de vue téléphone), et de 768 à 1 023 px, seconde ligne sous la liste horizontale ; écran « poste de travail » (F7) inchangé. **(SN-D, contre la recommandation)** les onglets de rubrique passent aussi en sous-pages (Lot 4 : *demandes · conversations*, *invitations · conversations* ; backoffice : files, la file 4 en deux sous-entrées « Vérifications créateurs » et « Vérifications marques », `08` RG61) ; **exception unique** : les canaux d'une conversation (`20` §7) restent des onglets dans la conversation (recommandation suivie). **(SN-E)** une rubrique quotidienne garde la page-menu, avec les compteurs par sous-page ; à réexaminer au Lot 4. Conséquences : page-menu « Mon compte » à `/fr/compte` · `/en/account`, exemptée des CGU (liens seuls) ; « Mes informations » à `/fr/compte/informations` · `/en/account/details` ; « Retour à mon espace » supprimé ; composant « Liens de section » retiré de `20` §11.8. Exécution : Jalon SN (`archives/jalons/sn-fiche.md`, clos le 2026-10-30). **Décisions ouvertes** : **(SN-O1)** page-menu d'une rubrique quotidienne (« Relations ») : la garder ou ouvrir directement la première sous-page, selon l'usage constaté (`chef-de-projet` puis fondateur, Lot 4, après deux semaines d'usage réel). **(SN-O2)** rail du backoffice avec les 16 files ouvertes : longueur acceptable à 1 024 × 768 ? Sinon groupes en intitulés repliés par défaut sauf celui de la file courante (`expert-ux`, Lot 5, première file livrée).

**Échéance** : Jalon SN, avant le Lot 2

## D75 — Réalignement des espaces connectés sur la référence KEO Emerald

**Sujet** : **Réalignement des espaces connectés sur la référence KEO Emerald** : 17 écarts entre la proposition 4 et le rendu réel, revus un par un, dont quatre défauts (ombre lumineuse du bouton principal jamais affichée, halo d'en-tête en rectangle à bords nets, sous-titres hors Manrope, filet de ligne du tableau dense absent) — demande du fondateur, 2026-10-30

**Arbitre** : **Fondateur** ; valeurs : `expert-ux` ; mécanique : `architecte` ; tests : `testeur`

**Statut** : **Tranchée par le fondateur le 2026-10-30, selon les recommandations `chef-de-projet` sauf RK-B.** **Amende D73 (F6)** et `20` §11.5 à §11.8, `02` §21.3 et §21.5. **(RK-1)** ombre lumineuse du bouton principal de la référence, diffuse, plus forte au survol, absente si désactivé ; **(RK-2)** réduction à 98 % à l'appui (reprise, contre « réduction à l'appui écartée » de F6) et agrandissement à 103 % au survol, sous `motion-safe:` ; **(RK-3)** bouton secondaire en 600, contour F5 gardé ; **(RK-4)** petits boutons des écrans du backoffice sans effet ; **(RK-5)** tous les titres en Manrope à tailles fixes, surtitre créé ; **(RK-6)** approche serrée des grands titres, chiffres clés en 800, sous-titres en 700 ; **(RK-7)** lissage des polices sous KEO ; **(RK-8)** tailles du texte inchangées ; **(RK-9)** halo d'en-tête doux, sans bord, intensité de la référence ; **(RK-10)** seules les cartes cliquables réagissent, contour éclairci au survol ; **(RK-11)** badges remplis de teintes opaques, Manrope gras ; **(RK-12)** F4 maintenu ; **(RK-13, RK-C)** aucun anneau de focus sur un élément non interactif focalisé par programme (titres, `main` cible du lien d'évitement), anneau gardé sur tout élément interactif ; **(RK-14)** champs et anneau blanc inchangés (K18) ; **(RK-15)** en-tête du tableau dense plus clair en Manrope 700, filet de 2 px `brand-primary` sur la ligne survolée ou focalisée ; **(RK-16)** densité des lignes du tableau des inscrits reportée au Lot 5 (`product-owner` + `expert-ux`, `05` RG99) ; **(RK-17)** spécification des composants des Lots 3 à 5 maintenue (K6, K7, K15, K16, K17). **(RK-A)** `color-mix(in srgb, var(--color-brand-primary) N%, transparent)` admis dans les seuls tokens d'ombre du bouton et de halo d'en-tête du bloc KEO, jamais dans un `--color-*` ; halo d'en-tête à 15 % au plus. **(RK-B, contre la recommandation d'un fond neutre)** fond rouge sombre opaque créé pour le seul badge d'erreur (`--color-badge-error-bg`, candidat `#2e1213`, 5,19:1 avec le texte d'erreur, à confirmer par `expert-ux`), confiné au badge : les notices d'erreur restent sans fond teinté (D72). Cause de l'ombre absente : Tailwind v4 inscrit en dur la valeur `@theme` d'un token de l'espace `--shadow-*` ; correctif par des tokens `--effect-*` hors de cet espace et garde G3i. Exécution : Jalon RK (`archives/jalons/rk-fiche.md`), avant le Lot 2

**Échéance** : Jalon RK, avant le Lot 2

## D76 — Cadence de validation et CI parallèle

**Sujet** : **Cadence de validation et CI parallèle** : la validation de fin de commit (suite locale complète, puis attente de la CI d'environ 11 min à chaque push) freine le développement ; un commit de spécification sur deux échouait en 35 s sur un index périmé — demande du fondateur, 2026-10-30

**Arbitre** : **Fondateur** ; CI : `integrateur` ; tests : `testeur`

**Statut** : **Tranchée par le fondateur le 2026-10-30, sur proposition de l'agent principal (avis `chef-de-projet` et `integrateur`).** Amende `CLAUDE.md` §7 règles 4 et 5. **(1) Avant chaque commit** : `pnpm check:fast` (format, types, lint, tests sans base), plus les seuls tests base du domaine touché (toute la suite base pour une migration ou une politique RLS) et la spec Playwright de l'écran touché ; suite locale complète (`pnpm check`, `pnpm test:e2e`) en fin de jalon, avant une revue groupée, avant toute entrée dans `production` et pour une dépendance. **(2) Push par lot** : tous les 3 à 4 commits, en fin de jalon, avant une revue, à la demande du fondateur, au moins une fois par journée de travail ; la CI est suivie en arrière-plan et un échec se corrige avant tout nouveau commit. **(3) La CI reste complète à chaque push sur `main`**, tests base et parcours compris (`main` se déploie sur `staging`, qui envoie de vrais e-mails, D70 ; la RLS et l'anonymisation restent vérifiées à chaque déploiement), découpée en jobs parallèles (`changes`, `check`, `db`, `e2e`, `relay-node-24`), la pile Supabase des parcours démarrant pendant le build. **(4) Push de documentation seule** (`docs/`, `.claude/`, Markdown de la racine) depuis le dernier run vert de `main` : contrôles légers seuls (marqueurs I-4, migrations, index, format) ; jamais sur `production` ni une pull request. **(5) Hook pré-commit** `.githooks/` (activé une fois par clone) : `docs/mvp/INDEX.md` régénéré depuis les fichiers indexés et ajouté au commit. Écartés : CI allégée hors moments clés (invariants non vérifiés avant `staging`) ; cache des dépendances et des images Docker (surface d'empoisonnement, avis `expert-cybersecurite` requis) ; parcours Playwright en deux moitiés (gain d'environ 1 min pour 4 à 5 min de runner de plus)

**Échéance** : —

## D77 — Chaîne automatisée lot → jalons → commits

**Sujet** : **Chaîne automatisée lot → jalons → commits** : le fondateur demandait à la main le découpage d'un lot en jalons, puis d'un jalon en commits, puis un prompt optimisé par commit (qualité, respect des spécifications, économie de tokens), et exécutait ces prompts un à un en s'arrêtant quand une revue de jalon demandait des correctifs — demande du fondateur, 2026-10-31

**Arbitre** : **Fondateur** ; mécanique : `architecte` ; tests : `testeur`

**Statut** : **Tranchée par le fondateur le 2026-10-31** (revue pré-Lot 2, `docs/mvp/archives/revue-pre-lot2-2026-10-31.md` §4 : chaîne et arrêts, sous-agents, crochet, politique de modèle, avec découpage, fiche, arbitrage et revue de sécurité en **Opus 5.5 · xhigh**). Quatre skills génériques à invocation manuelle remplacent les skills jetables par jalon (`ds-commit`, `rk-commit`, archivés) : `/lot-decoupe <N>` (`jalons/lot<N>-plan.md`), `/jalon-prepare <id>` (fiche `jalons/<id>-fiche.md` de 25 Ko au plus, un prompt de 2 Ko au plus par ligne dans `jalons/<id>/`, table `jalons/<id>/run.md` : ordre, type, modèle, effort, agent, état), `/jalon-commit <id> <n>` (une ligne, règles de session sobres, dernière ligne `ETAT: livre <sha>` ou `ETAT: arret <motif>`) et `/jalon-run <id>` (orchestrateur : chaque ligne dans un sous-agent neuf au modèle et à l'effort de la table ; push et CI selon D76 ; revue `testeur` en Sonnet 5.5 high et `expert-cybersecurite` en Opus 5.5 xhigh, en parallèle). **Arrêts obligatoires** : validation du découpage et des prompts ; revue de fin de jalon qui demande un correctif (constats et prompts `fix` écrits, exécution après `/jalon-run <id> valider …`) ; `ETAT: arret` (échec répété, décision ou valeur manquante, invariant) ; CI rouge non rétablie ; recette ou décision du fondateur ; `CLAUDE.md` §7 règle 4. L'état par commit vit dans `run.md` ; `21` §8 ne reçoit qu'une ligne d'ouverture et une de clôture (amende la règle « une ligne par commit dans `21` »). Crochet `PreToolUse` (`.claude/hooks/guard-read.mjs`) : lecture sans `limit` (ou au-delà de 400 lignes) d'un document de `docs/mvp/` de plus de 30 Ko refusée

**Amendement du 2026-11-13 (fondateur, « je valide tout », audit de la consommation de tokens après le Lot 2)** : (1) **fiche en deux fichiers** : `jalons/<id>-fiche.md`, le contrat lu à chaque ligne, **10 Ko au plus** (objectif, invariants, lectures, commits) ; `jalons/<id>/annexe.md`, lue par la revue, la clôture et les seules lignes qui la citent (tests détaillés, critère de fin, écarts et risques, § Revue) ; (2) **note de `run.md` : 160 caractères au plus**, le détail va dans le message de commit ; (3) **rapports de revue (`testeur`, `expert-cybersecurite`, `ux`) : 10 Ko au plus chacun**, détail complet pour les constats bloquants et « jalon » seulement, une ligne pour « avant production » et « plus tard » ; (4) **crochet étendu** à `Bash` et `PowerShell` (lecture entière d'un gros document de `docs/mvp/` par `cat`, `type`, `Get-Content`, `less` ou `more` refusée) et **plafond de 32 Ko par tranche** lue en plus des 400 lignes ; (5) le dernier jalon d'un lot archive aussi `jalons/lot<N>-plan.md` ; (6) `/lot-decoupe` place un commit « dette skill » en tête du premier jalon quand un skill du lot dépasse 10 Ko (`SKILL.md` court, `references/` lus à la demande, renvois aux spécifications plutôt que recopies). Mesure L2G : la fiche (25 Ko) et `run.md` (17 Ko) relus en entier par chacune des ~25 lignes, soit environ 7k tokens non mis en cache par ligne

**Amendement du 2026-12-02 (fondateur, « ok pour les modifications 1 et 2 », audit de l'usage pendant le jalon RUE : Opus ≈ 62 % des jetons des sous-agents)** : la politique de modèle (`jalon-prepare` §3) distingue désormais l'**arbitrage d'architecture ou de sécurité** (Opus 5.5 · xhigh, inchangé) de l'**arbitrage de produit ou d'UX**, document de modèle sans code (Sonnet 5.5 · high) ; un **écran qui ne touche ni D45, ni D46, ni session, consentement ou effacement** passe de « passe-plat » (Opus · high) à Sonnet · high, la revue de fin de jalon et le marqueur I-4 couvrant la sécurité. Découpage, fiche et revue de sécurité restent en Opus 5.5 · xhigh. Ne vaut que pour les prochains `/jalon-prepare` ; les lignes déjà écrites gardent leur modèle.

**Amendement du 2026-12-19 (demande du fondateur : audit et optimisation de la consommation de tokens)** : mesuré sur 529 sous-agents (30 jours), les sous-agents font 86 % de la dépense et les relectures de contexte à chaque tour l'essentiel de celle-ci. (1) **Agent dédié `jalon-dev`**, source unique des règles d'exécution d'une ligne (au lieu de `general-purpose`) : démarrage à 16k tokens au lieu de 43k, fenêtre compactée à 200 000 ; `/jalon-commit` n'en est plus que l'entrée manuelle. (2) **Outil `.claude/scripts/jalon.mjs`** : `brief` joint en un appel la fiche, le prompt, les notes et les tranches citées ; `state`, `set`, `lint`, `lot`, `read`, `run` remplacent les lectures et les attentes tour par tour. (3) **Prompt de ligne** : paragraphe `**Tranches :**` lisible par l'outil ; une ligne vise 60 tours (40 000 caractères de tranches, 6 fichiers hors tests, 10 critères), sinon elle se scinde. (4) **Reprise** : état `en cours`, notes `jalons/<id>/reprise.md` (locales, non commitées) et `jalon.mjs resume` (notes, arbre, transcript) ; agent neuf si le contexte dépasse 120k, `SendMessage` sinon. (5) **Mesure** : `conso.md` écrit à la clôture de chaque jalon. (6) **Contexte** : `CLAUDE.md` réduit, détails dans `.claude/rules/` (chargées selon les fichiers touchés), cinq skills de plus de 20 Ko scindées mot pour mot en `references/` (solde l'allègement prévu au Lot 5 ; le commit « dette skill » ne se déclenche plus qu'au-delà de 12 Ko), lignes closes et soldées de `21` §8 dans `archives/21-journal-lots2-3ter-archive.md`. Inchangés : arrêts obligatoires, revues, politique de modèle, D76. Écarté après mesure : cache d'une heure pour les sous-agents (117 M d'écritures en plus pour 26 M évités). Rapport : `docs/claude-code/optimisation-tokens.md`.

**Échéance** : —

## D78 — Tarifs créateur non annoncés au pilote

**Sujet** : **Tarif indicatif du créateur** (`07` Q1) : exprimé en coût total annonceur avec un net estimé, ou non annoncé — question posée au découpage du Lot 2, 2026-11-01

**Arbitre** : **Fondateur**

**Statut** : **Tranchée par le fondateur le 2026-11-01** : « dans un premier temps on n'annonce pas les coûts, ils seront négociés avec le commercial ». Le créateur ne saisit **aucun tarif** et aucun écran n'en affiche : `07` RG64 (montant), RG65, RG66 et RG68 à RG72 suspendues (bandeau de `07` §G, `17` §5.4) ; l'offre se réduit aux couples (réseau, format), droits d'usage, disponibilité, secteurs refusés et contrepartie non monétaire ; aucun tarif dans la complétude ni dans les conditions de publication. Prolonge D48 (aucun taux ni net affiché). Sort des tables `profiles.creator_rate_cards` et `profiles.creator_public_rates` (`04` §5.2) : tranché dans la fiche L2D (choix le plus prudent). **Reste à confirmer avant le Lot 3** : portée sur le budget de campagne (`09` §F) et sur la facette tarifaire de la recherche (`10`)

**Extension au Lot 3, tranchée par le fondateur le 2026-11-13 (option A, recommandation de l'agent principal, réponse « je valide tout »)** : aucun montant ne s'affiche ni ne se saisit côté créateur au Lot 3. (1) Recherche de créateurs (`10`) : ni facette tarifaire (F12), ni tri par tarif, ni critère « tarif compatible avec le budget ». (2) Candidature (`11`) : aucun tarif proposé par le créateur ; la négociation passe par le commercial. (3) Campagne (`09` §F) : la marque déclare son budget en tranche ; seul le commercial le voit ; le créateur voit le type de contrepartie (rémunérée, dotation, contrepartie seule) et la mention « à négocier avec votre commercial », sans fourchette chiffrée. (4) Réversible : colonnes et tables gardées en base, seuls la saisie et l'affichage sont suspendus (même traitement que `07` RG64). Option B écartée : fourchette de rémunération annoncée aux créateurs par la campagne (contraire à l'esprit de D48 et de cette décision). Alignement de `09`, `10`, `11` et des skills `matching-spec`, `messaging-spec` et de l'agent `expert-matching` : préalable du Lot 3 (`archives/jalons/pre-l3-d78.md`)

**Échéance** : Premier temps du pilote ; étendue au Lot 3 le 2026-11-13

## D79 — Arbitrages d'ouverture du Lot 2

**Sujet** : **Questions ouvertes du Lot 2** de `03` (R-4, R-5), `06` (Q1 à Q4, Q6 à Q8), `07` (Q2, Q3, Q5, Q8, Q9, Q11, Q14 à Q18) et `08` (Q2, Q5, Q6, Q8, Q10), présentées au fondateur avec options et recommandation — 2026-11-01

**Arbitre** : **Fondateur**, sur recommandation de l'agent principal ; vetos `expert-conformite-rgpd` exercés au Lot 6 (D71, `CLAUDE.md` §7 règle 5)

**Statut** : **Tranchée par le fondateur le 2026-11-01 (« OK pour tout »)**. (1) **Vocabulaire (R-4)** : « identité masquée » / *identity hidden* dans les écrans, les e-mails et la landing ; « pseudonymisé » dans les documents légaux ; vocabulaire interne des spécifications inchangé. (2) **Pièces de vérification (R-5, `08` Q2, `07` Q5)** : supprimées 45 jours après la décision (contestation de 30 jours et une marge) ; chiffres saisis et empreinte conservés 3 ans, pseudonymes après suppression du compte ; pièce trop large supprimée aussitôt (`08` RG86, RG88, RG100 ; `04` §9). (3) **Ville** en couche N, jamais révélée (`07` Q2, RG36). (4) **Date de naissance** non collectée : attestation 18+ seule, date demandée seulement en cas de doute à la vérification (`07` Q3). (5) **Visages** admis au portfolio, créateur prévenu du risque au dépôt ; refus seulement s'il s'ajoute un autre élément de la grille (`07` Q8, RG79) : l'anonymat freine le contournement sans l'empêcher, la clause de non-contournement prend le relais. (6) **« Compte vérifié » requis pour publier** un profil créateur (`08` Q8, RG16). (7) **Portfolio** : 3 éléments déposés au minimum (`07` Q14). (8) **Conservation** : visuel refusé ou retiré supprimé à 30 jours, décision gardée (`07` Q9) ; historique des métriques gardé avec le compte (`07` Q18) ; immatriculation et constats de marque 3 ans (`06` Q3) ; journal de consultation du bloc interlocuteur à la durée du registre d'audit (`06` Q2). (9) **Profil marque** : fonction publique, prénom masqué jusqu'à l'ouverture (`06` Q1) ; aucun e-mail professionnel de l'interlocuteur vers Brevo ni Apollo (`06` Q4) ; logo non bloquant (`06` Q8). (10) **Tranches** : audience nano < 10 000 · micro 10 000 à 49 999 · mid 50 000 à 499 999 · macro 500 000 à 999 999 · méga ≥ 1 000 000 ; engagement < 1 % · 1 à 3 % · 3 à 6 % · ≥ 6 % (`08` Q10) ; rythme et commentaires de RG114 et RG115 (`07` Q16, D61). (11) **Paramètres de départ**, en table : SLA 1 jour ouvré, prise en charge 30 min, codes 7 jours, grâce 30 jours, 24 h entre deux demandes, 3 refus par 30 jours, seuil de région 5 (`06` Q6, `07` Q11, `08` Q5, Q6). (12) **Registres d'immatriculation pour « Marque vérifiée »** (`06` Q7, RG52), précisé le même jour : aucun pays exclu ; sources admises : registre officiel du pays gratuit et en ligne, ou base mondiale des identifiants LEI (GLEIF) ; registre payant à l'acte, agrégateur privé ou certificat fourni par la marque ne suffisent pas (un agrégateur sert seulement à trouver le registre officiel) ; sources dans une table par pays tenue par un administrateur, socle au lancement (Union européenne par le portail e-Justice, puis les grands pays visés : occidentaux, à revenu élevé, émergents) et ajout à la demande ; faute de source admise, refus motivé « immatriculation non vérifiable dans ce pays »

**Échéance** : —

## D80 — Stockage et chaîne d'images du Lot 2

**Sujet** : **Dépôt, ré-encodage, lecture et purge du logo de marque**, `@supabase/storage-js`, Storage en CI, `packages/domain` — préalable `architecte` + `integrateur` du Lot 2 (`archives/jalons/lot2-plan.md` l. 17), ligne L2B-02, 2026-11-01

**Arbitre** : **`architecte`**, grille `integrateur` ; à relire par le fondateur ; revue `expert-cybersecurite` en fin de L2B (D71)

**Statut** : **Tranchée par `architecte` le 2026-11-01**, détail et tests dans `archives/jalons/l2b/stockage.md`. **Constat** : la durée d'une URL de téléversement signée est fixée par le service Supabase (7 200 s, constatée sur la pile locale ; « 2 hours » dans storage-js 2.117.2), sans paramètre client : la condition E1-3 (`03` §6.6, ≤ 5 min) est intenable ; et le ré-encodage (E1-6) oblige `apps/api` à lire les octets, si bien qu'E1 n'économise rien. **(1) Dépôt du logo par le passe-plat**, corps brut ≤ 2 Mio, E1 non retenu : aucune URL portable, aucun original géolocalisé stocké, CSP des deux fronts inchangées, quota compté avant décodage ; coût : `MAX_BODY_BYTES` du passe-plat porté à 2 Mio (amende `03` PP-9 à la clôture). **(2) Ré-encodage** par `sharp` 0.35.5 (binaires précompilés, aucun script d'installation), importé par `apps/api/src/platform/images.ts` seul : octets d'en-tête PNG, JPEG ou WebP, 4 096² au plus, plus grand côté ≥ 256 px, carré 512² par marges transparentes, WebP sans aucune métadonnée (EXIF, XMP, IPTC, ICC, blocs texte). **(3) `@supabase/storage-js` 2.117.2**, importé par `apps/api/src/platform/storage.ts` seul, avec `SUPABASE_SECRET_KEY` : écrire, lire, retirer ; aucune URL signée ni publique *(amendée par D90 : remplacée en `R2B`/`R2C` par le signeur S3 `AWS4-HMAC-SHA256` natif vers Cloudflare R2 avec identifiants `R2_*`, `@supabase/storage-js` retiré en `R2C`)*. **(4) Lecture** : `apps/api` relit l'objet et le rend en JSON (base64 borné), filtre de réponse intact ; source `data:` au M2, `blob:` au backoffice. **(5) Compartiment privé `brand-logo`** créé par migration, WebP ≤ 1 Mio ; politiques restrictives pour `anon` et `authenticated` ; ligne `profiles.brand_logo_objects` écrite avant l'objet, clé d'objet générée par la base *(amendée par D90 : objets binaires déplacés vers le compartiment privé R2 `${R2_BUCKET_PREFIX}brand-logo` en `R2B`, lignes `storage.buckets` `public = false` et politiques `influx_no_member_access` conservées en base, `03` P10.6)*. **(6) Quotas** en table : 10 dépôts et 20 Mio par compte et par jour UTC (valeurs de départ). **(7) Purge** : remplacement immédiat au mieux, effacement par `privacy.execute_request()` (lignes à purger), objet retiré par la tâche horaire `storage_purge` de `maintenance.run_periodic` (E-4), rejouable. **(8) CI** : `storage-api` démarré dans les jobs base et parcours, `imgproxy` exclu *(amendée par D90 : remplacé par la doublure S3 SigV4 locale `@influx/test-kit/s3-double`, `:4111` en Playwright en `R2A`, exclusion de `storage-api` en `R2C`)*. **(9) `packages/domain`** sans dépendance, importé par `apps/api` au L2B. Écartés : E1 direct (E1-3), jimp et WASM, transformation d'images Supabase (payante), recadrage dans le navigateur, logo en base (Storage requis par L2E et L2G). Reportés : relevé hebdomadaire des orphelins (`04` §5.11 règle 3) à L2G. **Reste ouvert, avant L2E** : téléversement des pièces de vérification et du portfolio, relais généralisé (PP-9 relevé à leur taille) ou E1 amendé (URL de 2 h) — *tranché par D82 le 2026-11-07*

**Échéance** : Relecture du fondateur avant la recette L2B ; volet pièces et portfolio avant L2E

## D81 — Patron des files de validation du backoffice

**Sujet** : **Objet d'une file, verrou, version examinée, journal et propriétaire des fonctions**, posés par la file 1 (profils marque) et repris par les files suivantes — arbitrage L2C-01, 2026-11-03

**Arbitre** : **`architecte`** ; rôle `influx_moderation_definer` à signer par `expert-cybersecurite` en revue de fin de L2C (D71, `03` P7)

**Statut** : **Tranchée par `architecte` le 2026-11-03**, noms et détail dans `jalons/l2c/file.md`. **(1) Entrée** : une table d'entrées par file, une entrée ouverte au plus par objet examiné, portant le verrou nominatif, `sla_due_at` et `escalate_at` figés à l'entrée (`backoffice.business_deadline()`) et la décision globale ; les révisions de champ s'y rattachent (`04` l. 1457 amendé : plus de verrou par révision). **(2) Version examinée** : jeton = empreinte sha256 du contenu, calculée, jamais stockée ; décision refusée si l'empreinte a changé, l'agent relit (amende `06` cas limite l. 668). **(3) Verrou** : prise conditionnelle atomique, verrou expiré compris ; expiration lue (`claim_expires_at`), journalisée avec son instant réel par la prise suivante ou la clôture, sans tâche du worker (amende `03` C(20)) ; prolongation journalisée ; levée forcée par un administrateur avec un motif de `backoffice.claim_release_reasons`, titulaire informé par bandeau à son retour sur l'entrée. **(4) Journal** : codes `queue.*` communs (sujet `queue_entry`, charge `queue_code`), aucun texte libre au registre ; l'ouverture journalisée couvre la lecture des coordonnées. **(5) Propriétaire** : `influx_moderation_definer`, NOLOGIN NOINHERIT, sans membre, droits colonne par colonne ; les portes membres restent à `influx_identity_definer`, borné à la ligne de l'appelant. Écartés : verrou par révision (deux agents sur un profil), compteur de version tenu par déclencheurs (dix tables), tâche périodique d'expiration (code de worker et fonction E-4 neufs), extension d'`influx_identity_definer` (une porte membre atteindrait la publication), e-mail interne au titulaire dépossédé

**Échéance** : Signature du rôle à la revue de fin de L2C ; reprise par L2G (file 2)

## D82 — Dépôt et lecture des pièces de vérification, volet portfolio

**Sujet** : **Téléversement et lecture des pièces de vérification, et volet portfolio**, laissés ouverts par D80 (« relais généralisé, PP-9 relevé à leur taille, ou E1 amendé, URL de 2 h ») — arbitrage L2E-03, 2026-11-07

**Arbitre** : **`architecte`** ; à relire par le fondateur (D80 le demandait) ; revue `expert-cybersecurite` en fin de L2E (D71)

**Statut** : **Tranchée par `architecte` le 2026-11-07**, noms dans `jalons/l2e/modele.md`. **Constat chiffré** (poste win32-x64, Node 24.21, `sharp` 0.35.5, images synthétiques, un processus par mesure, RSS au-dessus du repos) : capture de téléphone 1 290 × 2 796 → WebP 0,9 Mio, 0,4 s, +42 Mio ; écran 3 840 × 2 160 → 1,6 Mio, 0,8 s, +77 Mio, deux à la fois +153 Mio ; pire cas 4 096² incompressible (JPEG 5,2 Mio) → 10,7 Mio (refusé, au-delà de 8 Mio), 3,1 s, +331 Mio, deux à la fois 3,3 s et **+654 Mio** ; le passe-plat tient un corps deux fois (morceaux et copie : 16 Mio par dépôt), `apps/api` une fois. **(1) Dépôt des pièces par le passe-plat**, corps brut, un fichier par requête ; plafond **par chemin** : 2 Mio partout, **8 Mio (8 388 608) sur le seul `PUT /v1/me/verification/requests/<uuid>/evidence`**, table d'exceptions de `relay.ts` et `bodyLimit` de la route dans `apps/api` (1 Mio ailleurs) ; PP-9 amendé, empreinte PP-12 renouvelée. E1 non retenu : URL de téléversement de 2 h (E1-3), ré-encodage qui oblige l'API à lire les octets (E1-5, E1-6, `08` RG35), aucun original géolocalisé stocké, quota compté avant décodage, CSP inchangées. **(2) Ré-encodage** `reencodeEvidence()` dans `platform/images.ts` : octets d'en-tête PNG, JPEG ou WebP (PDF, SVG et tout autre refusés, T9.4) ; 4 096² pixels au plus, première image seule, côtés ≤ 16 383 (limite de WebP), plus grand côté ≥ 320 px ; orientation appliquée ; **ni redimensionnement ni recadrage** (lisibilité des chiffres) ; sRGB ; **WebP avec perte, qualité 90** ; aucune métadonnée (méthodes `keep*` et `with*` interdites) ; sortie > 8 Mio : 422 `output_too_large` ; les deux places de traitement du processus, partagées avec le logo, puis 503. **(3) Compartiment privé `verification-evidence`** (`allowed_mime_types = {image/webp}`, `file_size_limit = 8388608`), politiques restrictives pour `anon` et `authenticated`, aucun droit `influx_*` sur `storage` ; ligne écrite avant l'objet, clé générée `<account_id>/<request_id>/<id>.webp` (T9.3, T9.9) ; `storage.ts` : compartiment, motif de clé et borne de lecture par compartiment (1 Mio le logo, 8 Mio la pièce) ; **aucune URL signée ni publique** (T9.2 : aucune URL émise) *(amendée par D90 : stockage physique déplacé vers les compartiments privés R2 `${R2_BUCKET_PREFIX}verification-evidence` et `${R2_BUCKET_PREFIX}portfolio` en `R2B`, lignes `storage.buckets` `public = false` et politiques `influx_no_member_access` conservées en base, `03` P10.6)*. **(4) Quotas en table** : 6 pièces par demande, 8 Mio par pièce (paramètres de `08` RG34), 18 dépôts et 64 Mio par compte et par jour UTC. **(5) Lecture** par un agent qui tient le verrou : `verification.read_evidence()` écrit `verification.evidence_viewed` et rend la clé dans la même transaction (C(14), RG84) ; `apps/api` relit l'objet et répond en JSON (type, côtés, base64 borné à 8 Mio), filtre de réponse intact, `no-store`, `nosniff` ; image en `blob:` au backoffice (CSP du logo) ; Storage indisponible : 503 `decision_blocked`. Le créateur ne relit jamais les octets (EC-L2E-7) ; l'annonceur n'a ni droit sur le schéma `verification`, ni route (C(13), EC-L2E-18). E1-7 intact. **(6) Purge** : pièce `purging` à son échéance (décision + 45 jours, D79), aussitôt si `evidence_too_wide` ou si la demande est annulée ; tâche `storage_purge` (E-4) étendue, ligne gardée en `purged` avec empreinte et constat. **(7) Volet portfolio (L2G)** : même relais, même chaîne sans recadrage imposé, plafond propre à sa route (≤ 8 Mio), compartiment `portfolio` ; lecture d'agent comme une pièce ; lecture par un annonceur arbitrée au Lot 3 avec les listes : vignette servie par l'API ou URL signée de lecture ≤ 5 min (E1-8 ; la durée d'une URL de **lecture** se règle côté client, contrairement au téléversement : à constater au Lot 3). Écartés : E1 amendé (autorisation portable de 2 h, original non nettoyé stocké avant contrôle, deux chemins de dépôt) ; WebP sans perte (pire cas 29 Mio, 8 s, +630 Mio ; deux à la fois 9,6 s et +1,25 Gio, au bord du délai de 10 s de PP-9) ; lecture en octets (route sans schéma de réponse, exception au contrôle de démarrage) ; plafond relevé pour tout le passe-plat (L2BS-6 : corps en mémoire avant la session) ; redimensionnement (capture longue illisible). Conséquences : mémoire des services `web` et `api` mesurée sur `staging` en L2E-13 contre leur plafond Railway, arrêt si la marge manque ; levier de repli, pixels des pièces abaissés à 3 000² (téléphone, tablette, écran 4K couverts) ; L2BS-6 reste (limite de débit, Lot 6). Réversible : plafond et chaîne tiennent dans trois fichiers, un passage ultérieur à E1 ne touche ni la base ni le backoffice. Amende, à la clôture de L2E : `03` PP-9, §6.6 (E1-3 non retenu pour les pièces), P10 ; `04` §5.11 ; `08` RG34, RG81, RG85 ; `18` T9.2, T9.6

**Échéance** : Relecture du fondateur avant la recette L2E ; lecture du portfolio par un annonceur au Lot 3

## D83 — Validation d'un membre déjà connu, sur l'initiative d'un agent INFLUXX

**Sujet** : **Un agent INFLUXX peut-il accorder « Compte vérifié » ou « Marque vérifiée » à un membre qu'il connaît déjà, sans que le membre en fasse la demande, et que doit alors affirmer le badge** — demande du fondateur, 2026-11-08 ; touche `08` RG9, RG11, RG49, RG52, RG53, RG56, RG75 ; `06` RG49 à RG52 ; D51, D54, D79 (6) ; `jalons/l2e/modele.md` §1 point 7, §3, §4

**Arbitre** : **Fondateur** (ce que le badge affirme engage INFLUXX), sur avis `product-owner` ; modèle et droits par `expert-database` sous `architecte` ; `expert-cybersecurite` (abus, droits, conflit d'intérêts) ; `expert-conformite-rgpd` (libellé, mention publique, information du membre ; veto sur `production`, D71)

**Statut** : **Tranchée le 2026-11-08 par le fondateur (A + A-bis)**, à la validation de la fiche L2F ; inscrite le même jour par `chef-de-projet` ; réalisation au jalon L2F (qui porte déjà péremption, retrait et contestation), L2E inchangé

**Demande du fondateur (2026-11-08, mot pour mot)** : « Il y a des cas où les commerciaux d'INFLUXX connaîtront déjà des marques et des influenceurs. Dans ces cas-là, les commerciaux doivent être capables de valider les marques et les influenceurs sans qu'ils aient besoin d'en faire la demande (notamment pour les gros clients, qui pourraient ne pas comprendre la démarche de se faire valider alors qu'ils connaissent nos commerciaux depuis longtemps). »

**Cadrage** : **(1) Ce que le badge affirme aujourd'hui.** Un badge n'affirme que ce que l'agent a lui-même constaté, à une date, sous son nom (`08` RG9, RG51 ; `06` RG49, RG51) : code lu dans la bio ou sur le domaine, immatriculation lue au registre, chiffres tapés depuis la pièce. Valider « sur connaissance » ajoute une autre nature d'affirmation (une relation commerciale, pas un constat), alors que `08` RG49 et `06` RG52 interdisent tout badge dégradé (« ne rien affirmer vaut mieux qu'affirmer à moitié »). La demande vise **la démarche du membre** ; c'est **le constat** qui rend le badge défendable devant une marque mécontente : les deux se séparent. Réserve d'usurpation : connaître une marque ou un créateur ne prouve pas que **ce compte INFLUXX** est le sien (inscription au nom d'une grande marque avec une adresse ressemblante, faux compte de créateur). Le lien entre le compte et la personne connue passe par l'adresse de connexion (code à 6 chiffres) : cette adresse doit être connue de l'agent par un canal antérieur (invitation nominative D54, contact déjà suivi par le commercial), jamais sur la seule déclaration du compte. **(2) Options.** **A — Constat allégé, à l'initiative de l'agent** : l'agent ouvre lui-même la demande pour le membre (aucun écran à parcourir), saisit ce qu'il constate seul (immatriculation au registre et bloc interne de la marque, `06` RG47, RG52), et le membre n'a plus qu'un geste : publier le code reçu par e-mail ou transmis par son commercial (bio, description de chaîne, `TXT` ou page du domaine) ; l'agent constate et accorde, libellé inchangé. Variante **A-bis**, pour la marque seule, à instruire : domaine prouvé par l'adresse de connexion du compte sur ce domaine (le code de connexion prouve la maîtrise d'une boîte du domaine), messageries grand public exclues ; plus faible que le `TXT` sur la maîtrise du domaine (un salarié suffit), plus fort sur le lien entre le compte INFLUXX et la marque ; amende `06` RG51, avis `expert-cybersecurite` requis. Avec A-bis, une marque connue n'a **aucun** geste à faire. **B — Mention distincte « confirmé par INFLUXX »**, jamais le libellé d'un badge constaté : l'agent atteste une relation existante, sans constat. Coûts : amende `08` RG11 (trois niveaux, trois seulement), RG49 et `06` RG52 ; libellé neuf à écrire en FR et EN et à faire relire ; risque d'être lu comme une caution de sérieux, ce que `06` RG50 et la skill `profile-verification` interdisent ; révèle publiquement une relation commerciale que le client n'a peut-être pas voulu rendre publique ; il faut trancher si elle vaut « Compte vérifié » pour publier un profil créateur (D79 (6)) et quelle valeur Brevo elle porte. **C — Les deux** : A par défaut, B en exception quand le constat est impossible ou refusé par le client ; cumule les coûts (deux régimes, deux libellés, deux valeurs Brevo). **(3) Niveaux concernés.** « Compte vérifié » (créateur, par réseau) et « Marque vérifiée » seulement. « Audience vérifiée » reste réservée au constat sur pièce : elle affiche des tranches de chiffres (`08` RG10, skill règle 11) ; une pièce reçue par e-mail et déposée par l'agent est écartée par défaut (copie laissée dans une messagerie, chaîne de D82 contournée). Aucun badge sur un compte inexistant : l'inscription reste faite par la personne (D54). Aucune attribution par lot ni par import de liste (`08` RG9) : une validation par compte, par réseau et par niveau. **(4) Initiative de l'agent.** Une porte agent neuve ouvre une demande au nom d'un membre, avec une origine « agent » portée par la demande ; mêmes états, même file, même unicité (un `draft` ou `pending` par compte, réseau et niveau, `modele.md` §3), aucune structure parallèle. Droits : `agent` et `admin` en `aal2`, propriétaire des décisions (`influx_verification_definer`), refus sur son propre compte ou un compte détenu (`08` RG53, `queue.conflict_of_interest` existant). Conflit d'incitation à trancher : le commercial responsable du compte (D54) valide-t-il son propre client ? (défaut proposé : oui, sous second regard). La lecture du dossier d'un membre hors demande est une lecture privilégiée, journalisée (`CLAUDE.md` §5 règle 5). Journal : codes `verification.*` neufs (ouverture par un agent, accord sur initiative), charge typée, aucun texte libre au registre (D81 (4)) : le texte va dans le commentaire interne. **(5) Garde-fous contre l'abus.** Motif obligatoire en liste fermée (par exemple : invité par l'agent au titre de D54, client existant, collaboration antérieure, « autre » surveillé) et texte en complément, jamais à la place (`08` RG56 par analogie) ; qui, quand et pourquoi sur la demande et au registre ; registre d'audit étendu (motif, initiateur, approbateur). Second regard : sous A, le constat existe et la décision suit `08` RG49 à RG53, une revue a posteriori par un administrateur d'un échantillon suffit (défaut proposé) ; sous B, approbation par un administrateur distinct avant tout affichage, sur le patron de D51 et `08` RG75 (confirmation différée journalisée tant qu'une seule personne cumule les rôles). Retrait sous 2V et contestation inchangés (L2F). Indicateur : part des validations ouvertes par un agent, par agent. **(6) Ce que voit le membre.** Sous A, il est informé par construction (e-mail d'émission du code, puis de décision, dans sa langue, `08` RG52), avec un texte adapté (« votre commercial a lancé la vérification »). Sous B : notification obligatoire, puis soit information avec droit de refuser la mention (défaut proposé), soit accord préalable (plus sûr, plus lent) ; la mention est une donnée publique qui le concerne (créateur personne physique, interlocuteur de marque). **(7) Files.** L'agent ne crée jamais de seconde demande : si le membre en a une ouverte (`draft` ou `pending`), l'agent la reprend (verrou, échéances figées inchangées, D81) ; une demande ouverte par l'agent entre dans la même file, décidée aussitôt ou plus tard ; la file reste la seule voie de décision. Sous B, la mention ne ferme pas une demande de badge constaté (deux natures distinctes). **(8) Brevo.** `VERIFIED_LEVEL` (`none`, `n1`, `n2`) et `VERIFIED_AT` (`modele.md` §1 point 7) : sous A, inchangés (même badge, même `lead.updated`). Sous B, `n1` reste réservé au constat ; défaut proposé : la mention ne compte pas dans `VERIFIED_LEVEL`, segmentation éventuelle à voir avec `expert-marketing`. **(9) Conformité.** Sous A, aucun libellé neuf : l'avis `expert-conformite-rgpd` reste celui de la revue globale du Lot 6. Sous B ou C, libellé, affichage et donnée publique neufs : avis `expert-conformite-rgpd` et relecture juriste avant `production` (porte de D34) ; la construction sur `staging` peut précéder. **(10) Réserve.** Côté public, « Marque vérifiée » promet « domaine et immatriculation contrôlés » (`06` RG49, `08` RG10) ; aucune voie ne l'affiche sans ces deux contrôles : un annonceur ne distingue pas un badge accordé par complaisance d'un badge constaté, et un seul faux rend douteux tous les autres

**Recommandation (`chef-de-projet`)** : **option A**, avec A-bis à instruire pour les marques. Elle répond à la demande : le gros client ne fait aucune démarche (l'agent ouvre, remplit et constate ; une marque connectée avec une adresse de son domaine n'a aucun geste, un créateur colle un code une minute, à la demande de son commercial). Elle garde au badge une seule promesse, défendable pièce en main : aucune règle « pas de badge dégradé » à amender, aucun libellé neuf à faire relire, aucune nouvelle valeur Brevo. Coût en L2F limité (porte agent, origine de la demande, motif, deux codes de registre, un e-mail, un parcours e2e : de l'ordre de deux lignes de jalon). Elle sert la commission : profil créateur publiable plus vite (D79 (6)) sans fragiliser le badge sur lequel les annonceurs s'appuient. **Repli** si le fondateur juge le geste du code encore trop lourd pour les créateurs connus : **C restreinte**, B en exception seulement, libellé distinct, approbation par un administrateur distinct avant affichage, membre informé et libre de refuser, sans effet sur `VERIFIED_LEVEL`, ouverture en `production` après avis `expert-conformite-rgpd` et juriste

**Questions au fondateur** : **Q1** A, B ou C · **Q2** (si B) la mention vaut-elle « Compte vérifié » pour publier un profil créateur (D79 (6)) · **Q3** second regard : revue a posteriori (défaut sous A) ou approbation préalable · **Q4** le commercial responsable (D54) peut-il valider son propre client · **Q5** (si B) information avec droit de refus, ou accord préalable

**Réponse du fondateur (2026-11-08, mot pour mot)** : « on fait ta recommandation : A + A-bis. Une marque connue n'a alors rien à faire. Un créateur connu colle un code en une minute, à la demande de son commercial. Le badge garde une seule promesse, défendable pièce en main. » Lecture : **Q1** A + A-bis ; **Q3** revue a posteriori et **Q4** oui, sous ce second regard (défauts de la recommandation retenue) ; **Q2**, **Q5** sans objet. Conséquences : aucun libellé neuf, aucune valeur Brevo neuve ; A-bis amende `06` RG51 (domaine prouvé par l'adresse de connexion du compte sur ce domaine, messageries grand public exclues, immatriculation toujours constatée par l'agent) ; avis `expert-cybersecurite` à la revue de fin de L2F ; avis `expert-conformite-rgpd` à la revue globale du Lot 6

**Experts à consulter en préparation de L2F** : `product-owner` (règles et critères d'acceptation, amendements de `08` et `06`, e-mails) ; `expert-database` sous `architecte` (origine de la demande, porte agent, unicité, codes de registre, droits) ; `expert-cybersecurite` (abus, conflit d'intérêts, A-bis, second regard ; revue de fin de L2F, D71) ; `expert-conformite-rgpd` (libellé, mention publique, information du membre) : sous A, à la revue globale du Lot 6 conformément à la directive de vélocité ; sous B ou C, avis avant `production`, et avant la construction seulement si le fondateur lève la directive pour ce sujet. En appui : `expert-ux` (écran agent, e-mail), `expert-marketing` (valeur Brevo si B)

**Échéance** : Arbitrage du fondateur avant la préparation de L2F ; avis `expert-conformite-rgpd` avant `production` si un libellé change

**Réalisation (L2F, clos le 2026-11-11)** : A et A-bis livrées par les migrations `0234` (origine `opened_by`, motif fermé, porte `open_request_for_member()`, A-bis `grant_brand_verified_by_login()`) et `0241` (registre : `channel`, `agent_opened`, `responsible_agent`), la route `POST /v1/bo/accounts/:id/verification-requests`, le bloc « Lancer la vérification » de la fiche du compte et l'e-mail « votre commercial a lancé la vérification » ; recette validée par le fondateur le 2026-11-10. Q4 lue dans le code : la levée du refus `owner_agent_id` ne vaut que pour `opened_by = 'agent'` (`15` RG36 amendé). Avis `expert-cybersecurite` (revue de fin de L2F) : A-bis favorable sous L2FS-3 ; second regard de Q3 sans mécanisme avant le Lot 6bis (L2FS-2, avant `production`). Avis `expert-conformite-rgpd` : revue globale du Lot 6.

## D84 — Double validation dans les cas d'usage métier

**Sujet** : **Une double validation (deux personnes internes distinctes) peut-elle être obligatoire dans un cas d'usage métier** : publication d'une campagne de secteur sensible (`09` RG85 point 2, CA56, CA57 ; `17b` §3.8 ; EC-L3C-4), retrait d'un badge (D51, `08` RG75), changement de rôle d'un membre (`0132`), double validation métier des Lots 4 à 6bis — recette L3C, 2026-11-16 ; cadrage `chef-de-projet` dans `jalons/l3c/double-validation.md`

**Arbitre** : **Fondateur** ; réalisation par `expert-database` (migration, grille `architecte`) et `dev-react-node` ; `expert-cybersecurite` (veto sur `production`, D71)

**Statut** : **Tranchée le 2026-11-16 par le fondateur**, sur le cadrage `chef-de-projet` (option B, Q1 à Q3) ; inscrite le même jour ; réalisation au jalon L3C (lignes X4, X5), puis jalon DV

**Énoncé du fondateur (2026-11-16, mot pour mot)** : « Nous sommes une toute petite structure et demander la validation de 2 agents pour une campagne ne doit pas être obligatoire, ça serait une trop forte contrainte et une surcharge de travail. On peut garder les doubles validations en facultatif. Pour aucun cas d'usage métier il ne peut y avoir de double validation obligatoire. »

**Réponses du fondateur aux questions du cadrage (2026-11-16)** : **Q1** option B pour les campagnes : le second avis se demande au cas par cas et ne bloque jamais ; le commercial publie seul, peut demander un avis, reprend la main si personne ne répond ; pas de réglage en base (option A, réglage `campaign_second_review_required`, écartée : elle rétablirait l'obligation ; option C, sans second examen, écartée : elle perd le facultatif voulu). **Q2** oui : un agent peut retirer un badge seul ; l'avis d'un pair reste facultatif (D51 amendée). **Q3** oui : les actions d'administration et de sécurité (rôles internes `grant_role`, invitation d'administrateur `invite_admin`, second facteur, exécution RGPD `approve_data_request`, base légale Apollo `change_apollo_setting`) restent soumises au contrôle par un pair dès qu'un second administrateur existe (`has_peer_admin`, `confirm_dual_control()`, `0130` ; `03` PD7, `15` RG9) : ce ne sont pas des cas d'usage métier

**Conséquences** : **(1) Campagnes (L3C).** En secteur sensible, un compte interne (agent ou admin) publie seul ; la déclaration d'autorisations de la marque reste exigée (RG85 point 1) ; « Demander un second avis » est un choix : la demande rend le verrou, l'entrée reste lisible par tous, un collègue (admin compris) publie ou refuse, le demandeur la reprend si personne ne répond ; aucune phase bloquante ; le délai renforcé de 2 jours ouvrés reste une valeur en table (`campaign_enhanced_review_minutes`) ; le publieur est toujours nommé, le demandeur aussi si un avis a été demandé, et le mode (`single`, `second_opinion`) est porté au registre ; conflit d'intérêts (`15` RG36) et verrou (CA58) inchangés ; un refus reste l'acte d'une personne. Réalisé par `0313` (ligne X4) et par les routes, l'écran et le texte marque `publish.sensitiveNotice` (ligne X5) ; la recherche passe à `0314`. **(2) Badge.** Un agent retire seul (re-authentification, motif, membre notifié, contestation `08` RG77), l'avis d'un pair est facultatif ; `0231` (l'agent demande, seul un administrateur confirme) reste en vigueur sur `staging` jusqu'au jalon DV. **(3) `change_member_role` (`0132`)**, classé métier par le cadrage : contrôle par un pair facultatif ; Q2 n'ayant nommé que le badge, ce classement est à confirmer par le fondateur à la préparation du jalon DV. **(4) Garde-fous maintenus** : rien sur son propre compte ni sur un compte détenu ; toute action faite seule est journalisée nominativement ; administrateur et agent séparés par leurs droits (`15` RG108) ; récapitulatif et re-authentification (`03` PD1, PD3) ; bris de glace jamais décideur ; revue hebdomadaire (PD6) ; commission non touchée. **(5) Amende** `09` RG85 point 2, CA56, CA57 ; `17b` §3.8 ; `15` l. 298, 358 ; `04` §5.4 ; D51 (et `08` RG75, CA49, `06`, `07`, `18` TM5.4) ; `CLAUDE.md` §3, corrigé le même jour ; EC-L3C-4 caduc. `09`, `17b`, `15`, `04` sont amendés à la clôture de L3C ; badge, `change_member_role` et double validation métier non construite (`03` §3.1, §3.5, `15` M3, M5, MFA-6, `16` l. 662) : jalon DV (`product-owner`, `03` avec `expert-cybersecurite` ; `architecte` ; `expert-database` sur `0130` à `0231` ; `dev-react-node`). **(6) Veto.** `expert-cybersecurite` tient un veto sur le second validateur de la revue renforcée (`04` §12, point 10) et a lié `03` à PD7 : D84 ne le lève pas. Il est à lever explicitement par le fondateur, sur l'avis d'`expert-cybersecurite` à la revue de fin de L3C, avant `production` (D71) ; la construction sur `main` et `staging` n'en est pas bloquée

**Échéance** : X4 et X5 avant la reprise de la recette L3C-F ; jalon DV avant la première double validation métier du Lot 5 ; D51 amendée réalisée et veto levé avant `production`

## D85 — Portes SQL à verrou consultatif par compte

**Sujet** : plafonds par compte tenus par un verrou consultatif (ouvertures de profil `0323`, sélections `0324`, demandes `0325`, recherche `0314`, `0319`) sans preuve de concurrence, moteur exécuté sous le verrou, écritures de sélection sans débit par adresse, durée de réponse qui trahit une exclusion — revue de fin de L3F, L3FT-1, L3FS-1 à L3FS-3 (`archives/jalons/l3f/annexe.md` § Revue)

**Arbitre** : `architecte`, sur délégation du fondateur ; réalisation par `expert-database` et `dev-react-node`, relecture `expert-cybersecurite` et `testeur`

**Statut** : **Tranchée le 2026-11-20** ; réalisée en tête de L3G (lignes 00a à 00c, `archives/jalons/lot3-plan.md`), pas au Lot 6

**Énoncé** : (1) toute porte SQL qui prend un verrou consultatif par compte porte un `lock_timeout` court au niveau de la fonction (`1s`) et l'erreur 55P03 renvoie 429 `rate_limited` (`Retry-After: 1`, gestionnaire d'erreurs commun de `src/platform/`) ; (2) le travail coûteux (moteur) se fait hors verrou, avec relecture et recompte sous verrou (relance si la campagne a changé) ; (3) toute écriture membre a un débit par adresse dans `member-rate.ts`

**Conséquences** : `0327` (00b) applique (1) et (2) à `0314`, `0319`, `0323`, `0324`, `0325`, et règle L3FS-1 (moteur et recherche d'impression lancés même alias introuvable) et L3FS-2 (retrait par `shortlist_creator()`, `itemsPerList` compte toutes les lignes) ; 00c applique (3) aux six routes d'écriture des sélections, pool de 10 inchangé ; 00a prouve les plafonds par deux connexions committées (`search-door-concurrency.test.ts`). Contrainte pour L3FS-5 (moteur « un seul créateur ») : un alias inconnu passe par le même chemin (identifiant de remplacement résolu), test dédié, sinon l'oracle de temps revient. Risque accepté : la suppression d'un compte créateur libère une place de sélection par cascade. Écart EC-D85-1 (masqué non retirable) à valider par `product-owner`

**Échéance** : avant `production` : SHA de 00a à 00c et revue groupée `expert-cybersecurite` et `testeur` de fin de L3G (attestation I-4)

## D86 — Brouillon de campagne avant la publication du profil de marque

**Sujet** : la marque neuve ne pouvait pas créer de brouillon de campagne tant que son profil n'était pas publié (bouton « Créer une campagne » masqué par le front), alors que seul l'envoi en validation l'exige (CA2) ; prérequis découvert au clic, contraire au principe « pas de prérequis secondaire sur le chemin du but » (`docs/audit-ux-ui/01-AUDIT-UX-UI.md` U59, `docs/good-practice-ux/01.md` §4.2)

**Arbitre** : fondateur

**Statut** : **Tranchée le 2026-11-22** ; **réalisée par RUG (D98)** : règle et écrans écrits le 2026-12-07 (`17` §4.3, §4.9 ; `09` RG4), code RUG-05 et RUG-06, preuve base CA2-bis en RUG-06

**Énoncé** : (1) une marque crée, complète et enregistre un brouillon de campagne quel que soit l'état de son profil ; (2) la soumission reste refusée côté serveur tant que le profil n'est pas publié (CA2 inchangé, `profile_not_published`) ; (3) l'écran le dit au bon moment : « Vous pourrez faire valider cette campagne une fois votre profil publié », avec le lien vers les informations manquantes du profil et le délai d'examen de la file

**Conséquences** : `09` gagne CA2-bis ; front : `CampaignListScreen` (bouton de création non conditionné), message propre à la liste au lieu de `submit.profileRequired` ; l'aperçu garde son avertissement de profil non publié ; aucune migration attendue (l'API ne conditionne que la soumission, `0305`), à confirmer par un test base de création avec un profil en brouillon ; specs `brand-campaign*.spec.ts` à adapter

**Échéance** : avec la phase 1 du plan UX (`docs/audit-ux-ui/05-PLAN-DE-REFACTORING.md`, B7), après validation du plan par le fondateur

## D87 — Lot 3bis : refonte UX/UI des écrans existants (code RU)

**Sujet** : création d'un lot de refonte des 78 écrans existants, conforme aux maquettes validées les 2026-11-23 et 2026-11-24, et premiers arbitrages de `22-refonte-ux-ui/06a-decisions.md`

**Arbitre** : fondateur

**Statut** : **Tranchée le 2026-11-25** (« oui » aux six questions de la synthèse), non réalisée ; **aucun code avant un accord explicite distinct** (« ne code rien », même jour)

**Énoncé** : (1) **RU-00** : Lot 3bis, code `RU`, jalons `RUA` à `RUL`, avant le Lot 4 ; (2) **RU-21, option B** : lectures d'API additives dans le lot (jalon `RUD`), aucun champ retiré ou renommé, aucune règle changée, droits et journal compris ; (3) **RU-26, RU-30, RU-31**, accord de principe : rien d'obligatoire, de réglementaire ou d'opérationnel ne disparaît ; les textes réglementaires en vigueur restent mot pour mot et visibles jusqu'à avis écrit ; les règles de visibilité passent avant la maquette (valeur du produit interne, nature et nombre de créateurs publics, fonction en liste fermée publique) ; (4) **RU-28** : les huit décisions et les huit listes de file sans maquette prennent le cadre commun, validées sur capture avant la clôture de leur jalon ; (5) **RU-23** : le site web de la marque est retiré de la réponse servie au créateur (seul retrait de contrat accordé) ; **RU-24** : page de la marque sous une campagne visible, campagnes ouvertes limitées à celles que ce créateur voit, aperçus internes au backoffice en lecture seule ; (6) **RU-37** : « Votre commercial INFLUXX » sans nom avant l'attribution d'une relation ; **RU-20** : aucune page montée à l'arrivée dans une petite fenêtre, une page déjà montée avec verrou ou saisie reste montée et masquée

**Complément du fondateur (2026-11-25)** : (a) **RU-35, filtres du fil** : laissés de côté dans ce lot, la ligne de filtres n'est pas rendue (Lot 6bis, EC-L3D-2) ; (b) accord sur les recommandations de `06a` signalées « Revient sur un point validé » : RU-01, RU-09, RU-12, RU-15, RU-19, RU-25, RU-29, RU-32, RU-33, RU-34, RU-36, RU-38, RU-41, RU-42, RU-43, et **RU-39** hors couleur des retards. L'accord vaut pour l'écart à la maquette ; la part technique, sécurité ou réglementaire de l'arbitre nommé demeure

**Ce qui reste ouvert** : **RU-35** pour le tri, le contenu de la carte (deux options) et la fiche close (`expert-cybersecurite`) ; **RU-22** (sélection jointe et désactivation : deux options) ; **RU-39** pour la couleur des retards ; **RU-44** (une réponse par question) ; les décisions de `06a` sans écart à une maquette validée ; la part des arbitres techniques et réglementaires de RU-20, RU-24 (`architecte`, `expert-cybersecurite`) et de RU-30 (`expert-conformite-rgpd`, juriste D34) ; la place exacte de chaque contenu de RU-26, sur capture

**Conséquences** : `06` RG15, RG17, RG74 et D40 (site web) à amender en tête de `RUD` ; `09`, `17`, `17b`, `20` §11.8 (petite fenêtre) selon `22-refonte-ux-ui/06b` §4 ; écarts accordés inscrits dans `06b` §7

**Échéance** : avant le Lot 4

## D88 — Lot 3bis, jalon RUA : décisions de charte et d'architecture du socle (RU-01 à RU-20)

**Sujet** : accord de démarrage du code de RUA et arbitrages des décisions transverses de `22-refonte-ux-ui/06a-decisions.md` dont dépendent tous les écrans du Lot 3bis (D87) ; arbitrages écrits dans `archives/jalons/rua/modele-ux.md` (`expert-ux`) et `archives/jalons/rua/modele-archi.md` (`architecte`), reportés dans `20`, `02`, `18`, `audit-ux-ui/04-DIRECTION-ARTISTIQUE` §9, `06a` et `06b` §7

**Arbitre** : fondateur (F0), `expert-ux` (charte), `architecte` (mécanique)

**Statut** : **Tranchée le 2026-11-25** pour F0, F1 et pour les points ci-dessous, non réalisée (code : `RUA-01` à `RUA-05`) ; **RU-02 : part du fondateur tranchée, part du juriste (D34) à venir**

**Énoncé** :
(1) **F0, réponse du fondateur, mot pour mot : « oui partout » (2026-11-25)**, aux six questions : **Q1** accord de démarrage, **seul le code de RUA est autorisé** (tokens, gardes, outillage, planches : aucun écran, aucune API, aucune donnée de `staging`), D87 exigeant un accord distinct pour chaque jalon suivant ; **Q2** RU-04, voiles et ombre sur photo ; **Q3** RU-05, ombre de l'encadré collant ; **Q4** RU-13, étoile `network-primary` ; **Q5** RU-17, titres de compte, vérifications et assistants ; **Q6** RU-02, badge « vérifié » : icône bleue avec texte accessible sur la **carte photo**, badge daté complet sur chaque **fiche**, F3 (`20` §11.3) amendée pour la seule carte, **sous réserve écrite du juriste (D34)**. La part du fondateur est tranchée ; **RU-02 reste ouverte** pour le juriste (libellés du badge, D34) et `product-owner` (`08` RG4, RG10) : `RUB-09` et `RUH` l'attendent, RUA continue
(2) **Charte, `expert-ux` (`20` §10, §11.3, §11.4, §11.5, §11.8)** : tokens des maquettes nommés par rôle, une valeur de maquette = un token de même valeur, aucune couleur nouvelle (D6) ; **RU-01** trois paliers fixes (`text-title-detail`, `-title-hero`, `-key-figure`, `-aside-figure`), sans `clamp(` ni `vw` ; **RU-04** quatre `--effect-photo-*`, bornés aux éléments posés sur une photo ; **RU-05** `shadow-md` au repos sur le seul encadré collant ; **RU-06** `scale-heart-press`, `scale-leave`, `effect-media-hover`, `duration-celebrate` ; **RU-07** avatar uni `surface-active` ; **RU-08** cases du code en `surface-raised`, `radius-md` ; **RU-09** désactivé sans opacité, jamais `aria-hidden` sur un bouton ; **RU-10** onglets segmentés en trois emplois, jamais pour une rubrique ; **RU-11** `surface-active` et compteur en `text-secondary` ; **RU-12** accessibilité sans effet visuel ; **RU-13** `network-primary`, alias de `data-3`, seule couleur `data-*` hors graphique ; **RU-15** chaque écran selon sa maquette, sauf la densité `bo` de 13 et la graisse du badge de rôle ; **RU-16** largeur de libellé par rôle ; **RU-17** `h1` de compte et de vérifications en `text-title-section` 800, d'assistants et d'entrée en 700 ; **RU-19** bande horizontale gardée de 768 à 1 023 px, hors comparaison ; exceptions « Filtres » et galerie à la règle des modales
(3) **Architecture, `architecte` (`02` §21.2, §21.3, §21.5)** : **RU-03** `--breakpoint-form` 640 px (`tokens.css`) et variante `bo-wide` 1 536 px (`tokens-backoffice.css`, avant `bo-small`) ; **RU-04, forme technique** : `--effect-photo-*` neutres dans `@theme static`, valorisés dans le bloc KEO par `color-mix`, G3i étendue (`base` et `percent` exact, cas négatifs) ; **RU-18** deux implantations de composants de mêmes noms et props, `packages/ui` inchangé, `SHARED_CATALOGUE` ; **RU-20** un seul module lit la taille (`small-window.ts`), aucune page montée à l'arrivée dans une petite fenêtre, une page tenant un verrou ou une saisie reste montée et masquée (mécanisme livré par `RUC-08`, `17b` §1.7 alors amendée) ; outil de comparaison aux maquettes (N1 à N3) à exécution locale, projet Playwright `visual` défini sous `E2E_VISUAL` seulement ; planche d'états hors production, par `pageExtensions` à double verrou (`INFLUX_ENV` et `INFLUX_STATE_BOARD`)
(4) **Écarts de rendu** accordés par cette décision : inscrits dans `06b` §7
(5) **F1, réponse du fondateur, mot pour mot : « oui à toutes les questions » (2026-11-25)**, sur la planche `docs/audit-ux-ui/prototypes/planche-etats.html` (`RUA-06`) : **RU-27 tranchée**, les huit familles sont acceptées telles que proposées, aucune ouverte. **F1** première visite et bascule de l'accueil (E01-Q1, E01-Q11, E12-Q4) · **F2** état durable du profil, hors accueil (E03-Q13, E03-Q14, E10-Q14, E10-Q15, E07-Q16) · **F3** campagne : à corriger, pause d'INFLUXX, clôture (E07-Q18, E12-Q3, E18-Q7, E18-Q10, E17-Q07) · **F4** vérification de compte et d'audience (E14-Q8, E14-Q9) · **F5** sélections : zéro liste, choix, création (E02-Q10, E02b-Q6) · **F6** note qui s'enregistre : échec, hors ligne, limite (E09-Q4) · **F7** backoffice : verrou, alertes, lecture seule, second avis (E05-Q11, E05c-Q08) · **F8** backoffice : pastille ouverte, filtre actif, pages (E16-Q01). Écarts relevés par `RUA-06` et ainsi acceptés : `EC-RUA-06-1` (C17 : trois tons, « alerte » rendu en warning, « neutre » en info), `EC-RUA-06-2` (U46 : notice sous un badge d'état durable, F2), `EC-RUA-06-3` (C08 : « Réinitialiser » et non « Effacer », F8), `EC-RUA-06-4` (F7 et F8 : aucun rendu à 375 px)

**Ce qui reste ouvert** : **RU-02** (juriste D34, `product-owner`) ; **RU-14** (textes EN, par jalon) ; ce que D87 laisse ouvert (RU-22, RU-35 pour le tri, la carte et la fiche close, RU-39 pour la couleur des retards, RU-40, RU-44, la part technique, sécurité ou réglementaire des arbitres de RU-24, RU-30) ; les lectures d'API de RU-21 (option B, D87) écran par écran

**Conséquences** : `20`, `02`, `04-DIRECTION-ARTISTIQUE` §9, `18` §12.8 amendés avant tout code (règle d'or) ; `06a` : « État » de RU-01 et RU-03 à RU-20 (hors RU-02, RU-14) ; `17`, `17b` et specs de domaine amendées en tête de chaque jalon ; skill `design-system-influx` mis à jour en `RUA-07`

**Échéance** : avant le Lot 4

## D89 — Lot 3bis, jalon RUB : composants membres et coquille (accord de démarrage et arbitrages)

**Sujet** : accord de démarrage du code de RUB (D87 : accord distinct par jalon) et arbitrages des composants membres et de la coquille ; arbitrages écrits dans `archives/jalons/rub/modele-archi.md` (`architecte`) et `archives/jalons/rub/modele-ux.md` (`expert-ux`), reportés dans `20` §11.8, `17` §2.3, `18` §12.8, `02` §21.2, `22-refonte-ux-ui/02a`, `02b`, `02c`, `06a`, `06b` §7

**Arbitre** : fondateur (F0), `architecte` (mécanique), `expert-ux` (composants)

**Statut** : **Tranchée le 2026-11-25** pour F0 et le 2026-11-26 pour les arbitrages ; **réalisée, jalon RUB clos le 2026-11-28**

**Énoncé** :
(1) **F0, réponse du fondateur, mot pour mot : « oui a toutes les questions » (2026-11-25)**, aux cinq questions : **Q1** accord de démarrage, le code de RUB est autorisé (D87 exigeant un accord distinct pour chaque jalon suivant) ; **Q2** un seul fil de développement, RUB sans RUC en parallèle, jusqu'à la vélocité mesurée (lu selon la recommandation) ; **Q3** RU-02 : la carte photo est livrée avec l'icône « vérifié » et son texte accessible (D88), sans écran qui l'emploie avant RUH, sous réserve du juriste (D34) ; **Q4** les seuls effets que `architecte` liste se voient sur les écrans actuels, revus en F1 ; **Q5** Supabase local démarré pour la ligne 11 (comparaison de la coquille à sa maquette)
(2) **Architecture, `architecte`** : un composant du catalogue = un module au nom de `02c` dans `apps/web/src/components/member/ui/`, sans préfixe de front ; un écran non migré ne change que de mesures, de messages de champ (`Field` rend C19) et de coquille et cadres ; le reste passe par une prop facultative absente des appels actuels ou attend la migration ; garde `findCatalogueProblems` (ensemble exact des modules, règle `uncalled` : aucun appelant produit avant RUE) ; garde `findTransitionalCopies` (copies d'écran en sursis : `role="status"`, `SaveStatus`, `ErrorNotice` non annoncée, `<details`, `<dialog`) ; `SHARED_CATALOGUE` en `{ name, backoffice: "pending" | "delivered" }`, aucune `pending` après la clôture de RUC sauf report nommé ; Announcer par `AnnouncerProvider`, monté par la coquille et la planche ; une page de planche, une section par composant, une garde de `h1` exacte ; cadres `narrow` et `wide` portés par `pageFrameClasses`, aucun `mx-auto` ; outil de comparaison : couple écran × état de maquette, `E2E_VISUAL=app` seul, aucun échantillon en CI avant RUE ; mesure du JavaScript de première visite, +5 % au plus
(3) **UX, `expert-ux`** : `aside` nommé « Votre compte » après la `nav` pour le bloc d'état et le pied, langue en lien dessiné en pilule ; assistant : « Précédent » réduit à son chevron nommé sous 480 px, segments en liste de liens (zone de 26 px, 2.5.8 tenue) ; date C47 en champ texte numérique, ordre jour, mois, année en `fr` et `en` ; zone de toucher de 44 px par pseudo-élément ; galerie C34 de 1 à 4 visuels sans case vide ; C06 à huit variantes ; **AP1** (`forced-colors` : contour transparent sur tout état porté par un fond), **AP2** (ombre et anneau double sur photo), clavier de C22, `aria-expanded` de C30, titre de C08 en `p`, squelette `aria-hidden`
(4) **Écarts de rendu** accordés par F0 Q4 : inscrits dans `06b` §7

**Ce qui reste ouvert** : **RU-02** (juriste D34, `product-owner`) ; **RU-14** ; chevron au repos de la pastille à menu (question au fondateur à l'ouverture de RUC) ; « à compléter » dit seulement par la couleur dans l'assistant (RUF, écart à inscrire en `06b` §7) ; erreur contre « À vérifier » pour l'ordre des dates (RUG, `product-owner`) ; CA01 de la coquille à 320 px (mesuré par la ligne 10, débordement = arrêt)

**Conséquences** : `20` §11.8, `17` §2.3, `18` §12.8, `02` §21.2 et `02a`, `02b`, `02c` amendés avant tout code (règle d'or) ; `06a` : « État » de RU-32, RU-34 et RU-36 pour leur part composant ; `06b` §7 : une ligne

**Complément du 2026-11-27 (fondateur), qui ferme le point « CA01 de la coquille à 320 px » ci-dessus** : à 320 px, l'en-tête déborde avec la langue en pilule `secondary md` (largeur nécessaire sur une ligne, pour 288 px disponibles : marque FR 304,1, créateur FR 307,0, marque EN 294,5, créateur EN 302,5 ; avec une marge intérieure de 12 px au lieu de 24 : 280,1, 283,0, 270,5, 278,5 ; la pilule dessinée tient dès 339 px ; la maquette déborde elle-même à 320 ; aucun seuil entre 339 et 375, le plus petit étant `breakpoint-sm`, 480). Question : **A**, un token de seuil à 360 px, sous lequel la pilule de l'en-tête passe à 12 px (`spacing-3`), la maquette étant suivie au-dessus sans écart en `06b` §7 ; **B**, 12 px partout sous 1 024 px ; **C**, le lien compact actuel sous 1 024 px. **Réponse du fondateur, mot pour mot : « A » (2026-11-27)**. Token `--breakpoint-header: 360px`, créé par la ligne 10 (`RUB-10`) ; l'assertion e2e L2AU-2 reste intacte. Reports : `archives/jalons/rub/modele-ux.md` §1, `20` §11.5 et §11.8

**Complément du 2026-11-27 (F1)** : à la question de `archives/jalons/rub/F1.md`, **réponse du fondateur, mot pour mot : « 1 oui, 2 accordés, 3 acceptés » (2026-11-27)** : coquille validée ; écarts `RUB-11-D1` à `D4` accordés (`06b` §7 ; `U-7` corrigé par `fix-5`, aucun D5) ; effets sur les écrans non refondus acceptés

**Complément du 2026-11-28 (budget e2e de RUB, `archives/jalons/rub/fix-10b.md`, RUBT-1 voie B ; `architecte`, validé par `chef-de-projet` dans le même commit ; ligne validée par le fondateur, « valider fix-10b », 2026-11-28)** : **contexte** : le budget e2e de RUB, 20 s (fiche, invariant 16 ; `22-refonte-ux-ui/05` §7), est dépassé : ≈ 80 s au run 46062007755, 46,5 s après la scission de la planche par fix-10a au run 46080423290 (`f7c87697`). **Options** : (a) alléger ou fusionner des cas, écartée (aucune assertion retirée, aucun plancher baissé : invariant 8) ; (b) budget réécrit au chiffre mesuré, plafonds inchangés, retenue, dans la ligne de la règle de L2G (F0, option A, 2026-11-11 : éclats et job font foi, la somme reste indicative). **Décision** : budget e2e de RUB = **46,5 s**, mesuré au run 46080423290, qui fait foi (aucun commit de code ne reste à RUB) : cas neufs 43,3 s (planche 38,1 s, RUB-T10 5,2 s), RUA-T8 + 3,2 s (de 1,3 à 4,5 s) ; détail par cas et par ligne : `archives/jalons/rub/annexe.md` § Tests. Cause : chaque cas ouvrait la planche entière (≈ 648 000 caractères) avec hydratation et passes axe ; fix-10a n'ouvre que la famille du cas ; le reste est le coût propre des cas (RUB-T7 seul : 7,6 s). Plafonds inchangés et tenus au même run : éclats 299, 202 et 253 s (≤ 7 min 30), job 5 min 24 s, éclat le plus long et fusion (≤ 8 min). **Règle de `archives/jalons/rub/modele-archi.md` §4** (scission au-delà de 2 s de service en CI) : **maintenue**, relevé du 2026-11-27 (run 46080423290, annotations `served` de RUA-T8) : index 388 ms, familles 204 à 283 ms ; toute section ou famille ajoutée à la planche y reste soumise (service relevé au push, scission au-delà de 2 s). **« +20 s par jalon »** (`22-refonte-ux-ui/05` §7, `18` §12.8) : **reste la règle des jalons d'écran** (RUE et suivants) ; la dérogation vaut pour RUB seul. **Conséquences** : fiche RUB, invariant 16 (« sauf décision ») ; annexe, budget et critère de fin ; `archives/jalons/rub/cloture.md` (secondes lues contre ce budget) ; `18` §12.8 (renvoi)

**Échéance** : avant le Lot 4

## D90 — Lot 3ter : migration du stockage des images vers Cloudflare R2 (code R2)

**Sujet** : remplacer Supabase Storage par **Cloudflare R2** (stockage objet S3 privé path-style) pour les trois compartiments d'images (`brand-logo`, `portfolio`, `verification-evidence`), en conservant Supabase pour PostgreSQL/RLS/Auth (GoTrue), le relais JSON `base64` (`D80`, `D82`) et les écrans/contrats inchangés ; spécification `23-migration-cloudflare-r2.md`, découpage `archives/jalons/lot3ter-plan.md` (`R2A` à `R2C`)

**Arbitre** : fondateur (`F0`), `architecte` (arbitrages A1–A4), `expert-cybersecurite` (revues de fin de jalon et attestation `I-4` en `R2C`), `expert-conformite-rgpd` (revue globale du Lot 6 + juriste `D29`/`RU-30` avant `production`)

**Statut** : **Tranchée le 2026-11-26** (`F0` du jalon `R2A`), réalisée sur `staging` : `R2A` clos le 2026-11-26, `R2B` le 2026-11-28, `R2C` le 2026-11-29 (Lot 3ter clos) ; `production` non ouverte (portes `21` §5.8)

**Énoncé** :
(1) **F0, réponse du fondateur, mot pour mot : « 1.autorisation de démarrer 2. touche pas aux textes 3.différer tout test à l'ouverture production 4.pas de réplication secondaire R2 au MVP 5.oui 6.ok pour ta recommendation » (2026-11-26)**, aux six points de `jalons/r2a/F0.md` :
- **`R2-01` (Lot & cadencement)** : validation de `23-migration-cloudflare-r2.md`, du code `R2` (`R2A`, `R2B`, `R2C`, 15 commits hors revues/clôtures) et autorisation de démarrer `R2A` (dérogation fil unique sur `RUB`, zéro fichier d'écran commun) ;
- **`R2-02` (RGPD & juridictions)** : juridiction **`eu`** sur `production` (`D25`), juridiction `default` sur `staging` (Verrou 4 `B9`, données synthétiques seules) ; inscription du DPA Cloudflare, du registre des traitements et de la mise à jour de la politique de confidentialité (`RU-30`, juriste `D29`) aux portes d'ouverture `production` (`21` §5.8), **sans modifier aucun texte affiché avant avis juriste** ;
- **`R2-03` (Jetons R2 & constat `eu`)** : deux jetons `Object Read & Write` distincts par environnement (`influx-<env>-api` ≠ `influx-<env>-worker`, bornés aux 3 compartiments) ; **option (a)** retenue : différer tout test sur `influx-production-*` (`eu`) à l'ouverture `production` (zéro action sur `production` aujourd'hui, `CLAUDE.md` §7 règle 4) ;
- **`R2-04` (Sauvegarde R2 vs PITR)** : **option A** retenue au MVP : aucune réplication secondaire vers un second compartiment R2 (durabilité native R2 `11×9`, effacement RGPD immédiatement définitif sans copie secondaire, dégradation gracieuse `RG3` face au PITR PostgreSQL `D57` en cas de restauration antérieure à une purge) ;
- **`R2-05` (Hygiène S3 & orphelins)** : règle `AbortIncompleteMultipartUpload = 1 jour` sur les 6 compartiments R2 (aucune expiration automatique des objets validés) et interdiction statique de `ListObjectsV2` dans `apps/api/src/` (orphelins prévenus par purge des lignes `pending`/`uploading` > 15 min) ;
- **Point 6 (Préalables techniques `staging`)** : constat protocole réel sur `influx-staging-*` (`PUT` + `If-None-Match: "*"` → `200` puis `412`, `GET` absent → `404 NoSuchKey`, `DELETE` → `204`, clé de test supprimée), création des 2 jetons `influx-staging-api` et `influx-staging-worker` et pose des 4 variables `R2_*` sur Railway `staging` (`api` et `worker`) et `apps/api/.env.local`, exécutés après `00`..`03` et **avant** `R2A-04` / tout push de `04` sur `main`.
(2) **Arbitrages techniques (`architecte`, `23` §3.3 A1–A4)** :
- **A1 (Client S3 natif sans `@aws-sdk/client-s3`)** : signeur S3 `AWS4-HMAC-SHA256` interne dans `apps/api/src/platform/storage.ts` (`node:crypto` + `boundedFetch(10_000)`, région `"auto"`, service `"s3"`, adressage path-style, `If-None-Match: "*"` obligatoire, `x-amz-content-sha256` réel, flux de lecture borné à `1 Mio`/`8 Mio`, extraction XML `<Code>` bornée à 8 192 octets sans donnée ni secret en journal `D60`) ; zéro dépendance ajoutée et retrait de `@supabase/storage-js` en `R2C` ;
- **A2 (`R2_BUCKET_PREFIX` unique)** : le nom physique `${R2_BUCKET_PREFIX}${bucket}` empêche structurellement toute collision entre compartiments de sensibilités distinctes (`verification-evidence` vs `portfolio`) ;
- **A3 (Symétrie `D70` et résidence `eu`)** : **zéro branchement `INFLUX_ENV === "production"`** dans `apps/api/src/config/schema.ts` (`staging` et `production` partagent `isDeployedEnvironment`) ; la contrainte `eu` est assurée par trois verrous complémentaires : (i) `schema.ts` (en `development`, `R2_ENDPOINT` en `http://` sur `LOOPBACK_HOSTS` sans `*.r2.cloudflarestorage.com` `16` RG148, `R2_BUCKET_PREFIX` `""` ou `^[a-z0-9][a-z0-9-]{0,30}-$`, `worker` en tout-ou-rien ; sous `isDeployedEnvironment`, les 4 variables exigées sur `api` et `worker`, `https://<32-hex>.(eu.)r2.cloudflarestorage.com`, `^influx-(?:staging|production)-$`, `R2_SECRET_ACCESS_KEY` ≥ 32 octets ≠ `R2_ACCESS_KEY_ID` ≠ autres secrets, sans `CHANGE_ME`) ; (ii) `staging:check` et `script-guards.ts` (`influx-staging-`, sans `.eu.`, jetons `api` ≠ `worker`) ; (iii) `production.md` + script pré-vol `J9S-1` (`.eu.`, `influx-production-`, 2 jetons `eu`) ;
- **A4 (Relais JSON `base64` maintenu)** : aucune URL présignée ni publique (`X-Amz-Signature`, `X-Amz-Expires`), aucune ouverture des CSP ni modification des contrats `@influx/contracts`.
(3) **Amendements aux décisions passées** : amende **`D80`** points (3), (5), (8) et **`D82`** point (3) (bascule vers R2 en `R2B`, doublure locale `@influx/test-kit/s3-double` en `R2A` et retrait `@supabase/storage-js` / exclusion `storage-api` en `R2C` ; conservation en PostgreSQL des 3 lignes `storage.buckets` `public = false` et des politiques `influx_no_member_access` en défense en profondeur `03` P10.6, avec désactivation `[storage.s3_protocol] enabled = false` en `R2C` soldant `L2BS-4`).

**Ce qui reste ouvert** : portes de `production` (`21` §5.8 : DPA Cloudflare, registre des traitements, politique de confidentialité `RU-30` validée par le juriste `D29`, constat `eu` `J9S-1` différé à l'ouverture `production`) ; validation `F1` du fondateur sur `staging` en fin de `R2B` avant le vidage/retrait `R2C` ; contrôle `I-4` (`security-reviewed:`) en `R2C` sur `supabase/config.toml` et `.github/workflows/ci.yml`

**Conséquences** : `02` §12.3–12.4, `03` P10 & §6.7, `04` §5.11 & §9.1, `18` T9/T11.1/T17, `21` §0/§2.2/§2.4/§5.8/§6/§7/§8 amendés en `R2A-00` ; skill `env-secrets` et runbooks mis à jour en `R2A-01` (et bloc borné `staging.md` en `R2A-04`)

**Échéance** : `R2A`–`R2C` avant le Lot 4 (`introduction-documents`) ; portes juridiques et `eu` avant `production` (`21` §5.8)

## D91 — Lot 3bis, jalon RUC : composants, coquille et cadres du backoffice (accord de démarrage et arbitrages)

**Sujet** : refonte KEO du backoffice (composants, coquille, cadre unique de décision), comportement serveur constant

**Arbitre** : fondateur (`F0`), `architecte` (`archives/jalons/ruc/modele-archi.md`), `expert-ux` (`archives/jalons/ruc/modele-ux.md`)

**Statut** : **Tranchée le 2026-11-28**, **réalisée le 2026-11-30** (clôture ; code : `RUC-01` à `RUC-08`, `fix-1` à `fix-7`)

**Énoncé** :
(1) **F0, réponse du fondateur du 2026-11-28, mot pour mot : « F0 : 1. Oui, démarrage accordé, sans avancer R2B ni R2C en même temps dans le même dossier. 2. Rouge. 3. Un seul fil. 4. Accordé par principe ; liste fermée issue de A, que je valide avant le commit 00 ; tout effet hors liste arrête le jalon. 5. Pile Supabase locale disponible. 6. Oui, chevron au repos sur toute pastille à menu, membres et backoffice. »**
(2) **Couleur des retards (`RU-39`)** : rouge, par `--color-bo-sla-overdue-text` (alias de `feedback-error-text`), créé par `RUC-04`.
(3) **Effets sur les écrans non migrés** : liste fermée de `modele-archi.md` §5, corrigée par `modele-ux.md` §8 (pastille « Filtres » sans chevron comprise), validée par le fondateur par la commande « /jalon-run ruc valider 00 » ; tout effet hors liste arrête le jalon.
(4) **Choix d'`architecte` et d'`expert-ux`** : écrits dans les deux modèles et reportés dans `17b` et `22-refonte-ux-ui/` (`02a` à `02c`, `06a` §5, `06b` §7) ; `RU-20` reste régie par D88.
(5) **Budget e2e dépassé** (invariant 14, `R05` §7 : 20 s) : 21,4 s en brut au dernier push (run 46314314270 : cas neufs 16,8 s, cas allongés ou renommés 4,6 s), 30,4 s au run 46307316435 ; 19,3 s en estimation normalisée. **Réponse du fondateur du 2026-11-29, mot pour mot : « dépassement du budget e2e accordé »**, donnée avant la mesure de clôture (`archives/jalons/ruc/run.md` § Mesures de clôture). Plafonds tenus ; le budget des jalons suivants ne change pas.

**Conséquences** : backoffice en français seul (D36 reste ouverte) ; aucun changement d'API, de base, de droit, de verrou ni de journal.

## D92 — Défilement du backoffice dès 1 024 px : la zone de travail, pas la fenêtre (RUC-A2)

**Sujet** : la bande de tête (0 à 2 bandeaux permanents, à la ligne) recouvre la colonne de décision collée (U-J1), qui n'a ni borne ni défilement propre (U-J2) ; correction en CSS seul

**Arbitre** : `architecte` (`archives/jalons/ruc/modele-defilement.md`) ; fondateur pour les effets E-a et E-b

**Statut** : **Tranchée le 2026-11-29**, **réalisée le 2026-11-29** (code : `RUC-fix-1`)

**Énoncé** :
(1) **Écartée : la fenêtre comme défilement.** La colonne devrait se caler sous une bande de hauteur variable, que seul JavaScript mesure (`17b` §1.7, RU-20 : aucune longueur en JavaScript).
(2) **Retenue : dès 1 024 px, la zone de travail défile sous la bande, pas la fenêtre**, sur toute page du backoffice. Cadre de la hauteur de la fenêtre (rangées `auto 1fr`) ; un `div` de présentation autour de `main` (ni rôle, ni attribut, ni gestionnaire) couvre la colonne 2 et défile, barre au bord droit sous la bande ; `main` inchangé (borne, lueur, retraits). Sous 1 024 px, rien ne change.
(3) **Jetons dérivés `-bo-`, aucune valeur neuve** : hauteur de la zone (`100cqb`, la zone conteneur de taille) ; décalage collant de C59 = `--spacing-6`, le retrait haut de `main` (`E05` l. 39 et `modele-ux` §5.1 moins la bande, sortie du défilement) ; borne de la colonne = hauteur de la zone moins deux décalages, défilement propre.
(4) **Haut de page à la navigation gardé** : les enfants directs de `main` portent une marge de défilement égale à la hauteur de la zone, pour que l'amenée en vue de Next.js (16.4.6) ramène la zone en haut, comme la fenêtre aujourd'hui.
(5) **Effets** : liste fermée de `archives/jalons/ruc/fix-1.md`, plus E-a (la molette, pointeur sur le rail ou la bande, ne fait plus défiler la page) et E-b (à l'arrivée par une adresse, sans focus, les touches de défilement n'agissent qu'après un clic ou un Tab dans la zone). **Réponse du fondateur du 2026-11-29, mot pour mot : « /jalon-run ruc A2 oui, E-a et E-b acceptés ».** Tout autre effet arrête le jalon.

**Conséquences** : `17b` §1.7 (ligne « Défilement ») ; région dense, fiche (jamais collante) et page gardée de C67 inchangées (`modele-defilement.md` §3) ; U-P3 soldé pour la bande, à revérifier en revue R ; aucun changement d'API, de base, de verrou ni de journal.

## D93 — Lot 3bis, jalon RUD : lectures d'API additives que les maquettes affichent (RU-21, option B)

**Sujet** : accord de démarrage du code de RUD (D87 : accord distinct par jalon) et arbitrages des lectures additives servies par `apps/api` et `packages/contracts` avant les écrans RUE à RUK ; arbitrages écrits dans `archives/jalons/rud/modele-archi.md` (`architecte`), `modele-secu.md` (`expert-cybersecurite`) et `modele-matching.md` (`expert-matching`), reportés dans `02` §9.4, `03` §3.7 et P7, `04` (§4.3, §5.5, §11), `06` RG15, RG17, RG73, RG74, `09` RG98, `15` RG42, RG50, `22-refonte-ux-ui/06a` §6 et `06b` §5, §7

**Arbitre** : fondateur (F0), `architecte` (lectures, contrats, migrations), `expert-cybersecurite` (relecture, veto), `expert-matching` (RU-25)

**Statut** : **Tranchée le 2026-11-30**, **réalisée le 2026-12-02** (clôture ; sélection jointe codée, `0338` ; désactivation au Lot 5, avis RGPD avant `production` ; code : `RUD-01` à `RUD-08`, `RUD-07a`)

**Énoncé** :
(1) **F0, réponse du fondateur, mot pour mot : « 1 oui, 2a, 3 oui, 4 oui aux deux, 5 oui » (2026-11-30)**, aux cinq questions de `archives/jalons/rud/F0.md` : **Q1** accord de démarrage, lectures d'API additives, aucun écran, un seul fil (RUD, puis RUE) ; **Q2 (a)** RU-22, sélection jointe (`10` RG61.1 à RG61.6) codée en `RUD-08` : contrat, migration, lecture côté agent (file 9) ; **Q3** RU-22, désactivation et transfert d'un compte interne (E21-Q17) au **Lot 5**, E21.5 livré sans ce geste (écart, `06b` §7) ; **Q4 (i)** `RUD-03` sert au backoffice le nom légal et les pseudos du créateur sous le journal `15` RG40, avis `expert-conformite-rgpd` inscrit « avant production » ; **Q4 (ii)** E16-Q06, liste des inscrits : nom public ou alias seul, aucune adresse ; **Q5** pile Supabase locale disponible pour `test:db`
(2) **Lectures (`architecte`)** : les vingt et une questions de RU-21 et les compléments de `06b` §5 servies, en partie servies ou retirées de l'écran (index : `modele-archi.md` §10 ; réponses : `06a` §6) ; route neuve plutôt qu'enum élargi (`overviewQueueCodeSchema`) ; champ ajouté = clé nouvelle `nullable()` ; route neuve : zod, inventaire T14, `SET LOCAL ROLE`, 404 identique, `no-store` ; aucun montant, taux, net, devise, budget, tarif, e-mail, téléphone ni adresse ; migrations `0335` (03, visuels), `0336` (06), `0337` (07), `0338` (08), en ordre de commit (EC-RUD-A-1)
(3) **Sécurité (`expert-cybersecurite`)** : **aucun veto** ; volet visuel accordé ; amendements S-1 (porte du visuel à trois arguments, compte de l'URL), S-2 (`publicName` nul sur une réponse filtrée par adresse ou fragment), S-3 (page de marque : chaque issue rendue et validée), S-4 (sélection jointe recréée depuis `0327`, D85 gardée), S-5 (résumés de liste sur les seules lignes visibles), S-6 (`creator_layer_a` à l'agent, assertion des appelants) ; précisions S-7 à S-10 ; tests RUD-T ; I-4 sur `0335` à `0338`
(4) **RU-24** (part `architecte` et `expert-cybersecurite`) : page de la marque sous une campagne visible et ouverte, au plus 10 campagnes de cette marque que ce créateur voit, chaque lecture journalisée (`brand_page`) et comptée ; aperçus internes en lecture seule (E05-Q05, E06-Q05, E17-Q03), aucun lien du backoffice vers `apps/web` ; aperçu de la marque par elle-même (E10-Q17)
(5) **RU-25** (part `expert-matching`) : deux faits fermés, `topic` et `audience_country`, calculés à la lecture par une fonction pure unique (`comparedFactsOf`, `apps/api`), sur l'instantané servi et la vitrine publiée propre du créateur ; aucun score, chiffre ni stockage (D11) ; E15 sans fait comparé
(6) **RU-42** (part `expert-cybersecurite`) : vignettes du portfolio au geste, une ligne `profiles.visual_read` par visuel ; couverture d'E13 chargée avec la carte (vitrine publiée seule)

**Ce qui reste ouvert** : avis `expert-conformite-rgpd` avant `production` sur E06-Q04 (nom légal et pseudos dans la fiche) et sur la sélection jointe absente de l'export du créateur (EC-RUD-S-3) ; EC-RUD-A-2 (`last_seen_at` jamais écrite, Lot 5), EC-RUD-A-3 (`GET /v1/me/campaigns` non paginée, Lot 6), EC-RUD-S-1 (mémoire des couvertures d'E13, mesure à RUK), EC-RUD-S-2 (débit backoffice de la porte du visuel, L2BS-6) ; RU-40 pour la part `product-owner` ; libellés des faits comparés (`expert-marketing`)

**Conséquences** : spécifications amendées par `RUD-00` avant tout code (règle d'or) ; aucun écran, composant ni spec e2e touché, sauf l'appelant du site web retiré (`RUD-07a`) ; revue groupée R et attestation I-4 avant `production` (D71)

**Échéance** : avant le Lot 4

## D94 — Lot 3bis, jalon RUE : entrée, accueils et compte (accord de démarrage et arbitrages)

**Sujet** : accord de démarrage du code de RUE (D87 : accord distinct par jalon) et arbitrages des seize écrans de l'entrée (E11.1 à E11.7), des deux accueils (E01.1, E01.2) et du compte (E20.1 à E20.7), plus les écrans sans maquette de leur périmètre ; arbitrages écrits dans `archives/jalons/rue/modele-po.md` (`product-owner`), `modele-archi.md` (`architecte`), `modele-ux.md` (`expert-ux`) et `modele-secu.md` (`expert-cybersecurite`), reportés dans `17` §0, §2.3 à §2.5, §3.1, §3.4, §3.5, §4.1, §5.1, §6.0 à §6.4, `05` RG2, RG67, RG115, `20` §11.5, §11.8, `18` §12.8, `22-refonte-ux-ui/06a` (RU-02, RU-29, RU-38) et `06b` §4, §7

**Arbitre** : fondateur (F0), `product-owner` (règles), `architecte` (mécanique), `expert-ux` (composants et formes), `expert-cybersecurite` (relecture, veto sur `production`)

**Statut** : **Tranchée le 2026-12-02** (F0 et arbitrages) ; code à venir (RUE-01 à RUE-09)

**Énoncé** :
(1) **F0, réponse du fondateur, mot pour mot : « oui à toutes les questions » (2026-12-02)**, aux six questions de `archives/jalons/rue/F0.md` : **Q1** accord de démarrage, le code de RUE est autorisé, un seul fil (RUE, puis RUI) ; **Q2** RU-14, textes anglais écrits par `expert-marketing` en ligne 01, relus à la recette F1 sur `staging` (recommandation, aucun arrêt de plus) ; **Q3** une seule recette F1 en fin de jalon, les seize écrans (recommandation) ; **Q4** textes réglementaires (RU-30, D87) : mention RG6 visible, `code.sent`, libellés de consentement, `sessions.help` et textes d'effacement mot pour mot, la forme seule suivant la maquette, avis RGPD au Lot 6 ; **Q5** budget e2e +20 s pour le jalon, un dépassement arrête la ligne ; **Q6** pile Supabase locale pour `pnpm test:e2e` et `E2E_VISUAL=app`
(2) **Règles, `product-owner`** : bascule des accueils au **statut servi** du profil (`draft`, `pending_review`, `rejected` : première visite ; `published` : vue active, « Bien démarrer » retirée ; `suspended` : notice neutre seule) ; **aucun délai chiffré** dans un texte membre neuf (RU-29) ; badge « vérifié » daté sur les deux accueils, `08` RG4 sans exception (E01-Q20) ; marque : ni statut ni 18 ans, corps limité à `advertiserSignupBodySchema` (E11-Q15) ; « Changer » gardé à l'étape 3 sans nouveau code (E11-Q18) ; E11.7 : « Utiliser une autre adresse » = déconnexion puis étape e-mail, jamais l'étape e-mail avec une session ouverte (E11-Q22) ; compte : nom commercial en lecture seule pour la marque, statut déclaré au créateur seul (E20-Q1, Q2) ; médiation de l'entrée retirée (E11-Q4) et repli de la suppression (E20-Q16, D72) : écarts du fondateur de D87, écrits ; **aucune route, aucun champ**
(3) **Architecture, `architecte`** : lien interne par un **délégué de clic** (`client-links.ts`, `ClientLinks.tsx`), jumeaux livrés et backoffice intacts ; choisir une porte = **bouton**, jamais un lien ; enregistrement au fil du compte à la pause (langue et statut 600 ms, pays 1 500 ms), un appel en vol, `companyName` jamais envoyé ; données jointes par écran sans route neuve ; retraits (`signup.success`, `auth.goToSpace`, `MemberHome`, `ScoreGauge` en accueil) avec leur dernier appelant ; C65 livré en 07 (EC-RUE-A-1) ; RUBS-4 et RUBS-5 reportés au premier champ ou `href` servi (RUF) ; comparaison visuelle locale seule (RUAT-3)
(4) **UX, `expert-ux`** : **aucun token neuf** (inventaire en `modele-ux.md` §4) ; dates en quatre usages (ligne jour et mois, fait daté `medium`, échéance, session) ; badge en phrase entière sous le statut ; `FreshCode` gardé dans la section sans carte ; « Étape n sur 3 » à l'inscription seulement ; retour de la page-menu masqué dès 1 024 px ; écrans sans maquette représentés par C50 (`modele-ux.md` §6)
(5) **Sécurité, `expert-cybersecurite`** : **aucun veto**, accord sous conditions ; `code.sent` gardé, E11.7 par `POST /v1/auth/logout` (cette session seule), **vingt-six clés gelées** (neuf de `auth.json`, dix-sept de `account.json`) aux valeurs de `78d36cc6`, FR et EN ; adresse validée en local avant tout code frais ; **I-4** attendu pour 03, 04, 07, 08, 09

**Ce qui reste ouvert** : RU-14 (relecture EN à F1) ; RU-02 pour le juriste (D34) et la carte photo, hors RUE ; avis `expert-conformite-rgpd` et juriste avant `production` (RU-30, D63) ; écarts E01-Q20, E11-Q15, E11-Q18 : accord du fondateur à F1 (`06b` §7)

**Conséquences** : spécifications amendées par `RUE-00` avant tout code (règle d'or) ; `06a` : « État » de RU-29, RU-38 et RU-02 pour la part de l'arbitre ; revue groupée R et attestation I-4 avant `production` (D71)

**Échéance** : avant le Lot 4

## D95 — Lot 3bis, jalon RUI : vérifications et page de marque (accord de démarrage et arbitrages)

**Sujet** : accord de démarrage du code de RUI (D87 : accord distinct par jalon) et arbitrages de E14.1 à E14.4, E05b.1 et du parcours « Marque vérifiée » sans maquette (E18 §10) ; arbitrages écrits dans `archives/jalons/rui/modele-po.md` (`product-owner`), `modele-archi.md` (`architecte`), `modele-ux.md` (`expert-ux`) et `modele-secu.md` (`expert-cybersecurite`), reportés dans `17` §4.2, §5.3, §5.6, §6.0, `08` §J, `18` §12.8, `22-refonte-ux-ui/06a` (RU-02, RU-14, RU-29, RU-30, RU-40) et `06b` §4, §7

**Arbitre** : fondateur (F0), `product-owner` (règles), `architecte` (mécanique), `expert-ux` (composants et formes), `expert-cybersecurite` (relecture, veto sur `production`)

**Statut** : **Tranchée le 2026-12-04** (F0 et arbitrages) ; code à venir (RUI-01 à RUI-06)

**Énoncé** :
(1) **F0, réponse du fondateur, mot pour mot : « 1 oui, un seul fil ; 2 oui ; 3 oui ; 4 oui ; 5 a ; 6 OK ; 7 oui » (2026-12-04)**, aux sept questions de `archives/jalons/rui/F0.md` : **Q1** accord de démarrage, un seul fil (RUI, puis RUF) ; **Q2** RU-14, textes anglais écrits en 01 et relus à F1 ; **Q3** une seule recette F1 ; **Q4** textes du badge (RU-30, D34) mot pour mot et visibles, toutes les négations, jamais le nom d'un fichier ; **Q5 (a)** lien « Voir la page de la marque » à la fiche actuelle, repris par RUG-08 ; **Q6** budget e2e +20 s ; **Q7** pile Supabase locale
(2) **Règles, `product-owner`** : « Mes vérifications », 2e entrée de « Compte » du créateur seul, parent des trois parcours (E14-Q1) ; **aucune visite n'ouvre une demande ni un code** (E14-Q2) ; propriété en **deux écrans**, audience en **une page** ; aucun délai chiffré, `verif.request.pending` perd sa seconde phrase (RU-29) ; badges mot pour mot et datés (RU-02, E05b-Q6) ; page de marque : 3 cases au plus, ni accroche ni ancienneté, ligne de campagne sans réseau, format ni pays, « votre commercial INFLUXX organise la mise en relation » (E05b-Q4, Q9) ; consigne de propriété par réseau (E14-Q6) ; « Marque vérifiée » à règles inchangées ; `06` non amendé
(3) **Architecture, `architecte`** : **ni route d'API, ni champ, ni migration, ni token** ; routes web `compte/verifications` et `campagnes/[id]/marque` ; lectures composées (une seule `brand-campaigns` par affichage) ; vues pures hors composant ; C52 et C64 ; `V/CodeBox` retiré en 06 ; seule exception à l'invariant 2 : le cas `test:db` de RUDT-6 (05) ; EC-RUI-A-1
(4) **UX, `expert-ux`** : gabarit E14 sans carte ; textes du badge ouverts ; badge seul en première rangée de l'encadré de la page de marque ; aucun token, couleur ni icône neufs ; EC-RUI-B-1, B-2
(5) **Sécurité, `expert-cybersecurite`** : **aucun veto** ; ouverture et code au seul bouton ; **67 clés gelées** aux valeurs de `fe1cfe8e`, FR et EN (`verif.advertiser.disclaimer` telle quelle) ; **nom de fichier jamais lu, pas même pendant l'envoi** (E14-Q5) ; **le repli maquetté de E14.3 (CA02) devient une section ouverte**, écart soumis à F1 ; 2 unités de seau par affichage de la page de marque ; **I-4** pour 02, 03, 05, 06

**Ce qui reste ouvert** : E14-Q7 (`expert-marketing`, 01) ; écarts de maquette marqués « F1 » (accord du fondateur, puis `06b` §7) ; RU-14 (relecture EN à F1) ; avis juriste (D34) et `expert-conformite-rgpd` avant `production` ; distinction « à rafraîchir » du badge de marque (aucun champ servi, reliquat à inscrire à la clôture)

**Conséquences** : spécifications amendées par `RUI-00` avant tout code (règle d'or) ; revue groupée R et attestation I-4 avant `production` (D71)

**Échéance** : avant le Lot 4

## D96 — Lot 3bis, jalon RUF : profils créateur et marque en assistants (accord de démarrage et arbitrages)

**Sujet** : accord de démarrage du code de RUF (D87) et arbitrages des 15 écrans E03.1 à E03.8 et E10.1 à E10.7 ; arbitrages écrits dans `archives/jalons/ruf/modele-po.md` (`product-owner`), `modele-archi.md` (`architecte`), `modele-ux.md` (`expert-ux`) et `modele-secu.md` (`expert-cybersecurite`), reportés dans `17` §4.2, §5.2, §5.3, `07`, `06`, `18` §12.8, `22-refonte-ux-ui/06a` (RU-32, RU-33) et `06b` §4, §7, §8

**Arbitre** : fondateur (F0), `product-owner` (règles), `architecte` (mécanique), `expert-ux` (formes), `expert-cybersecurite` (relecture, veto sur `production`)

**Statut** : **Tranchée le 2026-12-05** (F0 et arbitrages) ; code à venir (RUF-01 à RUF-09)

**Énoncé** :
(1) **F0, réponse du fondateur, mot pour mot : « oui à tout, 2 à F1, 7a, pile disponible » (2026-12-05)**, aux questions de `archives/jalons/ruf/F0.md` : démarrage (15 écrans, C44 à C46, un seul fil) ; textes anglais relus à F1 ; une seule recette ; places de RU-26 validées sur capture ; règles amendées comme les maquettes (action en fin d'assistant, jauge retirée des profils, étiquette par étape) ; « à compléter » dit en mots ; aperçu de marque rendu (7 a) ; aucune route, champ ni migration, hors cas `db-tests` de preuve ; budget e2e +20 s ; pile Supabase locale
(2) **Règles, `product-owner`** : manques = `missingRequired`, jamais recalculés ; « compte vérifié » hors étape ; écran par état ; format décoché jamais envoyé ; « complet » d'un réseau et tranches du seul compte principal ; aucun délai chiffré ; refusé = « À corriger » ; fonction publique, prénom révélé, coordonnées et site internes
(3) **Architecture, `architecte`** : `?step=` par `history.pushState`, brouillon gardé et `flush()` ; table étape par champ ; pages transitoires de 02 à 08 ; C44, C45, C46 ; réseau d'un format au préfixe du code ; aperçu selon le rôle ; **aucune route, aucun champ, aucune adresse, aucun `href` servi**
(4) **UX, `expert-ux`** : segments en liens, `todo` après l'étape courante ; marque refusée : arrivée sur E10.6 ; vérification en lecture au profil, gestes à E14.1 ; replis et étiquettes ; **aucun token neuf** ; `--color-border-selected` gardé (`EC-RUF-B-1`)
(5) **Sécurité, `expert-cybersecurite`** : **aucun veto** ; **16 clés gelées** (valeurs de `2533fdde`), visibles sans geste ; cas RUF-T6 (domaine du site marqueur de T1, 08) ; aucun `href` ni `src` servi ; aperçu sans lecture de `/v1/me/brand-profile` ; **I-4** pour 02, 04, 06, 08, 09

**Ce qui reste ouvert** : textes (`expert-marketing`, 01) ; écarts de `06b` §8 (accord du fondateur à F1) ; places sur capture et RU-14 à F1 ; score de marque plus vu de la marque (à dire à F1) ; avis juriste (D34) et `expert-conformite-rgpd` avant `production` (Lot 6)

**Conséquences** : spécifications amendées par `RUF-00` avant tout code (règle d'or) ; revue groupée R et attestation I-4 avant `production` (D71)

**Échéance** : avant le Lot 4

## D97 — Lot 3bis, extension RUF-X : profil en trois moments, étapes en troisième niveau de la colonne

**Sujet** : demande du fondateur après la recette F1 de RUF (2026-12-06) : un profil complet s'ouvre sur ce que voit l'autre partie, plus sur une relecture ou une liste de lignes ; les étapes de l'assistant passent dans la colonne de gauche ; l'entête des lignes de réseau (C44) dit ses statuts. Maquette validée : `archives/jalons/ruf/maquettes/profil-definitif.html` (variante A, 15 hypothèses, tableau de textes, « Ce que le code devra faire ») ; prototypes `c44-reseaux-statuts.html`, `profil-sous-menu.html`

**Arbitre** : fondateur ; formes : `expert-ux` ; mécanique et source des icônes de réseau : `architecte` ; textes de vérification neufs : juriste (D34) ; relecture : `expert-cybersecurite` (veto sur `production`)

**Statut** : **Tranchée par le fondateur le 2026-12-06**, mot pour mot : « oui aux trois (décisions, lignes fix-11 à fix-13, source des icônes à l'architecte), refusé et suspendu comme proposé », avec ses précisions (aperçu pour un profil complet, étapes en sous-menu pendant l'assistant et la modification seulement, refusé avec « Modifier », suspendu et en attente sans « Modifier », variante A partout) ; les 15 hypothèses de la maquette sont validées ; code à venir (RUF `fix-11` à `fix-13`). **Amende D74 (SN-B) sur un seul point** : un **troisième niveau** existe, les étapes de l'assistant de profil, imbriquées sous la sous-entrée « Mon profil » / « Mon profil de marque » ; le reste de D74 est inchangé (un seul `<nav>`, sous-entrées dans l'entrée active seulement, page-menu sous 1 024 px, rien dans la barre du bas, un seul `aria-current`, rien à mémoriser, D37). **Amende D96** et ses modèles : `modele-archi.md` §1 (table de résolution ; `flush()` « sans attente »), `modele-ux.md` §1 (« E10.7 garde ses segments »), §3 (E03.6, E03.7), §6 (C44 « plusieurs à la fois »)

**Énoncé** :
(1) **Trois moments, déduits de l'état serveur seul, sans mémoire de visite.** **Moment 1** (assistant) : brouillon dont une étape a un manque (`missingRequired`, jamais recalculé), arrivée sur la première étape avec manque. **Moment 2** (« Mon profil » = l'aperçu « Ce que voit une marque », écran 15 de `docs/audit-ux-ui/prototypes/`) : brouillon complet, refusé et publié **avec** un lien « Modifier » par élément ; en attente de validation et suspendu **sans aucun** « Modifier » (profil gelé, `frozen.*`). **Moment 3** (modifier un élément) : `?step=n` hors moment 1, l'étape seule dans le cadre de l'assistant, pied « Revenir à mon profil », focus rendu au « Modifier » d'origine ; ignoré en attente et suspendu (aperçu). Un brouillon complet qui perd un champ obligatoire repasse au moment 1 à la visite suivante ; pendant la saisie, rien ne bascule
(2) **Colonne (≥ 1 024 px)** : aux moments 1 et 3 seulement, les étapes (créateur 5, marque 3) s'affichent en retrait sous « Mon profil » / « Mon profil de marque », liste de liens nommée « Étapes » (`wizard.stepsLabel`) : forme d'état + numéro + libellé court + mot d'état (`wizard.stepState` : En cours, Faite, À compléter, À venir), même source que C41 (`stepStatesOf`) ; « Mon profil » devient ancêtre (sans `aria-current`) ; l'étape affichée porte le seul `aria-current="page"`. « Vérifier et publier » (marque : « Vérifier et envoyer ») au moment 1 seulement, vers l'aperçu avec la liste des manques (C20, « Publier » inactif). Moment 2 et toute autre page : aucune étape
(3) **C41** : segments **masqués dès 1 024 px** au moment 1 (la colonne les remplace), gardés dessous ; **absents au moment 3 à toute largeur** (E03.8 et **E10.7**) ; **titre constant** : `h1` « Mon profil » / « Mon profil de marque » (`page.title`) à tous les moments, `wizard.title` et `wizard.editTitle` retirées, `wizard.draftLead` sous le `h1` en brouillon ; l'entrée de colonne de la marque devient « Mon profil de marque » (`account:nav.accountProfile`) ; tailles du `h1` inchangées par composant (20 px dans l'assistant, 28 px sur l'aperçu), unification au Lot 6bis
(4) **Aperçu créateur** : **remplace E03.6 (relecture) et la liste de lignes d'E03.7** ; `h1` « Mon profil » ; en brouillon complet et refusé, bloc « Publier » en tête (compte vérifié, visibilité, « Publier mon profil ») ; puis l'aperçu actuel, onglets compris ; champs internes absents de l'aperçu, relus dans leur étape ; `/compte/profil/apercu` et son équivalent anglais **redirigent** vers « Mon profil » ; clés `lines.*`, `recap.*` (sauf `recap.edit`), `preview.back`, `wizard.profileAnnounce` retirées si aucun autre écran ne les lit
(5) **Marque** : moments 1 et 3 décidés (sous-menu de trois étapes, E10.7 sans segments) ; E10.6 garde ses lignes, sans étapes dans la colonne ; **l'aperçu de marque « Ce que voit un créateur » à la place d'E10.6 est reporté après RUF** (jalon à désigner)
(6) **C44, variante A** : ligne 1 = icône du réseau (décorative, `currentColor`, repli `Globe`) + nom, étoile, chevron ; ligne 2 = `ul` liée par `aria-describedby` : un état de ligne, puis au plus deux vérifications (compte, puis audience), libellés gelés `verif.badge.*` mot pour mot, jamais « Non vérifié » ; textes neufs « Vérification du compte / de l'audience demandée le {date} » et « … à reprendre », **soumis au juriste avec D34** ; **une seule ligne ouverte** (`fix-10`), saisies gardées ; pastille d'état de droite retirée. Icônes de réseau à E03.3 et E03.4 seulement ; **Source des icônes soldée (`architecte`, 2026-12-06, `archives/jalons/ruf/modele-icones.md`) : tracés Simple Icons CC0 recopiés, sans dépendance ; LinkedIn et inconnu en `Globe` ; taille et LinkedIn au juriste avant `production`.** Jamais les couleurs des marques ; neuf glyphes recopiés dans `network-glyphs.ts`, composant `NetworkIcon` (RUF `fix-13`)
(7) **Sauvegardes** : les boutons du cadre (étape, Continuer, Précédent) attendent la fin des sauvegardes en vol avant de changer d'étape (`EC-RUF-fix-9-1`, contre « sans attente » de `modele-archi.md` §1)
(8) **Bornes** : **aucune lecture serveur nouvelle**, aucune route d'API, aucun champ, aucune migration ; aucun token neuf (deux icônes `lucide-react` ajoutées à `icons.ts` : `CircleDot`, `CircleDashed`) ; clés gelées de D94, D95, D96 intactes ; aucun montant, taux ni tarif (D48, D78) ; forme + mot, jamais la couleur seule (WCAG AA)

**Ce qui reste ouvert** : avis du juriste (D34) sur les deux textes de vérification neufs, sur la proximité logo du réseau + « vérifié », sur LinkedIn et sur la taille des logos (minimum de la charte d'Instagram : 29 px, défaut 20 px) ; jalon de l'aperçu de marque (`chef-de-projet`, puis fondateur) ; icônes de réseau ailleurs (« Mes vérifications », recherche, C46) : décision d'ensemble après recette ; `visibility.on` sur un profil publié (variante proposée, relecture D48)

**Conséquences** : `02` §21.5 point 3 et `20` §11.8 (sous-entrée de navigation) amendés ; `CLAUDE.md` §4 et §9 à amender par l'agent principal sur accord du fondateur ; `22-refonte-ux-ui/06b` §7 (écarts accordés) ; annexe de RUF § Extension RUF-X ; lignes `fix-11` à `fix-13` de RUF ; revue groupée `testeur` + `expert-cybersecurite` et attestation I-4 avant `production` (D71)

**Échéance** : avant la clôture de RUF

## D98 — Lot 3bis, jalon RUG : campagnes, assistant, liste, fiches, fil (accord de démarrage et arbitrages)

**Sujet** : accord de démarrage du code de RUG (D87) et arbitrages des 11 écrans E07.1 à E07.7, E12.1, E18.1, E08.1, E08.2 et de l'aperçu « Ce que voit un créateur » ; arbitrages écrits dans `jalons/rug/modele-po.md` (`product-owner`), `modele-archi.md` (`architecte`), `modele-ux.md` (`expert-ux`) et `modele-secu.md` (`expert-cybersecurite`), reportés dans `17` §4.3, §4.9, §5.5, §5.6, `09` RG4, RG6, RG16, RG80, RG110, `11` RG15, RG16, `02` §21.5, `20` §11.8, `18` §12.8, `22-refonte-ux-ui/06a` (RU-29, RU-32, RU-35) et `06b` §4, §7, §8

**Arbitre** : fondateur (F0), `product-owner` (règles), `architecte` (mécanique), `expert-ux` (formes), `expert-cybersecurite` (relecture, veto sur `production`)

**Statut** : **Tranchée le 2026-12-07** (F0 et arbitrages) ; code à venir (RUG-X1, RUG-02 à RUG-09). **Réalise D86** (brouillon avant publication du profil). **Amende D97** (troisième niveau de la colonne étendu à la campagne) et D96 (`?step=` étendu à la campagne)

**Énoncé** :
(1) **F0, réponse du fondateur, mot pour mot : « oui aux 4 points » (Q4 a, Q6, Q8, Q9), puis « oui à tout » (Q1, 2, 3, 5, 7, 10) (2026-12-07)**, aux questions de `jalons/rug/F0.md` ; Q11 : pile Supabase locale active (constat). Sens : démarrage (11 écrans, aperçu, C53 membre, un seul fil) ; textes anglais relus à F1 ; une seule recette ; colonne (D97) en variante a, étapes de l'assistant de campagne en troisième niveau sous « Campagnes », segments masqués dès 1 024 px ; règles amendées comme les maquettes (envoi sur « Vérifier » seul, aperçu et RG80 hors du formulaire, étiquette de couche par bloc, récapitulatif de la maquette plus le délai de validation, fiche E18 de la maquette complétée par l'aperçu) ; fil : tri `recent` gardé, carte RG15 amendée, fiche close : réponse unique gardée (RG24) ; « Votre commercial vous présente les candidatures » (E07-Q25) retirée jusqu'au Lot 4 ; aucune route, champ ni migration, hors test base CA2-bis, `db-tests` de preuve si S et table étape par champ si A ; X1 (logique d'étape partagée, RUFT-12) avant le troisième assistant ; budget e2e +20 s contre le run 47750672053
(2) **Règles, `product-owner`** : format décoché retiré de la charge et gardé tant que la page reste ouverte ; reprise à la première étape avec manque ; profil non publié : le bouton d'envoi est remplacé par l'explication D86, `suspended` neutre ; aucun délai chiffré ; `contact` : `refusal.contact` sans « Corriger » ; « Reprendre » si la marque a mis en pause seulement ; « Clôturée » partout ; carte RG15 amendée, **le badge gardé avec sa date** ; tri `recent`, deux tris
(3) **Architecture, `architecte`** : `?step=` (`1` à `5`, `verifier`) par `history.pushState`, `flush()` ; **table étape par champ en `apps/web`, domaine intact**, ordre servi intact ; colonne sous « Campagnes » ; E18 hors `CampaignReadBody` ; carte de E07.6 de `creator-view` seul ; C53 membre ; **aucune route, aucun champ, aucune adresse**
(4) **UX, `expert-ux`** : cadre C41 et colonne ; classement d'écran par nombre de choix servis ; notice D86 par état ; carte sans marque publiée à la plaque « Votre marque » ; bloc « Pour candidater » ; **aucun token neuf** ; bascule « Aperçu » des étapes 1 et 3 non construite (EC-RUG-B-1)
(5) **Sécurité, `expert-cybersecurite`** : **aucun veto** ; **8 clés gelées** (valeurs de `70c12594`), visibles sans geste ; **date du badge gardée** (`06` RG53) ; nature et nombre de créateurs **publics, hors C24** (S-1) ; ni notes ni budget total sur E18 (S-3) ; « réservée aux profils vérifiés » : aucun champ servi, jamais rendue (S-8) ; déclaration RG85 de la base, case décochée à chaque arrivée ; fiche close : accord ; **I-4** pour 02, 04, 05, 07, 08, 09

**Ce qui reste ouvert** : textes (`expert-marketing`, 01) ; écarts de `06b` §8 (accord du fondateur à F1) ; RU-14 et recette à F1 ; avis du juriste (D34) sur le badge ; `expert-conformite-rgpd` avant `production` (Lot 6)

**Conséquences** : spécifications amendées par `RUG-00` avant tout code (règle d'or) ; `CLAUDE.md` §4 et §9 à amender par l'agent principal sur accord du fondateur ; revue groupée R et attestation I-4 avant `production` (D71)

**Échéance** : avant le Lot 4

## D99 — Lot 3bis, jalon RUG : retours de la recette F1 (retrait d'une campagne, photos de campagne)

**Sujet** : retours du fondateur à la recette F1 de RUG et leurs décisions (`jalons/rug/annexe.md` § Recette du fondateur (F1)) : retrait d'une campagne par la marque (fix-5, fix-6) ; photos de campagne (fix-7 à fix-12) ; sélecteur de date (fix-3) et erreurs en ligne (fix-4), sans décision ; reportés dans `09` RG3 (note), RG45, Q4 et hors périmètre, `04` §5.4, `03` §3.3

**Arbitre** : fondateur (F1, décisions et réponses) ; lecture (a) à (e) validée avec les lignes fix-3 à fix-12 ; `expert-cybersecurite` (relecture, veto sur `production`)

**Statut** : **Tranchée le 2026-12-08** ; retrait livré par fix-5 (`0339`, `POST /v1/me/campaigns/:id/withdraw`), écran par fix-6, photos par fix-7 à fix-12. **Amende D98** (« aucune route, aucun champ » levé pour ces seules lignes) et **lève les invariants 2 et 5** de la fiche RUG pour fix-5 à fix-12

**Énoncé** :
(1) **Retours F1, mot pour mot (2026-12-08)** : « Les champs date de l'assistant de campagne doivent avoir un date picker. » (fix-3) ; « La marque doit pouvoir supprimer les campagnes en brouillon et les campagnes non validées. » (fix-5, fix-6) ; « Quand un champ est mal saisi (par exemple nombre de caractères minimum requis), il doit être marqué en erreur dans la page même, sans attendre l'écran « Vérifier et envoyer ». » (fix-4) ; « La marque doit pouvoir téléverser des photos, facultatives, et ces images doivent s'afficher dans l'aperçu comme pour les profils créateur » (maquette `proto-apercu.html`, fix-7 à fix-12)
(2) **Décisions du fondateur, mot pour mot (2026-12-08)** : « Suppression = retrait journalisé : la campagne disparaît pour la marque et le créateur, la ligne reste en base marquée retirée avec auteur et date (CLAUDE.md §5 : changement de statut journalisé). Périmètre : brouillon, refusée, soumise (une soumise sort de la file du commercial). Toute campagne qui a été publiée reste non supprimable (elle se clôt). » ; « Photos : jusqu'à 3, facultatives, même stockage (R2) et même contrôle que les visuels des créateurs ; visibles dans l'aperçu « Ce que voit un créateur », sur la fiche créateur de la campagne et sur la carte C48 du fil (première photo). » ; « Placement : tous ces points sont des fix du jalon RUG, avant la revue ; ils touchent l'API, la base et les contrats pour la suppression et les photos (RUG n'y avait pas touché jusque-là : migration SQL relue, RLS, journalisation, schémas de réponse, contrats, tests `test:db`, bilingue FR/EN, jamais de montant côté créateur D78, anonymisation intacte, twin guard G8 si un composant a un jumeau backoffice, planchers `case-floors.ts`, I-4 `security-reviewed:` pour les commits sensibles). »
(3) **Réponses du fondateur (2026-12-08)** : contrôle des photos : mêmes vérifications techniques que les visuels des créateurs, plus l'examen de la campagne par le commercial dans sa file (fix-10), sans file de photos à part, **d'accord** ; stockage : **compartiment `portfolio` réutilisé**, ni compartiment `campaign-photo`, ni jeton, ni variable d'environnement neufs, clé `campaign/<photo>.webp` générée par la base (ni compte, ni marque, ni campagne dans la clé), **aucune action sur R2** ; choix acceptés : photos à l'étape 1 dans « Facultatif », pas de réordonnancement, suppression depuis « Mes campagnes » seulement, une campagne retirée disparaît aussi des listes du backoffice
(4) **Lecture retenue** : (a) retrait : `withdrawn_at` et son auteur, **hors des six états de RG3** ; refusé si `first_published_at` est posé ; campagne retirée absente de toute liste et lecture membre et agent (file 7 comprise), gardée en base, au registre (`campaign.withdrawn`, exporté) et à l'export, effacée avec le compte ; (b) contrôle des photos : vérifications des visuels (`0242` : octets reconnus, ré-encodage WebP, métadonnées retirées, poids, quotas, créneau) et examen humain avec la campagne en file 7 (RG5), refus par les motifs existants d'une photo portant une coordonnée, un code à scanner ou un montant (RG45, D78), pas de file à part ; (c) photos écrites en brouillon et refusée seulement (gel de `0303`), ordre de dépôt sans réordonnancement, servies aux créateurs depuis l'instantané publié (`0308`), étape 1 de E07, pli « Facultatif » ; (d) stockage : compartiment `portfolio` réutilisé, aucune création de compartiment ni de jeton, aucune action du fondateur avant la recette ; (e) invariants 2 et 5 de la fiche levés pour fix-5 à fix-12, RUG-T3 étendu aux seuls appels neufs, listés
(5) **Mécanique du retrait (fix-5)** : porte `campaigns.withdraw_own_campaign` au modèle de `close_own_campaign` (brouillon, refusée, `pending_review` jamais publiée ; sinon 55000 `campaign_not_withdrawable`) ; entrée ouverte de file 7 `withdrawn`, prise en charge levée, décision ensuite refusée (`entry_closed`) ; après retrait, la campagne est inconnue de toute route (404, T14)
(6) **Retours F1 du 2026-12-09, mot pour mot** : « Je veux que l'upload des photos soit après le "Résumé public" de la premiere page de la création de campagne et que ce cham apparaisse tout le temps meme si c'est facultatif » (fix-13) ; « je veux egalement que dans la page recapitulatif de chaque campagne […] les photo soient affiché s'il y en a » puis « ajoute la galerie à la vérification aussi » (fix-14). **Lecture** : les photos quittent le pli « Facultatif » de l'étape 1 et suivent le résumé public, toujours affichées, titre suivi de « (facultatif) » comme la date de livraison (**amende (4)(c)**, « pli « Facultatif » ») ; la fiche E18.1 de la marque montre la galerie C34 de l'aperçu sous son en-tête, et « Vérifier et envoyer » (E07.6) sous la carte C48, quand la campagne a des photos, chacune lue une fois par la route de la marque. Aucune route, aucun champ, aucune clé neuve.

**Ce qui reste ouvert** : F1 Q2 à Q5 (recette refaite après les fix) ; textes (`expert-marketing`, 01) ; `expert-conformite-rgpd` avant `production` (Lot 6)

**Conséquences** : `09` RG3 (note), RG45, Q4 et hors périmètre amendés, `04` §5.4 et `03` §3.3 annotés ; `CLAUDE.md` intact ; budget e2e +16 s ; revue groupée R et attestation I-4 (porte, politiques, code d'audit, puis photos) avant `production` (D71)

**Échéance** : avant la revue de RUG

## D100 — Lot 3bis, jalon RUR : étape 3 du profil créateur, les réseaux en liste et une page par réseau

**Sujet** : demande du fondateur, validée le 2026-12-10 : l'étape 3 de l'assistant de profil créateur (« Vos réseaux et vos chiffres », E03.3, `?step=3`) cesse d'être un accordéon (C44, une ligne ouverte à la fois) ; elle devient une liste de réseaux, dont chaque ligne mène à une page dédiée au réseau qui reprend exactement les champs et comportements de la ligne ouverte d'aujourd'hui. Spécification : `archives/jalons/rur-reseaux-en-pages.md` (RG120 à RG139 et CA75 à CA94 réservés dans `07`)

**Arbitre** : fondateur ; règles : `product-owner` ; mécanique de l'adresse et du focus : `architecte` ; formes : `expert-ux` ; textes : `expert-marketing` ; relecture : `expert-cybersecurite` (veto sur `production`)

**Statut** : **Tranchée le 2026-12-10** (fondateur), proposée le même jour par `product-owner` ; arbitrages du fondateur, mot pour mot : « suis tes recommandations » (adresse, colonne, enregistrement, ajout, moments), puis, sur Q1 à Q4 de la fiche : « oui, je valide les quatre recommandations » (Q1 RUR avant RUH, révisée le même jour : « je voudrais ajouter cette fonctionnalité au jalon ruh » : RUR devient la ligne RUH-11b, avant RUH-12 ; Q2 pied inchangé ; Q3 vérifications datées gardées sur la ligne ; Q4 mention « Compte principal » en lecture sur la page). **Amende C44** (« une seule ligne ouverte », D97 (6), `fix-10`) à E03.3 ; **précise D96** (`?step=` étendu d'un paramètre `network`, envoi inchangé) et **D97** (moments 1 et 3, colonne à trois niveaux inchangée). Le jalon RUH, qui réservait D100 pour son commit 00, prend le numéro suivant (sa consigne `ruh/00.md` le prévoit)

**Énoncé** :
(1) **Liste (E03.3)** : une ligne par ligne de réseau, sans dépliage ni champ de saisie ; chaque ligne : icône et nom du réseau, pseudo en texte simple s'il existe, état en mots (« Complet », « À compléter », « Lien à corriger », « Chiffres du {date} ») les deux vérifications datées de D97 (6) (Q3), étoile du compte principal ; toute la ligne hors étoile mène à la page du réseau ; l'étoile reste un contrôle distinct et le changement de compte principal reste possible à tout moment, annoncé une fois (`07` CA11) ; phrase de visibilité, légende de l'étoile, `layer.public` et « Ajouter un réseau » gardés
(2) **Page d'un réseau (E03.9)** : adresse `?step=3&network=<code>` (code de référence, identique en FR et EN ; second compte du même réseau `<code>-2`, hypothèse H1) ; jamais de pseudo, lien, identifiant ni valeur saisie dans l'adresse (D60) ; titre « {réseau} · {pseudo} », ou « {réseau} » seul, sous le `h1` constant « Mon profil » (D97 (3)) ; lien de retour « ← Vos réseaux et vos chiffres » en haut ; mêmes états que la ligne ; sur le compte principal, la mention « Compte principal » en lecture, sans étoile active (Q4 : le compte principal ne change que depuis la liste) ; puis exactement le contenu de la ligne ouverte actuelle, même ordre, mêmes règles : **aucun champ ajouté ni retiré** ; lien du profil jamais cliquable (RUFS-1)
(3) **Résolution** : code inconnu, mal formé ou réseau absent du brouillon → la liste, adresse réécrite en `?step=3` par remplacement, sans message ni erreur bloquante ; `network` ignoré et retiré hors de l'étape 3, au moment 2 et sur un profil gelé ; la résolution attend les lignes
(4) **Colonne et segments** : **aucun quatrième niveau** ; la page d'un réseau reste sous l'étape 3, seule porteuse de `aria-current` (D74, D97 (2)) ; segments C41 inchangés ; ouvrir une page n'est pas un changement d'étape : ni annonce d'étape, ni réévaluation du moment (D97 (1))
(5) **Enregistrement, D96 inchangé** : enregistrement automatique de la ligne comme aujourd'hui ; ouvrir ou quitter une page déclenche l'enregistrement immédiat de ce que la pause retient, sans attendre ; changer d'étape depuis une page attend les enregistrements en vol (D97 (7)) ; ni bouton « Enregistrer ce réseau », ni confirmation de sortie ; envoi en fin d'assistant (moment 1) ou comportement actuel d'E03.8 (moment 3) ; pied du cadre inchangé (Q2) : « Précédent », « Continuer », « Enregistrer et finir plus tard » au moment 1, « Revenir à mon profil » au moment 3
(6) **Ajout et retrait** : « Ajouter » réussi ouvre la page du nouveau réseau, focus sur son titre ; échec : liste, `networks.failed` ; retrait confirmé en deux temps sur la page : retour à la liste par remplacement d'adresse, annonce `networks.removed`, focus sur la ligne suivante, sinon sur l'ajout
(7) **Manques et erreurs** : un réseau incomplet ou en erreur reste dans la liste avec son état ; seul le compte principal compte pour l'envoi (D96 (2)) ; depuis la liste des manques (C20) : `handle`, `profileUrl`, `followers`, `figuresDate` → page du compte principal, focus sur le champ ; `networkLines` → liste, focus sur « Ajouter un réseau » ; `primaryAccount` → liste, titre de l'étape
(8) **Accessibilité et langues** : focus au titre de la page à l'ouverture, rendu à la ligne du réseau au retour (lien, colonne, bouton Précédent du navigateur) ; annonces existantes seulement, « complet » dit une fois ; WCAG AA, cibles de 44 px, état jamais dit par la seule couleur ; sous 1 024 px, barre du bas inchangée, lien de retour en haut ; FR et EN, au plus deux clés neuves (titre, lien de retour)
(9) **Bornes** : aucune route d'API, aucun champ, aucune migration, aucune lecture serveur nouvelle, aucune page neuve (un paramètre d'adresse), aucun token neuf, aucune capture de maquette ajoutée ; clés gelées de D94 à D99 intactes ; aucun montant, taux, tarif ni net (D48, D78) ; ouvrir une page n'ouvre ni demande de vérification ni code (D95). S'applique aux moments 1 et 3 de D97 ; l'aperçu (moment 2), la marque et le backoffice sont inchangés
(10) **Chevauchement avec RUH** (demande groupée, F0 Q12, lignes 11 et 12, non démarrées) : code de propriété, consigne et captures vont sur la **page du réseau**, à la place de l'état de vérification actuel ; l'état par réseau avant l'envoi va sur la ligne de la liste et sous le titre de la page ; le bouton d'envoi groupé et la ligne 11 ne sont pas touchés

**Ce qui reste ouvert** : hypothèses H1 à H5 de la fiche (`architecte`, `expert-ux`) ; textes neufs (`expert-marketing`)

**Conséquences** (à la décision) : `07` RG120 à RG139 et CA75 à CA94, `17` §5.3, `22-refonte-ux-ui/02b`, `02c` (C44), `04-animations` (n° 28), `01`, `07a`, `matrice/createur.md`, `ecrans/E03a` (E03.3-CA03, E03.9), `06b` §7, `18` §12.8 amendés par RUH-00 (D101) avant tout code (règle d'or) ; D96 et D97 annotées au registre ; `CLAUDE.md` §9 à amender par l'agent principal sur accord du fondateur ; tests et écarts visuels de l'étape 3 repris (fiche §9) ; revue groupée et attestation I-4 avant `production` (D71)

**Échéance** : ligne RUH-11b, avant RUH-12 (Q1 révisée), en tout cas avant le Lot 4


## D101 — Lot 3bis, jalon RUH : recherche, profil anonyme, sélections, aperçu du créateur, demande groupée

**Sujet** : arbitrages du jalon RUH (six écrans E02.1, E02b.1, E09.1 à E09.3, E15.1, la page `/createurs/demande-de-selection`, composants C54 et C55), plus deux extensions du fondateur : la demande groupée (F0 Q12) et les réseaux en pages (D100, F0 Q13). Spécifications amendées par le commit `docs(mvp): specifications amended for RUH (D101)` ; réponses des arbitres : `archives/jalons/ruh/modele-po.md`, `modele-matching.md`, `modele-archi.md`, `modele-ux.md`, `modele-secu.md`

**Arbitre** : fondateur (F0) ; règles : `product-owner` ; tranches, libellés, badge de photo : `expert-matching` ; mécanique : `architecte` ; formes : `expert-ux` ; sécurité : `expert-cybersecurite` (aucun veto)

**Statut** : **Tranchée le 2026-12-10** (fondateur, F0 de RUH, mot pour mot : « oui à tout, recommandations retenues » ; Q5 = a, Q7 hors RUH, Q2 relue à F1). Questions du fondateur, mot pour mot : Q12 « lors de l'inscription le createur ne doit pas attendre de valider ses reseau sociau pour faire la demande de validation de son compte. Il faut que en 1 clic à la fin du parcours de creation de son profil on fasse la demande de validation pour tout à la fois : profils et chacun des reseau sociaux » (précisions : « Propriété + audience », code « dans l'étape Réseaux ») ; Q13 « je voudrais ajouter cette fonctionnalité au jalon ruh »

**Énoncé** :
(1) **Démarrage (Q1 à Q4, Q6, Q10, Q11)** : six écrans et la page de demande, un seul fil, après la clôture de RUG ; RU-14 (anglais) relu à F1 ; une seule recette F1 ; RU-44 part RUH : « Page {n} » sans total (RG59), six squelettes ; aperçu de « Mon profil » : le bloc « Publier » et les « Modifier » de D97 sont gardés, RUH refond le seul corps (composition d'E02b, C66, onglets gris) ; budget e2e +29 s contre le run de clôture de RUG ; pile Supabase locale prête
(2) **Règles amendées comme les maquettes (Q8)** : carte résumée, détail sur le profil (RG47) ; 3 visuels sur la carte dont le 2e et le 3e lus au premier geste, 8 au plus et mosaïque sur le profil (RG50) ; raisons vérifiables sur la carte ou le profil qu'elle ouvre (RG41 règle 2) ; pastille tirée de l'alias et « Sur INFLUXX depuis » retirées ; décor inerte annoncé, sans donnée, `text-tertiary` (RG104, RU-09) ; un geste d'application = une recherche (RG64, `17` §4.4) ; « sélection active » = `list=` de l'adresse, case cochée, absente si vide (RG61.1) ; badge daté en texte partout, icône de la carte photo seule exception (`08` RG4) ; « Profil vérifié » jamais écrit (`08` RG13)
(3) **Données et serveur (Q5, Q9)** : sélection jointe affichée en file 9 (ligne 10, `apps/backoffice/src` selon Q5) ; aucune route, champ ni migration hors la demande groupée ; le front lit `lastAddedAt` et `visuals` (RUD-06) et envoie `shortlistId` (RUD-08)
(4) **Demande groupée (Q12)** : un clic, une requête, une transaction, **tout ou rien**, envoie le profil (file 2), la propriété de chaque réseau dont le code est obtenu et l'audience de chaque réseau où une capture est déposée ; `POST /v1/me/creator-profile/submit` étendue (`requestIds`), porte `verification.submit_own_profile_and_requests` ; `08` RG12 amendée **au dépôt** seulement (propriété active ou déposée dans la transaction), l'examen traite toujours la propriété avant l'audience ; audience close par conséquence si la propriété est refusée, expirée ou annulée (`ownership_prerequisite`, sans délai RG60) ; `08` RG16 tient **à l'issue** (aucun profil `published` sans « Compte vérifié » actif ; retour en brouillon par conséquence) ; le code naît d'un geste sur la page du réseau, jamais d'une visite (D95 précisée) ; aucun fichier de `apps/backoffice/src`
(5) **Réseaux en pages (Q13, D100)** : ligne 11b avant 12 ; `07` RG120 à RG139 et CA75 à CA94 reportés ; H1 (`code`, `code-2`, aucun code à tiret), H2 à H4 (intro répétée, pseudo tel que saisi, focus au titre), H5 (aucune confirmation de sortie) arbitrés
(6) **Sécurité** : 17 clés réglementaires gelées (`fixtures/frozen-keys-ruh.json`) ; S-1 à S-8 ; I-4 posé sur les commits de code, 02, 06 et 07 ajoutés ; attestation par la revue R
(7) **Écarts** : inscrits en `22-refonte-ux-ui/06b` §7 (carte résumée, visuels, pastille, date en texte accessible, étiquette « Profil récent », badge sans icône seule, « Profil vérifié » jamais écrit, C54 en badge texte daté, « chiffres à rafraîchir » non servi aux sélections, S-1, décor inerte, envoi groupé, liste et page par réseau)

**Ce qui reste ouvert** : textes (RU-14, ligne 01), D34 pour les libellés proches du badge ; Q7 (aperçu de marque, D97 (5)) hors RUH ; E09-Q3 (`cible-equipe`) au Lot 4 ; EC-RUH-A-1 (regroupement des accusés `verification.received`) à voir à F1

**Conséquences** : `07` RG4, RG88, RG104, RG120 à RG139, CA75 à CA94 ; `08` RG4, RG12, RG16, RG24, RG63 et cas limites ; `10` RG41, RG42, RG47, RG50, RG61.1, RG64 ; `17` §4.4, §5.2, §5.3, §7.1 ; `22-refonte-ux-ui/02c`, `06a`, `06b` ; `18` §12.8 ; `archives/jalons/rur-reseaux-en-pages.md` ; `CLAUDE.md` §9 à amender par l'agent principal sur accord du fondateur

**Échéance** : jalon RUH (lignes 01 à 12, puis U, F1, R, C), en tout cas avant le Lot 4

## D102 — Lot 3bis, jalon RUH : badge « Profil vérifié », pastille de l'alias et ancienneté au mois, comme les maquettes

**Sujet** : trois écarts de forme de D101 (2) que le fondateur annule pour revenir aux maquettes `proto-recherche`, `proto-profil-anonyme`, `proto-selections` et `proto-apercu` : l'icône « Profil vérifié » à côté de l'alias (E02.1-S24, E02b.1-S03, E09.2-S12, E15.1-S08, X2), la pastille « 93 » tirée de l'alias et « Sur INFLUXX depuis » (E02b.1-S17, E02b-Q5). Le gris du décor inerte (`text-disabled`, ligne 09) relève du même choix et n'est pas repris ici ; « Proposé car » reste comme M (non coché)

**Arbitre** : fondateur ; forme servie de l'ancienneté : `architecte` (`archives/jalons/ruh/modele-anciennete.md`, A2) ; anonymat de la pastille et granularité : `expert-cybersecurite` (`archives/jalons/ruh/modele-secu-anciennete.md`, S2, accord sous conditions, aucun veto)

**Statut** : **Tranchée le 2026-12-11** (fondateur, mot pour mot : « oui je veux à l'identique », puis, aux quatre écarts proposés, trois cochés : « Gris du décor, Badge et libellé, Pastille « 93 » » ; après l'arrêt `decision` de la première tentative de RUH-09b : badge = icône et « Profil vérifié » (EN « Verified profile ») qui **s'ajoutent**, badges datés des réseaux et leurs dates **gardés** ; pastille tirée des deux premiers caractères de l'alias ; « Sur INFLUXX depuis » depuis le champ servi `firstPublishedMonth`)

**Énoncé** :
(1) **Badge** : l'icône `badge-check` de la maquette, nommée « Profil vérifié » (amendé à la clôture, R1, ordre du fondateur : la date ne fait plus partie du nom ; les badges des réseaux s'écrivent en deux mots, leur date en infobulle, `08` RG4), s'ajoute à côté de l'alias sur la carte photo (C31, recherche et sélection), sous le titre du profil (E02b.1-S03) et de l'aperçu (E15.1-S08) ; elle n'apparaît que si la ligne principale porte un badge (un badge d'un autre réseau n'est pas celui de la carte, `07` RG53). Les badges datés de chaque réseau, la mention RG10 (« INFLUXX ne se prononce pas sur l'authenticité des abonnés ») et `verif.advertiser.disclaimer` restent visibles ; le tableau C54 garde son badge texte daté. Aucun texte réglementaire n'est réécrit : les textes gelés de RUI (« la date s'affiche à côté du badge ») restent vrais
(2) **Pastille** : les deux premiers caractères de l'alias servi, `span aria-hidden="true"`, texte seul (ni `img`, `alt`, `title`, `role`, `data-*`), sur la plaque ronde de C33 à 48 px, fond uni `surface-active` (jamais le dégradé `data-1` de la maquette, RU-07), un aspect égal pour tout profil ; une par page, dans la ligne « qui » en tête d'E02b et d'E15 ; jamais sur C31, C54, E09, ni au backoffice (S2 §4). `17` §7.1 règle 2 amendée ; RUH-T2 réécrite : seule la pastille de la tête répète l'alias
(3) **Ancienneté** : « Sur INFLUXX depuis {mois année} » (EN « On INFLUXX since {month year} »), du seul champ servi `firstPublishedMonth` (`YYYY-MM`, mois UTC de `published_at`, RUH-09c), formaté en UTC dans un `time datetime="YYYY-MM"` ; jamais un jour, une durée ni une date d'inscription ; en tête d'E02b et d'E15 seules, jamais sur C31 ni C54, ni facette, tri, raison, adresse, stockage ou `data-*` (S2 SA-1 à SA-4)
(4) **Clés neuves, non gelées** : `cs:profile.verified`, `cs:profile.onInfluxxSince` ; aucune clé gelée de RUH-T1 n'est modifiée

**Ce qui reste ouvert (porte de `production`, `21` §8)** : D34 (libellés du badge, juriste) pour « Profil vérifié » ; `08` RG13 (« aucun badge global »), qu'aucun texte n'amende ici à la place du juriste ; l'anonymat de la pastille à la revue `expert-cybersecurite` (R, I-4 de 09b) ; au Lot 6, le mois servi aux marques dans l'information des créateurs (`expert-conformite-rgpd`)

**Conséquences** : annule pour ces trois points D101 (2) (« pastille tirée de l'alias et « Sur INFLUXX depuis » retirées », « « Profil vérifié » jamais écrit ») ; touche `08` RG4, RG6, RG13, D34, D45, D46, `06a` RU-02 et RU-07 ; `17` §7.1 règle 2 et le paragraphe `RUH-00` ; `22-refonte-ux-ui/06b` §7 (lignes du 2026-12-10 « badge, S03 et E15-S08 », « Profil vérifié », « pastille et ancienneté » annulées) ; RU-09 non touchée (le gris du décor relève de la ligne 09)

**Échéance** : jalon RUH, ligne 09b ; revue R avant `production`

## D103 — Lot 3bis, jalon RUH : recette n° 3, thématiques principales multiples et nombre de pages

**Sujet** : deux retours de la recette n° 3 du fondateur sur `/fr/createurs` où sa volonté prime sur la maquette et sur `10` : choisir plusieurs thématiques à la fois, et voir le nombre de pages en atteignant directement les pages lointaines ; plus la question de fond qu'il délègue : un nombre de pages croisé avec la tranche peut fixer un compte exact en bord de tranche (49)

**Arbitre** : fondateur (la demande) ; règles, forme du total, contrat : `product-owner` (ligne R3a, grille `matching-spec` A2, A5, A8, A9) ; `expert-cybersecurite` relit à la clôture (C)

**Statut** : **Tranchée le 2026-12-12** (fondateur, `archives/jalons/ruh/recette-fondateur-3.md`, mot pour mot : « Le nombre de pages doit être indiqué lorsqu'on navigue en bas de la recherche et on doit pouvoir atteindre facilement les pages lointaines sans cliquer indéfiniment sur « page suivante » », « on doit pouvoir sélectionner plusieurs thématiques à la fois » ; la forme sûre du total, « à trancher sans la renvoyer au fondateur », par R3a)

**Énoncé** :
(1) **Thématiques multiples** : F1 se choisit à plusieurs, OU entre les valeurs (`10` RG17) ; la thématique principale du créateur reste unique (`07`) ; l'entrée lit une liste de 1 à 20 codes distincts ou un code seul (la forme d'avant), l'adresse `F1=a,b` comme F3 et `F1=a` d'avant ; la vue commerciale identifiée et le pré-remplissage gardent un code jusqu'au Lot 5, le moteur lisant les deux formes (RG71)
(2) **Nombre de pages** : `pageCount` = `least(max_pages, ceil(compte / page_size))`, calculé par la porte de la base, servi dans l'état `results` seul, champ additif (D93) ; « Page {page} sur {total} », tous les numéros, saut direct ; chaque page reste une recherche du seau et du journal
(3) **Forme sûre, jamais un compte** : aucun total ni compte servi ou affiché, la tranche reste le seul décompte (RG59) ; plafonné, `pageCount` ne dit rien au-delà des 60 servis (il vaut `max_pages` dès 49 aux valeurs de départ), ni des exclusions silencieuses (RG31) ; en deçà, il ne dit que ce que la liste servie montre déjà (49 = tranche 25-49 et 5 pages = la carte unique de la page 5) ; écartés : total exact, pages tirées de la tranche, `pageCount` masqué au bord
(4) **Seuil k intact** : `k_anonymity_threshold` (RG57) et les seuils de D38 (30, 5 par thématique) inchangés ; sous k, ni tranche ni nombre de pages (CA35) ; le OU élargit, sans nouvelle attaque (celle du OU existe pour F3, F4, F8, F11, F17)
(5) **Réalisation** : R3d, F1 en liste (contrat, base, adresse, cases à cocher ; une migration de `check_creator_search_filters` et `creator_candidates` ; lecture de la file 9 dans `team-selection-view.ts`, seul fichier de `apps/backoffice/src`) ; R3e, `pageCount` (une migration de `search_creators`, contrat, API, `ResultsPager`) ; détail : `archives/jalons/ruh/recette-fondateur-3.md` § Arbitrage R3a

**Ce qui reste ouvert** : le choix multiple dans l'écran de l'agent (Lot 5) ; relecture `expert-cybersecurite` de (3) à la clôture de RUH et I-4 des commits R3d et R3e

**Conséquences** : amende D101 (1) (« « Page {n} » sans total ») ; `10` F1 (RG12), RG59, RG63, CA9.1, CA36.1, CA41.1 ; `17` §4.4 ; `22-refonte-ux-ui/ecrans/E02-recherche.md` CA20, `E02-recherche-textes.md` S29 ; fiche RUH, invariants 2, 5 et 9 ; `CLAUDE.md` §9 à amender par l'agent principal sur accord du fondateur

**Échéance** : jalon RUH, lignes R3d et R3e

## D104 — Lot 3bis, jalon RUH : le survol réel du pointeur dans les deux fronts, sans média query

**Sujet** : Tailwind v4 enveloppe `hover:`, `group-hover:`, `peer-hover:` et leurs composés dans `@media (hover: hover)` ; un poste tactile manié à la souris qui déclare `hover: none` (Surface du fondateur, Brave : `hover: none`, `any-hover: none`, `pointer: coarse`) ne voit aucun survol de l'application ; Chromium sans tête de la CI déclare `hover: hover` et ne le voit pas (`archives/jalons/ruh/recette-fondateur-3b.md`, constat B bis)

**Arbitre** : fondateur (accord du 2026-12-12 : « traiter aussi le survol global de l'application ») ; technique : `architecte` (ligne R3i)

**Statut** : **Tranchée le 2026-12-12**

**Énoncé** :
(1) **Une ligne par front** : `@custom-variant hover (&:hover);` dans `apps/web/src/app/globals.css` et `apps/backoffice/src/app/globals.css`, après les `@import`, même texte ; tout `hover:`, `group-hover:`, `peer-hover:`, `not-group-hover:` et leurs composés suivent le survol réel du pointeur ; mesuré sur Tailwind 4.3.3 : sélecteurs identiques sans l'enveloppe, rang du survol inchangé (avant `focus-visible`, `active`, `disabled`, `aria-*`, `data-*` et les points de rupture)
(2) **Effets** : souris sur un poste `hover: hover`, rendu identique (CI, planches et visuels compris) ; poste tactile à souris `hover: none`, survol rendu ; téléphone, survol collant après un toucher jusqu'au toucher suivant (comportement de Tailwind v3). Les survols de l'application sont cosmétiques (couleur, bordure, ombre, soulignement, translation, échelle) ; aucun ne révèle un contenu hormis les flèches de la carte photo ; aucun état n'est porté par le seul survol
(3) **Vitrine comprise** (une feuille par front) : sur un écran tactile, l'agrandissement des visuels et les effets de lien suivent le toucher ; `vitrine-unchanged` et `vitrine-*.json` intacts
(4) **Carte photo** : `[:hover>&]` de R3h gardé (local, équivalent) ; EC-R3h-1 accepté : au téléphone, flèches invisibles au repos, nommées, visibles au focus clavier et après un toucher, un toucher fait ce que dit leur nom ; le glissement reste le geste principal
(5) **Écartées** : survol local par composant (≈ 95 classes dans 42 fichiers, jumeaux du backoffice, tout `hover:` futur retombe dans la média query) ; `any-hover: hover` (le poste du fondateur déclare `any-hover: none`) ; variante limitée aux espaces connectés (règles multiples et compositions non vérifiées) ; ligne dans `packages/ui/src/styles/tokens.css` (feuille des seuls tokens)
(6) **Réalisation** : R3j ; la garde des seuils du backoffice admet la seule variante `hover`, de ce texte exact, dans son `globals.css` ; une garde compile les deux feuilles ; un e2e en contexte `hasTouch` voit un survol ; détail : `archives/jalons/ruh/recette-fondateur-3b.md` § Arbitrage R3i

**Réversibilité** : retirer les deux lignes et la garde ; aucune donnée, route ni token

**Conséquences** : exceptions écrites à la fiche RUH (invariant 2, `apps/backoffice/src/app/globals.css` ; « ne change pas : vitrine », pour le seul survol tactile) et à G8 ; `CLAUDE.md` §9 à amender par l'agent principal sur accord du fondateur

**Échéance** : jalon RUH, ligne R3j

## D105 — Lot 3bis, jalon RUH : recette n° 4, pays d'audience multiples et toutes les langues de publication

**Sujet** : deux retours de la recette n° 4 du fondateur : choisir autant de pays d'audience que nécessaire dans la recherche de créateurs, et pouvoir indiquer toutes les langues de publication, « pas seulement anglais et français » (`archives/jalons/ruh/recette-fondateur-4.md`)

**Arbitre** : fondateur (la demande) ; périmètre, règles, contrat, anonymat : `product-owner` (ligne R4a, grille `matching-spec`) ; `expert-cybersecurite` relit à la clôture (C)

**Statut** : **Tranchée le 2026-12-12** (fondateur, mot pour mot : « dans la page de recherche "créateur" on doit pouvoir sélectionner autant de pays d'audience que nécessaire », « On doit pouvoir indiquer toutes les langues de publication (pas seulement anglais et français) »)

**Constat (R4a)** : la saisie du créateur offre déjà les 183 langues actives de `reference.languages` (5 au plus, `07`, EC-02-4), la campagne aussi (langues d'audience) ; seul le filtre F8 de la marque est réduit à FR et EN, parce qu'il lit les références du profil de marque (`readActiveReferences`, `code in ('fr', 'en')`, langues de travail de `06` RG15). 183 cases dans le dialogue seraient de plus inutilisables, comme 249 cases de pays.

**Énoncé** :
(1) **Pays d'audience multiples** : F6 se choisit à plusieurs, OU entre les pays (`10` RG17) ; le pays principal du créateur reste unique ; la clé `country` de F6 lit un code seul (la forme d'avant, lu comme une liste d'un) ou une liste de 1 à 20 codes distincts (forme de D103 pour F1, choisie pour que `creator_order`, le pré-remplissage, les alertes et la file 9 lisent F6 sans changement de clé) ; `shareBands` porte sur celui des pays choisis qui est le pays principal ; deux pays ne veulent jamais dire « une audience dans les deux » (F7, fermée) ; adresse `F6=FR,BE`, `F6=FR` d'avant lu ; vue identifiée et pré-remplissage à un pays jusqu'au Lot 5
(2) **Toutes les langues de publication** : la lecture du profil de marque sert une clé additive `references.publicationLanguages`, toutes les langues actives de `reference.languages` ; F8 la lit ; la clé `languages` reste les langues de travail FR et EN (`06` RG15) ; rien ne change à la saisie du créateur, à la campagne, à la base ni à l'affichage des langues servies
(3) **Anonymat** : liste de choix fixe, jamais tirée des profils présents (pas d'oracle, comme `10` RG15) ; seuil k (RG57) et seuils de D38 inchangés ; le OU élargit, sous k `too_narrow` à l'octet près ; une langue rare servie sur un profil l'était déjà (couche A, 5 au plus) ; aucun champ neuf sur la carte ni sur le profil
(4) **Forme** : pays et langues par le sélecteur à étiquettes (`TagPicker`, celui des « Pays visés » de la campagne), 20 au plus ; un critère actif par pays et par langue ; aucune pastille ajoutée à la barre (maquette : trois pastilles et « Filtres »)
(5) **Inchangé** : langues de l'interface FR et EN (`is_ui_language`, D26), langue préférée du compte, langues de travail de la marque
(6) **Réalisation** : R4b, F6 en liste (contrat, migration `0348` de `check_creator_search_filters` et `creator_candidates`, adresse, dialogue, file 9 dans `team-selection-view.ts`) ; R4c, `publicationLanguages` (requête des références, contrat, dialogue) et noms des langues dans quatre vues du backoffice ; détail : `archives/jalons/ruh/recette-fondateur-4.md` § Arbitrage R4a

**Ce qui reste ouvert** : le choix multiple et le catalogue complet des langues dans l'écran identifié de l'agent (15 langues fixes, Lot 5) ; relecture `expert-cybersecurite` de (3) à la clôture de RUH et I-4 des commits R4b et R4c

**Conséquences** : `10` RG12 (amendement R4a), RG17 ; `17` §4.4 ; fiche RUH, invariants 2 et 5 ; `CLAUDE.md` §9 à amender par l'agent principal sur accord du fondateur

**Échéance** : jalon RUH, lignes R4b et R4c

## D106 — Lot 3bis, jalon RUH : accroche de la marque et année « sur INFLUXX depuis »

**Sujet** : la page de la marque et son aperçu suivent la maquette `proto-marque.html` (R4d, R4e) ; deux de ses données n'existaient pas : l'accroche sous le nom et l'année « sur INFLUXX depuis » (`archives/jalons/ruh/recette-fondateur-4b.md`, F-R4d-1, F-R4d-2)

**Arbitre** : fondateur (la demande) ; règles et périmètre : `product-owner` (ligne R4f), mécanique selon la grille `architecte` dans le même rapport ; `expert-cybersecurite` relit à la clôture (C)

**Statut** : **Tranchée le 2026-12-12** (fondateur, mot pour mot : « F-R4d-1 : oui, une accroche sous le nom de la marque (champ à créer). F-R4d-2 : oui, « sur INFLUXX depuis {année} » (clé additive servie). ») ; périmètre écrit le 2026-12-13 (R4f). **Amende D96** (« aucune route ni champ ») sur ce seul champ ; D97 (8) et la fiche RUH (invariants 2 et 5) reçoivent la même exception

**Énoncé** :
(1) **Accroche** : `profiles.advertiser_profiles.tagline`, facultative, une phrase de 120 caractères au plus (points de code), une ligne, sans caractère de contrôle, un caractère visible au moins ; une seule valeur, dans la langue où la marque l'écrit (ni paire FR/EN, ni traduction) ; couche publique ; étape 1 de l'assistant, avant la présentation ; ni obligatoire, ni manque, ni point de complétude (`06` RG58 inchangée)
(2) **Modération** : troisième texte libre public (`06` RG16 amendée) ; détection RG19 signalée à l'agent, motif `contact_in_public_field` (texte du motif étendu à l'accroche) ; régime de re-validation sur un profil publié (`06` RG9, code `advertiser.tagline`), la valeur validée reste affichée ; dans le jeton de version de l'entrée
(3) **Affichage** : tête de la page de la marque (`BrandHero`, C68, propriété `tagline?`), donc aperçu de la marque et page vue par un créateur ; aperçu vivant de l'étape 1 et lignes de « Mon profil de marque » ; absente si vide ; nulle part ailleurs
(4) **Année** : clé additive `firstPublishedYear` de la vue publique (`campaignBrandViewSchema`), année UTC de `first_published_at` calculée en SQL, jamais le jour, le mois ni l'instant, `null` si jamais publié ; « depuis » = la première publication, comme D102 pour le créateur, jamais l'inscription du compte ; case « sur INFLUXX depuis » d'« En bref », en chiffres bruts ; `06` RG24 tient (ni note ni compteur)
(5) **Jamais** : vers Brevo ni Apollo (`06` RG79, lecture des attributs inchangée, aucun droit à `influx_leads_definer`), dans un e-mail (le nom du champ seulement), dans un journal (D60) ; export RGPD : l'accroche y figure ; effacement : vidée
(6) **Réalisation** : R4g, migration `0349` (colonne, contraintes, code modéré, huit fonctions recopiées de leur dernière version, droits de colonne), contrats (`brand-profile.ts`, `campaign-creator-view.ts`, `backoffice-queues.ts`), API (quatre producteurs de la ligne publique, révision, alertes RG19), fait « Accroche » de la file 1, assistant, page et aperçu ; détail et exceptions de fichiers : `archives/jalons/ruh/recette-fondateur-4b.md` § Arbitrage R4f

**Ce qui reste ouvert** : le couple visuel de l'étape 1 d'E10.1 gagne un champ absent de la maquette (EC-RUH-R4f-1, vu à F1) ; relecture `expert-cybersecurite` et attestation I-4 du commit R4g (migration, privacy) ; avis RGPD au Lot 6 (un texte libre public de plus) ; `CLAUDE.md` §9 à amender par l'agent principal sur accord du fondateur

**Conséquences** : `06` (amendement R4f après RG16 : RG9, RG15, RG16, RG19, RG58, RG74, RG79) ; `22-refonte-ux-ui/ecrans/E05b-page-marque.md` E05b-Q4, `E10b-profil-marque-suite.md` E10-Q24 ; `02c` C68 (par R4g) ; fiche RUH, invariants 2 et 5

**Échéance** : jalon RUH, ligne R4g

## D107 — Lot 3bis, jalon RUH : « Mes réseaux » et l'étape Audience en pages

**Sujet** : recette n° 6 du fondateur (`archives/jalons/ruh/recette-fondateur-6.md`), espace créateur seul. Trois demandes :
renommer la page « Mes vérifications » (E14.1) en « Mes réseaux » ; y modifier et y ajouter des réseaux et des
audiences, par des liens vers les pages de l'assistant ; faire de l'étape 4 (« Votre audience », E03.4) une liste, puis
une page par réseau, sur le principe de l'étape 3 (D100). La demande prime sur la maquette `proto-verifications.html` et
sur `proto-profil.html` (étape 4), comme l'ordre permanent le prévoit.

**Arbitre** : fondateur (la demande) ; formes, parcours et textes : `expert-ux` (ligne R6a) ; spécifications :
`product-owner` (R6b) ; `expert-cybersecurite` relit à la clôture (C)

**Statut** : **Tranchée le 2026-12-13** (fondateur, mot pour mot : « je veux la renommer "Mes réseaux" et pouvoir éditer
et ajouter des réseaux et audiences qui renvoient vers les pages respectivement …/profil?step=3&network=xxxx et
…/profil?step=4. Et faire le step 4 … sur le même principe que le step 3 (édition de chaque réseau sur une page à
part) ») ; F-R6a-1 à 3 posées, non bloquantes, recommandations appliquées sauf réponse contraire

**Énoncé** :
(1) **Nom et place.** « Mes réseaux » (EN « My networks ») remplace « Mes vérifications » partout : titre, sous-entrée
de la colonne, page-menu, retours des parcours, lien de l'envoi groupé. L'adresse `/fr/compte/verifications` (EN
`/en/account/verifications`) et la clé `accountVerifications` sont gardées (F-R6a-1), sans route ni redirection.
(2) **Contenu.** Une section par ligne de réseau, de titre « {réseau} {pseudo} ». Deux rangs : « Compte » (état de la
ligne, « En relecture » si une révision la vise, vérification de la propriété) et « Audience » (état de l'audience,
vérification de l'audience). Chaque rang a son lien « Modifier » : `?step=3&network=<code>` pour le compte,
`?step=4&network=<code>` pour l'audience (F-R6a-2). « Ajouter un réseau » mène à la liste de l'étape 3, le focus sur
le champ d'ajout. Le bandeau des actions dues, les refus, retraits, contestations et la citation de la marque sont
gardés. Les badges sont courts (2 mots au plus), le détail est en infobulle, et les phrases gelées y figurent mot pour
mot. Un profil gelé n'offre aucune édition.
(3) **Étape 4.** `?step=4` est une liste : `NetworkList` dont l'étoile n'est qu'une marque (F-R6a-3), sans ajout ni
étoile active. `?step=4&network=<code>` est la page d'un réseau : mêmes codes, même résolution, mêmes retours, même
focus et même enregistrement qu'à l'étape 3 (D100 (2) à (8)). Le formulaire est inchangé, aucun champ n'est ajouté ni
retiré ; le choix segmenté (C22) est retiré. Les manques d'audience mènent à la page du compte principal.
(4) **Retour.** Le paramètre `from=networks` (même valeur en FR et en EN, jamais un identifiant, absent de `ops`) vit
sur les étapes 3 et 4, aux moments 1 et 3, le temps des allers-retours liste ↔ page d'une même étape. Il remplace le
lien du haut par « ‹ Mes réseaux » et, au moment 3, le pied par « Revenir à mes réseaux ». Les deux attendent les
enregistrements en vol (D97 (7)), puis ramènent à la section du compte. Un changement d'étape, la vérification, « Mon
profil » ou une valeur inconnue le retirent, par remplacement d'adresse.
(5) **D96 et D97 inchangées sur le fond.** L'envoi reste en fin d'assistant au moment 1. Au moment 3, tout s'enregistre
au fil de la saisie ; sur un profil publié, `07` RG9 s'applique (relecture du réseau ajouté, du pseudo et du lien ;
effet immédiat des chiffres et de l'audience). Les badges datés restent (`08` RG40, RG78). Aucun quatrième niveau de
colonne.
(6) **Bornes.** Aucune route, aucun champ, aucune migration, aucun contrat, aucun token. Une seule lecture de plus,
`GET /v1/me/creator-profile` (existante), par « Mes réseaux ». Aucune clé gelée n'est modifiée. Aucun montant
(D48, D78), aucune identité (D45, D46). `apps/backoffice/src` est inchangé ; seul `NetworkList` (`member/ui`, sans
jumeau) gagne une prop facultative `star`.
(7) **Réalisation.** Lignes R6b (spécifications), R6c (étape 4), R6d (retour) et R6e (« Mes réseaux »).

**Réversibilité** : les textes et la vue de la page ; le composant de l'étape 4 ; une fonction d'adresse. Aucune donnée.

**Ce qui reste ouvert** : F-R6a-1 à 3 (fondateur) ; un pseudo ramené à sa valeur validée pendant la relecture (comportement
de l'API à jouer par `testeur`) ; D34 pour les badges courts (porte de `production`, comme R1) ; `CLAUDE.md` §9 à amender
par l'agent principal, sur accord du fondateur

**Conséquences** : `07` (section F bis, RG140 et suivantes, CA95 et suivants) ; `17` §5.2 et §5.3 ;
`22-refonte-ux-ui/ecrans/E14-verifications.md`, `E03c-profil-createur-etapes-4-5.md`, `02c` (C44, C22) et `06b` §7
(écarts) ; `18` §12.8 ; couples visuels E14.1, E20.1 et E03.4 réaccordés pour cause D107 ; précise D96, D97 et D100

**Échéance** : jalon RUH, lignes R6b à R6e, avant la recette F1

## D108 — Alertes techniques : un seul e-mail par jour, sauf les critiques

**Sujet** : **Cadence d'envoi des alertes techniques de D60**

**Arbitre** : **Fondateur**

**Statut** : **Tranchée (2026-12-14)**, demande du fondateur : « je veux que tu n'envoies les alertes qu'une fois par
jour. Sauf si ces alertes sont critiques c'est à dire que la plateforme ou une partie de la plateforme est
inaccessible ». Origine : le 2026-12-13, 387 des 403 e-mails de `staging` étaient des rappels d'AL63 ; le quota
quotidien de Brevo épuisé, les codes de connexion ne partaient plus.

(1) **Critiques, envoyées aussitôt** : AL48 (code de connexion non délivré : des gens ne peuvent pas entrer dans leur
compte), AL49 (site, backoffice ou API injoignable), AL50 (worker arrêté). Levée, rappels de plus en plus espacés
(30 min, 1 h, 2 h… un par jour), puis « rétabli ».
(2) **Toutes les autres, dans un seul e-mail par jour**, à partir de 7 h UTC (`digest_hour_utc` d'AL51, en table) : les
alertes d'état en cours, celles qui se sont terminées depuis la veille (même levées entre-temps), les événements non
encore dits, les nouvelles erreurs et régressions (AL51). Chacun n'y lit que les alertes de ses rôles. Rien à dire : pas
d'e-mail. E-mail refusé pour tous : refait au tour suivant.
(3) **Le rodage (`02` §20.7) n'envoie plus rien aussitôt** : `burn_in_until` reste en table, il n'est plus lu.
(4) **Bornes.** La liste des critiques est dans le code (`CRITICAL_ALERT_CODES`), sans migration. L'écran « Santé
technique » montre toujours chaque alerte dès sa levée. L'alerte de sécurité `internal.critical_alert` (compte de
secours, code de récupération, EC-44) est hors de cette décision : elle part toujours aussitôt.

**Réversibilité** : une liste de codes.

**Ce qui reste ouvert** : AL52 (réponses `5xx` > 1 %) attend le récapitulatif même si une route échoue entièrement, tant
que `/health` et les pages sondées répondent.

**Conséquences** : `02` §20.5 à §20.7, `15` RG165, `17b` (écran « Santé technique »), runbook `staging` §8

**Échéance** : appliquée le 2026-12-14

## D109 — Lot 3bis, jalon RUJ : tableau de bord, files et décisions du backoffice selon les maquettes

**Sujet** : reproduire les maquettes du travail quotidien du backoffice (`proto-bo-accueil`, `proto-bo-listes`,
`proto-bo-decision`, état `provisoire` de `proto-bo-mobile`) sur le tableau de bord, les listes de file, Inscrits et les
neuf décisions

**Arbitre** : **Fondateur** (onze questions posées à la préparation, F0) ; règles : `product-owner` ; architecture :
`architecte` ; formes : `expert-ux` ; sécurité : `expert-cybersecurite` (aucun veto)

**Statut** : **Tranchée le 2026-12-14.** La maquette fait foi partout où les réponses ci-dessous ne l'écartent pas, hors
donnée non servie et contenus ou gestes existants qu'elle ne dessine pas (RU-26). Un doute se pose au fondateur, jamais
tranché en silence.

**Énoncé** (réponses F0, `archives/jalons/ruj/F0.md`) :
(1) **Colonne** : « Files » dépliée sur le tableau de bord, avec les compteurs, comme la maquette. **D74 amendée pour
cette seule page.**
(2) **Hors délai** : rouge et en mots (**D91 confirmée**), écart de couleur assumé avec la maquette.
(3) **Inscrits, adresse** : aucune adresse, même masquée (**D93 confirmée**) ; nom public ou alias seul.
(4) **Tableau de bord, non dessiné** : l'alerte « rôle administrateur accordé » devient une ligne « SÉCU » d'Alertes ;
« autres pays » s'ajoute à la ligne des pays ; la revue hebdomadaire passe en bloc replié en bas de page, administrateur
seulement.
(5) **Échecs de synchronisation** : lien provisoire vers la vue actuelle d'Inscrits filtrée sur les échecs, avec son
rejeu ; elle disparaît quand le jalon RUK livre l'écran dédié.
(6) **Files de vérification et de contestation** (files 4 à 6) : un tableau unique, hors délai triées en tête, filtre
« Hors délai seuls ». `08` RG66 et CA42 amendés.
(7) **Inscrits, colonnes** : les 8 dessinées ; le reste se lit sur la fiche ; un compte suspendu garde une mention sous
le nom.
(8) **« Ce n'était pas moi »** : court dialogue, marche à suivre, aucune route nouvelle. La marche à suivre ne cite que
des gestes existants (`17b` §3.14.e) : aucune fonction ne change un mot de passe au backoffice. Le fondateur relit le
texte à F1a.
(9) **Raccourcis** : `g t`, `g f`, `g c`, et une lettre pour chaque rubrique non dessinée ; les chiffres disparaissent.
(10) **Connexion, activation, erreurs** : habillage seul ; même contenu, même ordre, mêmes textes ; validé sur captures.
(11) **Huit décisions sans maquette** : deux arrêts, F1a après le profil marque, puis F1.

**Règles qui en découlent** : après une décision, l'entrée suivante **ne s'ouvre ni ne se prend seule** (ouvrir =
prendre en charge, et rien d'autre ne prend) ; un seul cadre de décision et un seul gabarit de liste pour les neuf
files ; textes réglementaires mot pour mot, clés gelées par `archives/jalons/ruj/modele-secu.md` §1 (RU-30).

**Bornes** : aucune route d'API, aucun champ, aucune migration, aucun droit ; `apps/web/src` et `packages/ui`
inchangés ; aucune valeur estimée.

**Réversibilité** : des écrans et des textes du backoffice. Aucune donnée.

**Ce qui reste ouvert** : texte du dialogue (8), relu à F1a ; écrans dédiés des échecs, des actions à valider et des
fiches (RUK) ; files et téléphone du Lot 4.

**Conséquences** : `15` (RG15, RG17, RG18, RG21, RG24, RG114, RG118) ; `17b` (§1.3, §1.7, §2, §2.2, §2.5, §2.6, §2.7,
§3.14.e, §4.9, §4.11, §6.3) ; `08` (RG66, CA42) ; `05` (RG97) ; `22-refonte-ux-ui/06a` §5, `06b` §7 et §8, E04, E05,
E05c, E16 §9 ; détail dans `archives/jalons/ruj/`

**Échéance** : jalon RUJ, avant la recette F1

## D110 — Audience de chaque réseau, en carrousel, sur le profil ouvert et l'aperçu

**Sujet** : la section « Audience » du profil créateur donne accès à l'audience de **chaque** réseau, et pas seulement
du principal, sans changer le rendu

**Arbitre** : **Fondateur** (demande du 2026-12-15, B1) ; données et contrat : `architecte` (B2 à B4) ; anonymat :
`expert-matching` (B5, GO sous C1 à C7) ; formes : `expert-ux` ; spécifications : `product-owner` (B6)

**Statut** : **Tranchée le 2026-12-15.**

**Énoncé** (`archives/jalons/ruj/ux-audience-carousel.md`, `matching-audience-carousel.md`, `tech-audience-carousel.md`) :
(1) **Écran (B1, fondateur)** : rendu actuel inchangé, flèches gauche et droite dans la tête de la section, plutôt que le
segmenté C22 de la maquette ; hauteur stable ; tête compensée en jeton pour ne pas grandir ; une seule diapositive :
aucune flèche, DOM identique.
(2) **Base (B2)** : quatre colonnes dérivées par ligne sur `profiles.creator_public_networks` (pays principal et sa
tranche, tranche de genre, tranches des autres pays et des âges), aucune table neuve ; une seule fonction de dérivation
par ligne, qui réécrit la vitrine avec les mêmes valeurs quand la ligne est principale ; reprise idempotente.
(3) **Contrat (B3)** : `audience` (nullable) dans l'objet de chaque ligne du **profil ouvert et de l'aperçu seuls**,
par une fonction de lecture neuve et la porte `search.open_creator_profile()` ; la carte, les sélections et la vue du
backoffice gardent leur schéma strict, sans elle ; `creator_layer_a()` inchangée.
(4) **Onglet « après » (B4)** : parts exactes de chaque ligne, au créateur seul ; `after.audienceShares` gardé.
(5) **Anonymat (B5)** : RG58 telle quelle par ligne, part < 10 % non servie, aucun seuil neuf, aucune facette ni raison
sur une ligne secondaire.

**Amende** : EC-L2D-9 (la vitrine reste celle du principal, les lignes portent la leur), EC-RUD-9 (E02b-Q2, E15-Q3),
l'écart F1 RUH Q3 (`22-refonte-ux-ui/06b`), D101 et D107 (« aucun champ ») ; `10` RG50 et CA6 (le profil = la carte, plus
la région et l'audience par ligne).

**Bornes** : aucune route, aucune dépendance, aucun jeton ; aucun droit à `influx_advertiser` ; aucun montant.

**Réversibilité** : élevée, tout est dérivé (porte de `0327` recréée et colonnes retirées par une migration neuve).

**Ce qui reste ouvert** : acceptation écrite du risque résiduel et du plafond de 60 profils par jour
(`expert-cybersecurite`, avant `production`) ; information des créateurs (C7, Lot 6) ; ligne du chantier
(`chef-de-projet`).

**Conséquences** : migrations `0350` à `0352` (numéros à revérifier) ; `07`, `10`, `03`, `04` §5.2, E02b, E15, `06b`
§7, `18` (B6) ; `CLAUDE.md` §9

**Échéance** : ligne donnée par `chef-de-projet` (RUJ ou jalon propre), avant la recette F1

## D111 — Lot 3bis, jalon RUK : fiches, recherche identifiée et administration du backoffice selon les maquettes

**Sujet** : reproduire les maquettes `proto-bo-fiche-compte`, `proto-bo-campagne`, `proto-bo-recherche` et
`proto-bo-admin` (E06.1, E06.2, E17.1, E13.1, E21.1 à E21.7)

**Arbitre** : **Fondateur** (quatre questions à la préparation, F0 ; question FA, posée par `architecte`) ; règles :
`product-owner` ; architecture : `architecte` ; formes : `expert-ux` ; sécurité : `expert-cybersecurite` (aucun veto)

**Statut** : **Tranchée le 2026-12-16 (F0) et le 2026-12-17 (FA).** La maquette est la source de vérité : structure,
ordre, textes, mesures. Elle ne cède qu'à F0, à la donnée non servie et aux contenus ou gestes existants qu'elle ne
dessine pas (RU-26). Un doute se pose au fondateur, jamais tranché en silence.

**Énoncé** (`archives/jalons/ruk/F0.md`, « recommandés partout ») :
(1) **Échecs de synchronisation** (E21-Q01, RU-40) : écran dédié `/files/echecs-synchronisation` (E21.1) ;
`/inscrits?syncState=failed` y redirige ; Inscrits perd son rejeu et ses filtres de synchronisation ; « Actions à
valider » garde l'adresse `/double-validation` (liens des e-mails) et se range dans Files.
(2) **État d'une campagne** (E17-Q13) : « Publiée » au backoffice aussi, un mot par état ; écart à la maquette, qui
écrit « Ouverte ».
(3) **Recherche identifiée** (E13-Q11) : densité `bo` pour le rail, la bande, le pied et les boutons ; cartes aux
mesures de la maquette.
(4) **Arrêts** : F1a après les deux fiches de compte, sur `staging`, avant campagne, recherche et administration ; les
écrans sans maquette (réglages de recherche, sources de registre, invitations internes, six autres actions de double
validation, confirmation d'identité) sont relus sur captures à F1, au gabarit E21.

**Dérogation à « API inchangée »** (`archives/jalons/ruk/FA.md`, réponse a, fondateur 2026-12-17 : « Ajoute le champ `setting`
à l'API ») : la ligne de la file des échecs gagne le champ additif `setting`, qui nomme le réglage manquant (`05` RG160
point 4), nul hors `configuration_missing` (commit 06a). Un nom de réglage, jamais sa valeur. Ni route, ni migration,
ni lecture journalisée nouvelle. C'est la **seule** dérogation.

**Règles qui en découlent** :
- **Rien de perdu** (RU-26) : chaque geste et chaque donnée d'exploitation existants gardent leur place, repliés quand
  ils sont rares ;
- **Double validation intacte** (D84, `03` PD1 à PD7, RU-41) : écran distinct, 60 secondes, mot de passe et code
  (B-5), justification écrite en mode dégradé, objet jamais nommé par un identifiant ; appels inchangés ;
- **Lectures journalisées inchangées** : fiche une fois par ouverture, visuel au seul geste (RU-42, couverture au geste
  **sans carrousel**), chaque recherche identifiée, campagne ;
- donnée identifiée dans C62 seulement ; aucun montant, aucun taux, aucune devise, aucun tarif créateur (D48, D78) ;
- campagne publiée ou en pause figée ; brief entier et 21 champs corrigeables (RU-39) ;
- textes réglementaires mot pour mot (RU-30), clés gelées par `archives/jalons/ruk/modele-secu.md` §1.

**Confirme** : D84, D87 (RU-39, RU-41, RU-42), D93.

**Bornes** : aucune route, aucune migration, aucun droit, aucun champ hors `setting` ; `apps/web/src`, `packages/ui`,
`packages/domain` et `supabase` inchangés.

**Réversibilité** : élevée, des écrans, des textes du backoffice et un champ de contrat additif. Aucune donnée.

**Ce qui reste ouvert** : Suspendre et Réattribuer (E06-Q17) ; désactivation et transfert d'un compte interne
(E21-Q17, Lot 5) ; état `lot4` de la recherche ; files et téléphone du Lot 4 ; écarts des arbitres à soumettre en
recette (`22-refonte-ux-ui/06b` §8) ; avis RGPD sur E21-Q15 et E21-Q23 (Lot 6).

**Conséquences** : `15` (RG40, RG41, RG42, RG44, comptes internes) ; `17b` (§1.3, §1.7, §3.3, §3.5, §3.6, §3.8, §3.11,
§3.13, §3.15) ; `05` (RG83, RG97, RG99, RG101) ; `10` (RG71, RG73) ; `22-refonte-ux-ui/06a` §5, `06b` §7 et §8, E06a,
E06b, E17, E13, E21a, E21b §9 ; détail dans `archives/jalons/ruk/`

**Échéance** : jalon RUK, avant la recette F1

## D112 — Messagerie du Lot 4 : six arbitrages sur la maquette (écran 22)

**Sujet** : **Six points où la maquette de la messagerie s'écarte de règles écrites**

**Arbitre** : **Fondateur** ; veto `expert-cybersecurite` à recueillir sur (1)

**Statut** : **Tranchée (2026-12-19)**, fondateur : « oui à tes quatre recommandations, commite la maquette » (1 à 4),
puis « oui je confirme les deux » (5 et 6).

(1) **Documents** : joints depuis la zone de saisie, affichés en carte dans le fil, sans onglet séparé. Images seulement.
Dans le fil commun, le document d'une partie est contrôlé par INFLUXX avant d'être transmis à l'autre, qui n'en voit rien
d'ici là (`12` RG71 à RG73 gardées). Contrat, devis et facture restent hors de la messagerie (`12` RG70).
(2) **Liste des conversations au backoffice** : une entrée « Conversations », limitée aux conversations dont l'agent est
participant. La recherche porte sur les noms, la campagne et la référence, jamais sur le texte des messages (`12` RG62).
(3) **Échange direct entre un membre et INFLUXX, hors campagne** : admis, sans mise en relation ni affaire. Une marque et
un créateur ne se parlent toujours que dans une mise en relation validée (D45).
(4) **Mode clair** : pas au Lot 4, livré en sombre ; à décider pour tous les écrans à la fois (`20` Q6).
(5) **Ordre et alignement** : au sélecteur du commercial, marque à gauche, espace commun au centre, créateur à droite ; sur
les trois profils, ses propres messages à droite, ceux des autres à gauche. Remplace l'ordre de `20` §7.4 et les trois
alignements de `17b` §3.4.b.
(6) **Annonce des apartés** : l'information générale reste dans les CGU et aux autres endroits de `12` RG102 et RG141 ;
l'écran de conversation ne suggère jamais à une partie l'existence de l'aparté de l'autre (`12` RG118).

**Confirme** : D6, D45, D47, D58.

**Ce qui reste ouvert** : l'avis d'`expert-cybersecurite` sur (1), absence d'antivirus comprise (`12` Q5, `03` E1-11) ; la
rédaction de l'annonce des apartés (juriste, veto
`expert-conformite-rgpd`) ; récapitulatif et alerte sur les montants, spécifiés en `12` §L, à confirmer par le
fondateur ; reste de `12` Q16 et Q18. **Confirmés par le fondateur le 2026-12-19** (« oui je confirme les trois choix ») : file
commune pour un membre sans commercial (RG149), aucun extrait de message dans la liste du commercial (RG155), bandeau
permanent de supervision gardé (RG31).

**Conséquences** : reportées le 2026-12-19 dans `12` (§F, §L), `17` §4.7 et §4.8, `17b` §1.2, §3.4.b et §3.4.e, `20` §7, `03`
§3.4 et `04` §5.7.2 ; gestes de la maquette encore à spécifier : `docs/audit-ux-ui/08-MESSAGERIE-LOT-4.md` §3

**Échéance** : spécifications du Lot 4

## D113 — Lot 4 : découpage en onze jalons et sept arbitrages

**Sujet** : **Plan du Lot 4 (`archives/jalons/lot4-plan.md`) et ses sept questions**

**Arbitre** : **Fondateur**

**Statut** : **Tranchée (2026-12-19)**, fondateur : « oui à toutes tes recommandations ».

(1) **Maquettes** : demande de contact, « Mes candidatures », suivi des demandes et acceptation sont dessinés avant L4B et L4D.
(2) **Récapitulatif et alerte sur un montant** (`12` RG156 à RG166) : gardés, livrés en L4J.
(3) **Gestes de la maquette** : « À répondre », non-lus par espace, ouverture sur l'espace qui a du nouveau et émojis
gardés ; épingler, saisie en cours et « marquer non lu » reportés après le Lot 4.
(4) **Lecture hors journal** : un administrateur du projet Supabase peut lire les messages sans trace dans INFLUXX (`12`
RG64). Limite acceptée ; les détenteurs de cet accès sont limités au strict nécessaire.
(5) **Valeurs de départ**, toutes en table : prise en charge 4 h ouvrées, verrou 30 min, acceptation 7 jours, relances J+3
et J+6, 20 créateurs par envoi, 60 propositions par jour et par commercial.
(6) **Nouvelle proposition après un refus**, sur la même campagne : autorisée par un administrateur seul, au cas par cas,
motivée et journalisée (`13` RG64).
(7) **Liens dans un message** : affichés en clair, non cliquables (`12` RG41).

**Ce qui reste ouvert** : veto `expert-cybersecurite` sur (4) ; ce que les CGU disent de (4) et la portée du récapitulatif
(`12` Q18) : juriste, avant `production` ; préalables techniques P1 à P13 du plan.

**Échéance** : préparation des jalons du Lot 4

## D114 — Comptes sociaux : Couche A anonyme avant la révélation, Couche I (nom, URL, abonnés exacts) après la double acceptation

**Sujet** : **Visibilité des données publiques (nom de compte, URL, abonnés exacts) vs anonymisation `D16`/`D45`**

**Arbitre** : **Fondateur** + `expert-matching` + `expert-cybersecurite`

**Statut** : **Tranchée 2026-12-16 (Fondateur)**

**Option 1 retenue :** frontière Couche A (tranches, zéro handle/URL/exact avant révélation `D45`) → Couche I (nom, URL, abonnés exacts après double acceptation `D45`).

Ancien identifiant : `DG-1`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-2`, `SA-3`

## D115 — OAuth officiel et badges : l'OAuth accorde `account_verified`, la collecte API alimente `audience_verified`

**Sujet** : **Articulation OAuth officiel vs attribution manuelle des badges (`08` RG9, `D34`, `D65`)**

**Arbitre** : **Fondateur** + `product-owner` + `expert-conformite-rgpd`

**Statut** : **Tranchée 2026-12-16 (Fondateur)** *(porte juriste `D34` en `production`)*

**Option A retenue :** OAuth accorde automatiquement `account_verified` (`oauth_official`) et la collecte API active/fraîche alimente `audience_verified` (`official_api`, débloquant `engagement_band`), distincts du constat manuel.

Ancien identifiant : `DG-2`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-1` (`SAC-06`), `SA-2`

## D116 — Consentement démographique : opt-in par défaut, maintien transitoire des dimensions déjà saisies

**Sujet** : **Consentement démographique granulaire opt-in : transition des profils manuels existants (`07` RG63, `D110`)**

**Arbitre** : **Fondateur** + `product-owner` + `expert-conformite-rgpd`

**Statut** : **Tranchée 2026-12-16 (Fondateur)**

**Option A retenue :** opt-in strict par défaut (`false`) sur toute donnée API officielle ; maintien transitoire à `true` pour les dimensions déjà saisies manuellement avant `SA-2`, avec les 4 interrupteurs de retrait immédiat.

Ancien identifiant : `DG-3`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-2` (`SAD-01`)

## D117 — Scores en Couche A : note sur 100, niveau de confiance et explications neutres

**Sujet** : **Exposition du Trust Score & Performance Score en Couche A (note `/100` vs palier) et libellés `D34`**

**Arbitre** : **Fondateur** + `expert-matching` + `expert-cybersecurite` + **Juriste** (`production`)

**Statut** : **Tranchée 2026-12-16 (Fondateur)** *(revue `expert-cybersecurite` `SAG` + juriste `D34` en `production`)*

**Retenue :** note entière `/100` toujours accompagnée de son niveau de confiance et de 2–4 explications neutres sans valeur brute ; jamais de mention « sans faux abonnés » (`D34`).

Ancien identifiant : `DG-4`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Amendement proposé (SAFS-2, fondateur, option A, 2026-12-31)** : un signal `ANOM_*` ouvert ne change ni la note ni les codes servis en Couches A et I ; la déduction `T6` n'y entre qu'après `reviewed_actioned` (porte `SAI`), `reviewed_benign` n'ôte rien ; créateur et backoffice voient la déduction provisoire. Avis `product-owner` et `expert-conformite-rgpd` attendus avant `production`.

**Échéance** : bloque `SA-3` (`SAG-02`, `SAH`)

## D118 — Schéma `social`, opérations élevées E-7, E-8, E-9 et rôle `influx_social_definer`

**Sujet** : **Schéma SQL dédié `social` + 3 opérations élevées nommées (`E-7`, `E-8`, `E-9`) + rôle `influx_social_definer`**

**Arbitre** : `architecte` + `expert-database` + `expert-cybersecurite`

**Statut** : **Tranchée 2026-12-16 (Fondateur)** *(revue `I-4` `expert-cybersecurite` en `SAA`)*

**Retenue :** schéma `social` isolé (zéro droit `influx_advertiser`, `oauth_tokens` verrouillée `USING(false)`, zéro `BYPASSRLS`), 100 % aligné `03` P1–P7.

Ancien identifiant : `DG-5`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-1` (`SAA-01`)

## D119 — Jetons chiffrés par l'application : AES-256-GCM, AAD et rotation `kid`

**Sujet** : **Stockage chiffré applicatif AES-256-GCM + AAD (`node:crypto`) vs `pgcrypto` / Supabase Vault**

**Arbitre** : `architecte` + `expert-cybersecurite`

**Statut** : **Tranchée 2026-12-16 (Fondateur)**

**Retenue :** chiffrement applicatif **AES-256-GCM + AAD + rotation `kid` (`SOCIAL_TOKEN_ENCRYPTION_KEYS`)** dans `apps/api/src/platform/token-cipher.ts` (clé hors base, zéro dépendance tierce).

Ancien identifiant : `DG-6`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-1` (`SAA-03`)

## D120 — Trust Score : barème en six sous-indicateurs, « Non vérifié » et jamais 0/100

**Sujet** : **Barème et pondérations du **INFLUXX Trust Score** (`trust-v1.0` : 30 / 20 / 15 / 15 / 10 / 10) et état `unverified`**

**Arbitre** : **Fondateur** + `product-owner` + `expert-matching`

**Statut** : **Tranchée 2026-12-16 (Fondateur)**

**Retenue :** barème 6 sous-indicateurs dans `weights.ts` (`05` §2.2), cas froid neutre `7/10` sur `T6`, annulation après classement `reviewed_benign`, et affichage **« Non vérifié »** (jamais `0/100`) pour un compte non connecté.

Ancien identifiant : `DG-7`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-3` (`SAF-01`)

## D121 — Performance Score : pondérations 35, 30, 25, 10 dans un fichier de constantes unique

**Sujet** : **Ajustement de la pondération du **INFLUXX Performance Score** (`35 / 30 / 25 / 10` au lieu de `35 / 30 / 20 / 15`), fichier unique de constantes et priors de démarrage**

**Arbitre** : **Fondateur** + `expert-matching` + `product-owner`

**Statut** : **Tranchée 2026-12-16 (Fondateur)**

**Retenue + directive fondateur :** **35 % Visibilité · 30 % Engagement · 25 % Régularité · 10 % Progression** avec redistribution dynamique, priors `social.benchmark_priors` (`N ≥ 30`), et **toutes les pondérations centralisées dans un fichier de constantes unique** (`packages/domain/src/scoring/weights.ts`) pour faciliter l'optimisation ultérieure.

Ancien identifiant : `DG-8`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-3` (`SAF-02`, `SAF-03`)

## D122 — Score global dès deux réseaux calculés, affiché sur le profil anonyme ouvert seulement

**Sujet** : **Règle d'affichage du score global multi-réseaux et placement sur la carte de recherche résumée (`D101`)**

**Arbitre** : **Fondateur** + `expert-ux` + `expert-matching`

**Statut** : **Tranchée 2026-12-16 (Fondateur)**

**Retenue :** score global affiché uniquement dès **≥ 2 réseaux calculés** (pondération `log10(abonnés) × γ_conf` + alerte disparité ≥ 20 pts) ; scores affichés sur le **profil anonyme ouvert uniquement** (carte `PhotoCard` gardée légère conformément à `D101`).

Ancien identifiant : `DG-9`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-3` (`SAH-04`)

## D123 — Rétention des données API : 30 jours, purge sous 24 h après révocation

**Sujet** : **Politique de rétention stricte des données API brutes (30 j max / purge 24 h sur révocation pour YouTube III.E.4)**

**Arbitre** : `architecte` + `expert-conformite-rgpd` + **Fondateur**

**Statut** : **Tranchée 2026-12-16 (Fondateur)**

**Retenue :** `retention_expires_at = +30 j` (renouvelé par synchro active) et purge sous **24 h** après révocation/déconnexion ; documenté dans la Politique de confidentialité avant Google OAuth Verification.

Ancien identifiant : `DG-10`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-1` (`SAB-06`, `SAC-05`)

## D124 — Clients API natifs (`node:crypto`, `boundedFetch`), aucun SDK Google

**Sujet** : **Clients API natifs `node:crypto` + `boundedFetch` (zéro `googleapis` / zéro SDK externe)**

**Arbitre** : `architecte`

**Statut** : **Tranchée 2026-12-16 (Fondateur)**

**Retenue :** zéro `googleapis`, clients REST natifs + Zod, aligné `D64` et `D90`.

Ancien identifiant : `DG-11`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-1` (`SAC-01`)

## D125 — Alertes AL66 à AL72 ; synchronisation par défaut 24 h (statistiques), 7 j (démographie)

**Sujet** : **Catalogue d'alertes `AL66`–`AL72` et fréquence de synchronisation par défaut (24 h stats / 7 j démographie)**

**Arbitre** : `architecte` + `product-owner` + `integrateur`

**Statut** : **Tranchée 2026-12-16 (Fondateur)**

**Retenue :** alertes `AL66`–`AL72` (`02` §4.5) sous cadence `D108`, fréquences configurables en table `social.providers`.

Ancien identifiant : `DG-12`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque `SA-1` (`SAC`), `SA-4` (`SAI-01`)

## D126 — Lot 6.1 MVP : cinq jalons macro SA-1 à SA-5, treize jalons SAA à SAM, quatre réseaux

**Sujet** : **Organisation en **Lot 6.1 MVP** unique et cohérent (`SA-1` → `SA-5`) incluant YouTube, Instagram, TikTok et Facebook**

**Arbitre** : **Fondateur** + `chef-de-projet`

**Statut** : **Tranchée 2026-12-16 (Fondateur — amendée ×2)**

**Arbitrage fondateur :** **Lot 6.1 MVP (`SA`)** en **5 jalons macro** (`SA-1` Socle+YouTube → `SA-2` Consentements+UI → `SA-3` Scoring+UI → `SA-4` Backoffice+Sécurité → **`SA-5` Instagram+TikTok+Facebook**), exécutés en **13 sous-jalons D77 (`SAA`–`SAM`, 80 commits)**. Cohabitation locale `main` : **Option A** (zéro `supabase db reset` local sur `54322`, preuve `db`/`e2e` sur CI `origin/gemini-social-apis`).

Ancien identifiant : `DG-13`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque Démarrage Lot 6.1

## D127 — Google : projets Cloud distincts `staging` et `production`, vérification OAuth soumise dès SA-2

**Sujet** : **Soumission Google OAuth App Verification (prérequis non technique) et lien société `D25`**

**Arbitre** : **Fondateur** + **Juriste**

**Statut** : **Tranchée 2026-12-16 (Fondateur)** *(porte `production`)*

**Retenue :** projets Google Cloud distincts `staging` et `production` (`D70`), mise à jour Politique de confidentialité (*Limited Use* + 30 j) et soumission Google OAuth Verification (2–6 sem.) dès `SA-2` en `staging`.

Ancien identifiant : `DG-14`, registre provisoire de la branche `gemini-social-apis` (`docs/ai/decisions-gemini.md`, où se trouve l'argumentaire).

**Échéance** : bloque Ouverture `production` YouTube

## D128 — Écran 23 : demande, candidature et suivi (L4B)

**Sujet** : **Neuf points laissés ouverts par la maquette `ecran-23-mise-en-relation.html` (L4B-F)**

**Arbitre** : **Fondateur** (délégation à Claude, 2026-12-22 : « prends toi-même les décisions »)

**Statut** : **Tranchée 2026-12-22 (Fondateur, par délégation)**

**Retenue :**
1. **Retrait** d'une demande ou d'une candidature : seulement tant que le commercial n'a pas validé, avec fenêtre de confirmation. Après validation, l'autre partie a pu la voir : on n'efface pas ; l'initiateur refuse à l'acceptation (L4D).
2. **Motif de la marque** : non vide, 1 000 caractères au plus, compteur affiché.
3. **Motif de refus par l'autre partie** : liste typée **obligatoire** (le commercial doit savoir pourquoi) ; jamais attribué à la marque côté demandeur (`11` RG72, RG77).
4. **Nouvelle demande après un refus d'INFLUXX** : permise tout de suite, sans délai de carence ; le plafond P5 (10 demandes actives) et la lecture du commercial suffisent. À rouvrir si un abus est observé.
5. **Signal de coordonnées** dans la demande de la marque : présent comme pour la candidature, avertit sans bloquer ni modifier, aucune copie (`11` RG51).
6. **Libellés** « Demandes », « Conversations », « Invitations » validés (FR/EN dans les clés i18n de la maquette).
7. **Cinq cas bloquants de « Candidater »** : formulation de la maquette retenue ; relecture à la recette humaine.
8. **Résumé des CGU** (version 3 du 2 novembre 2026) : texte provisoire ; **à valider par le juriste avant `production`** (non tranché ici).
9. **Une seule validation commerciale** avant l'acceptation (D84), à reprendre à l'écran de L4D.

Écarts de la maquette avec `17` confirmés : tarif et net estimé retirés (D78, D48) ; adresse d'exemple omise (D46) ; motif reformulé par le commercial ; motif « budget insuffisant » retiré.

**Échéance** : point 8 bloque l'ouverture `production`.

## D129 — Recette interface du 2026-12-23 : logos réseaux, pastilles sur photo, recherche de campagnes

**Sujet** : **trois retouches d'interface demandées par le fondateur le 2026-12-23**

**Arbitre** : **Fondateur** (réponses aux trois questions de l'analyse d'impact, 2026-12-23)

**Statut** : **Tranchée 2026-12-23 (Fondateur)**

**Retenue :**
1. **Logos des réseaux à côté du nom** : partout où « Profil {alias} » est écrit sur la fiche anonyme (E02b, sous le titre et dans la ligne « qui »), l'aperçu créateur (E15) et la carte de la recherche de profils (C31), les logos des réseaux déclarés suivent le nom, réseau principal d'abord, chacun une fois. Sur la carte, ils doublent ceux posés sur la photo : ce second jeu est décoratif (`aria-hidden`), le premier reste nommé. Le badge « vérifié » garde sa place à droite. Aucune donnée nouvelle servie.
2. **Pastilles des réseaux posées sur une photo** (cartes C31 et C48) : fond plus transparent, voile `--effect-photo-scrim-soft` (50 % ; relevé de 45 à 50 % le 2026-12-24 pour tenir 3:1 (WCAG 1.4.11), revue testeur F3) au lieu du voile de 82 %, le glyphe reprenant l'ombre `--effect-photo-shadow` pour rester lisible (WCAG AA) ; aucune couleur nouvelle.
3. **Recherche de campagnes du créateur** (`campagnes`, E08.1) au style de la recherche de profils de la marque (M4) : barre de pilules (C30), bouton « Filtres » et boîte de dialogue (C28), bandeau du compteur et du tri, grille de cartes, pied « Page n sur N » (comme D103) au lieu de « Voir la suite » (RG36 amendée : pages explicites, jamais un défilement sans fin). **Avance EC-L3D-2 et RU-35** (filtres C1 à C4, C6, C7 de `11` RG27 ; RG29 à RG32 ; CA11 à CA14) du Lot 6bis ; **amende D87 (a)**.
   - Pilules de la maquette `proto-campagnes-createur.html` : « Mes thématiques » et « Mes réseaux » (valeurs tirées du profil, libellé nommant les valeurs une fois activée, RG31), « Pays », « Produit envoyé » (C6) ; **désactivées à l'arrivée** (maquette).
   - Boîte « Filtres » : thématique (C1), réseau (C2), format (C3), pays d'audience visé (C4), nature de la contrepartie (C6), « campagnes auxquelles je peux candidater » (C7). **C5 reste suspendu (D78)** : aucun filtre ni affichage de montant.
   - Filtrage par l'API seule (cumulatif, RG29), journalisé dans `search.search_queries` avec un `view_mode` propre au fil créateur (RG32) ; un résultat vide nomme les critères et propose d'en retirer (RG30).

**Conséquences** : `11` (amendement en tête, RG36), `17` §5.5, contrat `@influx/contracts/open-campaigns`, porte SQL du fil, `21` §8.

**Échéance** : aucune.

## D131 — Cartes du fil de campagnes au style des cartes photo de la recherche de profils

**Sujet** : **la carte C48 du fil de campagnes du créateur (E08.1)**, demandée le 2026-12-25 : « identique en style » à la carte photo C31 de la recherche de profils ; sans photo, une image stylisée par défaut avec le logo de la marque au premier plan.

**Arbitre** : **Fondateur** (2026-12-25, maquette validée)

**Statut** : **Tranchée 2026-12-25 (Fondateur)**

**Retenue** (la maquette `docs/audit-ux-ui/prototypes/proto-cartes-campagnes.html` fait foi, D109) :
1. **Anatomie de C31** : photo en 4:3 aux coins de carte, sans cadre autour de la carte ; pastille en haut à gauche ; pastilles des réseaux demandés en bas à droite (voile de 50 %, D129 (2)) ; texte sous la photo. **Pas de cœur** : un créateur ne garde pas de campagne dans une sélection.
2. **Lignes** : (1) petit logo de la marque (plaque de 20 px), nom de la marque en gras, coche « vérifiée » poussée à droite, comme « Profil XXXX » ; (2) titre de la campagne, seul lien de la carte, étiré sur la carte, deux lignes au plus ; (3) ce qui est demandé ; (4) pays et thématique ; (5) délai de candidature, en teinte d'avertissement à 3 jours ou moins.
3. **Pastille sur la photo** : « Plus que N jours » (3 jours ou moins), sinon « Nouvelle » (publiée depuis 3 jours au plus, `publishedOn`), sinon aucune ; carte grisée (RG26) : « Candidatures closes », aucun lien.
4. **Sans photo** : fond stylisé **A** (dégradé aux deux teintes propres à la carte et trame de points), le logo de la marque au premier plan sur sa plaque claire (72 px, coins de carte, ombre) ; sans logo, ses initiales. Teintes tirées des séries de données de la charte, choisies de façon stable par campagne. Variantes B et C de la maquette écartées.
5. **Aucun montant** (D48, D78) ; aucune donnée nouvelle : la carte de l'API porte déjà la photo, le logo, le badge, les réseaux, le délai et `publishedOn`.
6. **Textes de la maquette, mot pour mot** (recette du fondateur, 2026-12-26 : « trop de texte, illisible ») :
   - nom de la marque sur une ligne, coupé par « … » ;
   - ligne (3) : livrables groupés par réseau, réseau écrit une fois, formats courts au pluriel (« Instagram : 1 Reel, 2 stories »), puis la nature courte de la contrepartie (« produit envoyé », « rémunéré », « rémunéré + produit envoyé », « affiliation ») ;
   - ligne (4) : pays et thématiques sans le préfixe « Audience visée : ».
   La mention « À négocier avec votre commercial » et les libellés longs de la contrepartie **quittent la carte** et restent sur la fiche (E08.2). La maquette n'écrit pas la nature d'une campagne payée ; « rémunéré » est gardé pour qu'un brief « produit offert » ne se lise pas comme un brief payé (RG15, Q13). Amende l'amendement RUG-00 de `11` RG15 pour la carte seule.

**Conséquences** : front seul (`FeedCard` C48 et ses usages : fil créateur, aperçu de la marque), jetons du fond par défaut (KEO, `20` §11), comparaison visuelle `E08.1:fil`, `11` (carte du fil).

**Échéance** : aucune.

## D130 — E-mails de mise en relation : un seul lien, la page de détail ; noms lus par le worker après révélation

**Sujet** : **ce que le worker lit et écrit dans les e-mails `intro.*`** (L4D ligne 04 : `13` RG78 exige les deux noms, le commercial, une adresse INFLUXX pour lui répondre et un lien ; D69 (2) refusait tout lien, et hors session de membre aucune politique ne laissait lire le nom de la marque)

**Arbitre** : **Fondateur** (2026-12-24, réponse aux deux questions de l'arrêt de la ligne L4D-04)

**Statut** : **Tranchée 2026-12-24 (Fondateur)**

**Retenue :**
1. **D69 (2) amendée** : « aucun lien » vaut pour tous les e-mails de la file **hors `intro.*`**. Les e-mails `intro.invitation`, `intro.reminder` et `intro.reveal_confirmation` portent **un seul lien**, la page de détail de la mise en relation sur le site public (`INFLUX_PUBLIC_SITE_URL`, `/{fr: mises-en-relation | en: introductions}/invitations/{id}`) ; c'est aussi « l'adresse INFLUXX pour répondre au commercial » de RG78, aucune adresse e-mail n'étant donnée. Le contrôle de sortie écarte ce lien sous sa forme exacte (ni requête, ni fragment, jamais dans l'objet) et refuse tout autre lien, adresse ou domaine ; `agent_instruction`, `decline_neutral`, `expiry_neutral` et `rejection_motivated` restent sans lien. Origine absente : échec visible `public_site_url_missing`.
2. **Politique I-4** : `influx_intro_owner` lit, **hors session de membre seulement**, la ligne `profiles.advertiser_profiles` (raison sociale) et le prénom de `identity.agent_profiles` des parties et du commercial d'une mise en relation **révélée** ; la lecture passe par `matching.introduction_email_context(bigint, text)`, `SECURITY DEFINER`, exécutable par `influx_worker` seul (`0429`). Le nom du créateur est son alias public (`07` RG23) ; aucun droit sur une coordonnée.

**Conséquences** : `0429`, `connectors/brevo/{index,mapping}.ts`, `domains/introductions/introduction-email.ts`, `locales/{fr,en}/email.json` (section `introduction`). Textes à relire par le fondateur avant la production (D48).

**Échéance** : aucune.

## D132 — Arrivée des messages à l'écran : sondage par l'API, sans connexion permanente

**Sujet** : **transport des messages vers l'écran du membre** (`archives/jalons/lot4-plan.md` P7 : aucun document ne le fixait ; L4F)

**Arbitre** : **`architecte`** (2026-12-25, ligne L4F-A)

**Statut** : **Tranchée 2026-12-25 (`architecte`)**

**Retenue :**
1. Le front relit par **sondage HTTP de `apps/api`**, sans SSE, WebSocket ni connexion permanente ; **jamais Supabase depuis le front** (règle non négociable 1 : aucune clé, Realtime exclu).
2. Cadences, dans un seul module du front : onglet visible, messages du canal affiché toutes les 5 s (lecture `after` = dernier message reçu), conversation (en-tête, compteurs, accusé) toutes les 15 s, liste toutes les 30 s ; onglet masqué : arrêt, relecture au retour ; échec : délai doublé jusqu'à 60 s ; après un envoi : relecture immédiate.
3. Débits par adresse (`member-rate.ts`) : lecture des messages et accusé 120 par minute, conversation et liste 60, envoi 30, en plus des plafonds par compte de RG40.
4. Réversible : SSE pourra remplacer le sondage derrière la même lecture `after`, sans changer le contrat.

**Options écartées** : SSE et WebSocket (connexions longues, diffusion entre instances Railway, reprise après coupure, dépendance) ; Supabase Realtime (règle 1).

**Conséquences** : `archives/jalons/l4f/modele.md` §1 ; L4F-03 (routes et débits), L4F-06 et 07 (module de sondage) ; P7 close dans `archives/jalons/lot4-plan.md`.

**Échéance** : aucune.
