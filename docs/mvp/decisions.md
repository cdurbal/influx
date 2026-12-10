# INFLUXX — Registre des décisions (D1 à D101)

> Déplacé depuis `CLAUDE.md` §13 le 2026-10-05. Registre résumé (sujet, statut) ; le texte intégral des colonnes d'origine est dans `decisions-detail.md` (§ Dxx), qui **fait foi en cas d'écart**. `CLAUDE.md` ne liste plus que les décisions ouvertes.


À trancher par l'agent indiqué, **avant** l'implémentation concernée. Ne pas inventer de réponse
hors de ce cadre ; mettre ce tableau et `decisions-detail.md` à jour à chaque arbitrage. Les lots cités sont ceux de
`docs/mvp/00-cadrage-mvp-v2.md` (7 lots, 0 à 6). **Une ligne nouvelle ou amendée tient en 250
caractères au plus** (sujet, date, arbitre, l'essentiel du statut) : le reste va dans
`decisions-detail.md`, pour que ce registre reste lisible en entier (seuil du crochet D77 : 30 Ko).

| # | Sujet | Statut | Détail |
|---|---|---|---|
| D1 | Framework React : Vite (SPA) ou Next.js (SSR/SEO) | Tranchée 2026-09-16 (`architecte`) : Next.js (App Router), pages publiques pré-rendues par langue. | § D1 |
| D2 | Framework backend Node : Express / Fastify / NestJS | Tranchée 2026-09-18 (`architecte`) : Fastify 5 dans `apps/api` + un worker du même paquet, service Railway distinct. | § D2 |
| D3 | Structure du dépôt : monorepo (front + back + backoffice) vs multi-repo | Tranchée 2026-09-16 (`architecte`) : monorepo pnpm 11 (`apps/*`, `packages/*`), sans orchestrateur. | § D3 |
| D4 | Librairie UI : headless + utilitaire CSS ou bibliothèque de composants | Tranchée 2026-09-16 (`architecte`) : Tailwind v4 alimenté par un fichier de tokens unique, sans bibliothèque de composants. | § D4 |
| D5 | Accès aux données : client Supabase direct, ORM ou couche maison | Tranchée 2026-09-18 (`expert-database`) : Drizzle, migrations SQL relues, `supabase-js` seulement dans `apps/api`, rôles Postgres sans `BYPASSRLS`, un schéma par domaine. | § D5 |
| D6 | Palette exacte : vert de marque, échelle de gris, tokens clair/sombre | Tranchée 2026-09-17 (`expert-ux` + fondateur) : dark theme partout, vert recalibré AA, succès en sarcelle. Amendée par D73 : ne régit plus que la vitrine ; vert unique `#1dd68a`. | § D6 |
| D7 | Traitement fiscal de la commission : montants hors taxes ou taxes comprises ; TVA / GST / sales tax sur chaque part, selon le pays de la société et celui des parties | `expert-paiement-facturation` + expert-comptable + Fondateur — Ouverte (dépend de D25) Échéance : Avant le Lot 4. | § D7 |
| D8 | Flux financier : INFLUXX encaisse et reverse, ou facture sa seule commission | Tranchée 2026-09-16 (fondateur) : INFLUXX encaisse le contrat et reverse le net créateur via un prestataire agréé. | § D8 |
| D9 | Prestataire de paiement (Stripe Connect ou équivalent) : compatible avec le pays de la société, les reversements internationaux et le multi-devises | `expert-paiement-facturation` + `architecte` — Ouverte, **bloquante** (dépend de D25) Échéance : Étude au Lot 2, tranchée avant le Lot 3. | § D9 |
| D10 | Signature électronique des contrats : solution tierce ou acceptation en ligne horodatée (valeur juridique selon les pays) | `expert-conformite-rgpd` + `architecte` — Ouverte Échéance : Avant le Lot 4. | § D10 |
| D11 | Version 1 du matching : règles explicites pondérées ou approche par score appris | `expert-matching` — Ouverte, repoussée : pas d'algorithme au MVP, collecte des données dès les Lots 2 et 3 Échéance : Après le MVP. | § D11 |
| D12 | Backoffice : application séparée ou espace protégé de l'app membres | Tranchée 2026-09-18 (`architecte`) : `apps/backoffice` séparée (hôte distinct, MFA) ; marque et créateur restent dans `apps/web`. | § D12 |
| D13 | Périmètre du MVP et ordre de livraison des lots | Re-tranchée 2026-09-18 (fondateur) : MVP place de marché courtée, 7 lots (`00`) ; abroge l'arbitrage du 2026-09-16. | § D13 |
| D14 | Modèle d'abonnement complémentaire à la commission (à moyen terme) | Fondateur — Ouverte Échéance : Après le pilote. | § D14 |
| D15 | Influenceurs mineurs : exclusion ou régime spécifique | Tranchée 2026-09-16 (fondateur) : mineurs exclus ; seule règle d'âge « 18 ans ou plus » (2026-10-08) ; CGU `draft-2` à aligner. | § D15 |
| D16 | Pseudos et liens réseaux visibles ou non avant la signature | Tranchée 2026-09-16, précisée 2026-09-24 (fondateur) : pseudos, liens, statistiques masqués jusqu'à la seconde acceptation (D45) ; symétrie : D40, D46. | § D16 |
| D17 | Qui peut signer un contrat | Tranchée 2026-09-16 (fondateur) : tout créateur majeur, particuliers compris. | § D17 |
| D18 | Mécanisme de file d'attente pour la synchronisation des leads | Tranchée 2026-09-18 (`architecte`) : `outbox_events` + worker `FOR UPDATE SKIP LOCKED`, priorité aux révocations. | § D18 |
| D19 | Règle d'arrondi sur les deux parts et dans chaque devise, attribution du reliquat | `expert-paiement-facturation` — Ouverte Échéance : Lot 4. | § D19 |
| D20 | Moment du paiement, annulation, litige, remboursement : sort de chaque part | `expert-paiement-facturation` + Fondateur — Ouverte Échéance : Lot 4. | § D20 |
| D21 | Règles de l'influence commerciale et statut d'INFLUXX par pays ouvert (loi française du 9 juin 2023, FTC, ASA, Bureau de la concurrence du Canada, CONAR…) ; DSA pour les utilisateurs de l'UE | `expert-conformite-rgpd` + juristes — Ouverte Échéance : Niveau de base avant le Lot 1 ; chaque pays avant son ouverture. | § D21 |
| D22 | Facturation électronique selon le pays de la société | `expert-paiement-facturation` + expert-comptable — Ouverte (dépend de D25) Échéance : Lot 4. | § D22 |
| D23 | Structure des factures quand la commission est incluse dans le contrat : qui facture quoi à qui, mentions, taxes | `expert-paiement-facturation` + expert-comptable — Ouverte Échéance : Étude dès le Lot 1, tranchée avant le Lot 4. | § D23 |
| D24 | Créateurs particuliers : déclarations fiscales de la plateforme (DAC7, 1099…), part créateur facturée à un consommateur, risque de requalification | `expert-conformite-rgpd` + `expert-paiement-facturation` + expert-comptable — Ouverte Échéance : Lot 2. | § D24 |
| D25 | Pays d'établissement de la société. | Tranchée 2026-10-08 (fondateur) : société en Angleterre, CGU de droit anglais ; identité en marqueurs `[…]`. À instruire : D7, D9, D22, D23, représentant UE, data protection fee, solicitor. | § D25 |
| D26 | Pays ouverts aux contrats : première vague (1 à 3 pays recommandés) puis vagues suivantes | Fondateur + `expert-conformite-rgpd` + `expert-paiement-facturation` — Ouverte Échéance : Étude au Lot 2, tranchée avant le Lot 4. | § D26 |
| D27 | Devises : liste fermée liée aux pays ouverts, devise fixée par contrat, prise en charge des frais de conversion | `expert-paiement-facturation` + Fondateur — Ouverte Échéance : Avant le Lot 2. | § D27 |
| D28 | Librairie de traduction (français et anglais au lancement, formats de nombres et montants selon la langue) | Tranchée 2026-09-16 (`architecte`) : next-intl, messages JSON ICU, parité FR/EN vérifiée à la compilation. | § D28 |
| D29 | Durée de la fenêtre de non-contournement et régime de la clause (**rédaction asymétrique** : ferme côté annonceur B2B, loyauté et obligation de déclaration côté créateur particulier, où une clause pénale risque la nullité) | **Fondateur** + juriste, dossier par `expert-conformite-rgpd` — Ouverte Échéance : Avant le Lot 1 (CGU). | § D29 |
| D30 | Politique de signalement des coordonnées dans la messagerie (signaler / masquer / bloquer) et interdiction des pièces jointes | `product-owner` + `expert-ux` + Fondateur — Ouverte Échéance : Avant le Lot 4. | § D30 |
| D31 | *Sans objet.* La déclaration de la suite donnée par les utilisateurs est remplacée par la saisie de l'issue par le commercial (arbitrage A8) | — — **Close (2026-09-18)** | § D31 |
| D32 | Portée de la clause de non-contournement pendant le pilote | Tranchée 2026-09-18, A5 (fondateur) : clause posée dès les premières CGU, usage suspendu pendant le pilote (moratoire daté, révocable) ; rédaction à valider par un juriste. | § D32 |
| D33 | Périmètre de la synchronisation vers Apollo | `expert-conformite-rgpd` (**veto**) + Fondateur — **Ouverte.** Tous les inscrits (A7, 2026-09-18, contre la recommandation) ; tous les pays par défaut, exclusions par un admin (2026-10-19, contre le veto, opposable à `production`, D71) ; base légale `consentement_requis` ; juriste avant `production`. | § D33 |
| D34 | Libellé, niveaux et péremption du badge « Vérifié » (ne garantit ni l'authenticité des abonnés ni la performance) | `product-owner` + `expert-conformite-rgpd` — Ouverte ; hypothèse de `staging` validée 2026-11-01 (`08` RG10, péremptions en table) ; libellés relus par un juriste avant `production`. | § D34 |
| D35 | Plafonds et conditions de la saisie libre d'adresses pour les e-mails du backoffice ; définition d'« adresse professionnelle » ; rôle habilité | `expert-conformite-rgpd` (**veto**) + Fondateur — Ouverte Échéance : Lot 5. | § D35 |
| D36 | Langue du backoffice (français confirmé ou bilingue) | Fondateur — Ouverte Échéance : Lot 5. | § D36 |
| D37 | Méthode d'authentification | Tranchée 2026-09-18 (`architecte`) : membres = code à 6 chiffres par e-mail ; backoffice = mot de passe + TOTP. Caduque côté membres dès l'encaissement dans l'application (V2) : second facteur obligatoire. | § D37 |
| D38 | Masse critique de profils publiés avant d'ouvrir la recherche libre aux marques (une recherche vide est pire que pas de recherche) | Tranchée 2026-11-20 (fondateur, « oui aux 4 questions ») : ouverture globale ; seuils de départ 30 profils publiés et 5 par thématique principale, en table ; leur atteinte lève une alerte (AL65), jamais l'ouverture ; ouverture par un admin sous contrôle d'un pair ; interrupteur fermé d'ici là. Réalisée au L3G (`0331`, `0332`). | § D38 |
| D39 | SLA de la file de validation | Tranchée 2026-09-18 (fondateur) : 1 jour ouvré par demande de contact ou candidature, délai affiché aux deux parties, alerte puis escalade. | § D39 |
| D40 | Masquage symétrique des coordonnées côté marque | Tranchée 2026-09-18, précisée 2026-09-24 (fondateur) : masquage symétrique ; e-mail, téléphone, page de contact jamais montrés (D46) ; interlocuteur révélé à l'ouverture ; site web interne (D93). | § D40 |
| D41 | Un compte peut-il être à la fois annonceur et créateur ? | Tranchée 2026-09-18 (fondateur) : un rôle par compte au MVP ; le modèle prévoit dès le Lot 0 la liaison compte ↔ rôles. | § D41 |
| D42 | Renouvellement d'une collaboration entre deux parties déjà mises en relation sur une même campagne | Tranchée 2026-09-24 (fondateur) : uniquement par proposition INFLUXX, affaire précédente terminée, lien vers la mise en relation d'origine ; créance (D29) rattachée à la première révélation. « Terminée » : `product-owner` + `expert-database`. | § D42 |
| D43 | Chemin d'envoi du code de connexion (e-mail transactionnel critique, priorité P0) | Tranchée 2026-09-19 (`architecte`) : envoi synchrone par `apps/api`, une tentative, `200` uniforme ; `leads.transactional_sends` est un journal, jamais une file. Limite assumée : panne durable de Brevo = aucune connexion. | § D43 |
| D44 | Statut du code existant | Tranchée 2026-09-24 (fondateur) : tout le code sauf la landing est une maquette jetable, jamais reprise ; le produit réel repart du Lot 0. | § D44 |
| D45 | **Moment de la révélation d'identité** | Tranchée 2026-09-24 (fondateur) : double acceptation après validation du commercial ; identités révélées à la seconde acceptation ; sans réponse sous 7 jours, clôture, rien n'est révélé. | § D45 |
| D46 | Coordonnées de contact après l'ouverture (portée de D40) | Tranchée 2026-09-24 (fondateur) : l'identité, jamais les coordonnées ; e-mail, téléphone et page de contact jamais montrés aux membres (`12` RG29). | § D46 |
| D47 | Apartés privés commercial ↔ une seule partie dans une conversation | Tranchée 2026-09-24 (fondateur ; veto `expert-conformite-rgpd`) : apartés conservés, annoncés, confidentiels par défaut, lus par les agents participants (journalisés). Reste : clause des CGU validée par un juriste avant le Lot 1 ; avis `expert-cybersecurite`. | § D47 |
| D48 | Discours public pendant le MVP | Tranchée 2026-09-24 (fondateur) : landing réécrite pour le MVP courté ; pendant le pilote, aucun pourcentage ni net estimé : « commission INFLUXX incluse, précisée par votre commercial ». | § D48 |
| D49 | Dépassement du délai de la file de validation | Tranchée 2026-09-24 (fondateur) : l'entrée reste en file jusqu'à décision, marquée hors délai ; initiateur prévenu, administrateur alerté à J+1. | § D49 |
| D50 | Qui écrit sur une affaire | Tranchée 2026-09-24 (fondateur) : seuls le commercial responsable et l'administrateur écrivent ; un autre agent lit et demande la réattribution, journalisée. | § D50 |
| D51 | Qui retire un badge | Tranchée 2026-09-24 (fondateur) : un agent demande, un administrateur distinct approuve ; tant qu'une personne cumule les rôles, confirmation différée journalisée. Amendée par D84 : l'agent retire seul, avis d'un pair facultatif. | § D51 |
| D52 | Suivi de l'exécution après signature | Tranchée 2026-09-24 (fondateur) : suivi léger par le commercial (dates, lien de publication, validation par la marque) ; Lot 5. | § D52 |
| D53 | Affaires conclues hors plateforme, relations préexistantes et mesure de départ du pilote | Tranchée 2026-09-24 (fondateur) : mesure de départ avant le pilote, registre des relations préexistantes, clients du fondateur par invitation (D54) puis proposition INFLUXX. | § D53 |
| D54 | Invitation nominative par un commercial | Tranchée 2026-09-24 (fondateur) : lien d'invitation nominatif ; l'inscription reste faite par la personne ; le commercial devient son responsable, source « invitation » (D55). | § D54 |
| D55 | Source d'acquisition à l'inscription | Tranchée 2026-09-24 (fondateur) : UTM, site d'origine et code d'invitation, sans traceur entre visites, plus une question facultative. | § D55 |
| D56 | Protection de la démonstration | Tranchée 2026-09-24 (fondateur) : maquette seulement sur URL protégée par mot de passe, non indexée, jamais sur le domaine de production. | § D56 |
| D57 | Politique de sauvegarde du produit réel | Tranchée 2026-09-24 (fondateur) : perte maximale de quelques minutes (restauration à un instant donné) dès la production, test de restauration régulier. | § D57 |
| D58 | Vue mobile du backoffice | Tranchée 2026-09-24 (fondateur) : vue limitée à deux gestes (répondre dans une conversation de l'agent ; prendre en charge, valider ou refuser une entrée de file). Conditions de session avant le Lot 4. | § D58 |
| D59 | Direction visuelle de la landing | Tranchée 2026-09-24 (fondateur) : carte métallisée conservée, un seul effet spectaculaire par écran visible ; revue `expert-ux` avant le Lot 1. | § D59 |
| D60 | Surveillance de production : journaux, erreurs, lenteurs et pics d'appels | Tranchée 2026-09-24 (fondateur) : surveillance entièrement interne, aucun outil externe (`pino`, schéma `ops`, sonde interne), sans enregistrement de session ; risque accepté : panne complète de Railway non signalée. Ouverts : alertes nuit et week-end, Railway Pro, rodage. | § D60 |
| D61 | Métriques prioritaires des créateurs | Tranchée 2026-09-25 (fondateur) : par réseau, abonnés, publications sur 30 j, commentaires moyens sur 12 publications, constatés par l'agent ; 2026-11-01 : seuls les abonnés du compte principal obligatoires (Q15 à Q18). Ouvert : `10` Q13. | § D61 |
| D63 | **Consentement à l'enregistrement dans Brevo et Apollo obligatoire à l'inscription** | Tranchée 2026-09-25 (fondateur, contre la recommandation ; veto `expert-conformite-rgpd`) : sans consentement, aucun compte (abroge `05` RG30). Risque non levé : consentement non « libre » (RGPD art. 7 §4). Juriste obligatoire avant le Lot 1. | § D63 |
| D62 | Clés Brevo et Apollo sur le poste de développement | Tranchée 2026-09-25 (fondateur), amendée par D70 : le fichier local porte les valeurs de `staging` ; conditions de comptes de test limitées à la pile locale et à la CI. | § D62 |
| D64 | Socle technique du jalon J1 : exécution de `apps/api`, dépendances, passe-plat | Tranchée 2026-09-25 (`architecte`) : `apps/api` sans build (Node ≥ 24.12), versions exactes, un secret interne par front, à soumettre à `expert-cybersecurite` en fin de J2. | § D64 |
| D65 | Connexion OAuth YouTube et trajectoire de remplacement des challenges de bio | Tranchée 2026-09-30 (fondateur) : OAuth YouTube en fin de MVP ; autres réseaux : challenge de bio, remplacé progressivement par OAuth. | § D65 |
| D66 | Reprise du parcours d'inscription après rechargement ou changement de langue | Tranchée 2026-10-08 (`architecte`) : aucun stockage nouveau ; rechargement par `GET /v1/auth/journey` (jetons signés), changement de langue par variable de module en mémoire. | § D66 |
| D67 | Une configuration de synchronisation manquante est un incident, jamais un cas normal | Tranchée 2026-10-17 (`architecte`) : échec incident, alerté, rejouable, remis en file après correction ; refus de démarrage du worker en production pour les réglages indispensables ; identifiant Brevo jamais remis à `NULL` (`05` RG160 à RG164). | § D67 |
| D68 | Identifiants Brevo (listes) fournis par variables d'environnement du worker | Tranchée 2026-10-17 (fondateur), amendée par D69 : les deux `BREVO_LIST_ID_*` alimentent la base au démarrage du worker ; plus aucun identifiant de modèle. | § D68 |
| D69 | Tous les e-mails de la file sont rédigés par INFLUXX, Brevo n'assure que le transport | Tranchée 2026-10-18 (fondateur) : bienvenue et avis de changement d'adresse rédigés par le worker, sans lien ; `BREVO_TEMPLATE_ID_*` refusées ; amende D68. Textes à relire par le fondateur avant la production (D48). | § D69 |
| D70 | `staging` se comporte exactement comme la production, et les agents IA l'exploitent seuls | Tranchée 2026-10-18 (fondateur, contre `03` §6.8), close 2026-10-19 : `staging` iso-production (liste fermée de différences) ; `.env.local` = `staging` seulement ; production sur confirmation, lecture comprise. Risques et dérogations : détail. | § D70 |
| D71 | Revues sécurité et RGPD bloquantes sur la seule branche `production` | Tranchée 2026-10-18 (fondateur), amendée 2026-11-25 : vetos et I-4 bloquants sur `production` seule ; version figée sur `main` par tag SemVer `vX.Y.Z`, promue par PR `release/vX.Y.Z → production` (`--no-ff`). | § D71 |
| D72 | Suppression de compte demandée par le membre, sans approbation d'un `admin` | Tranchée 2026-10-27 (fondateur) : double validation du membre, puis `identity.submit_member_erasure()` ; export et effacement reçu autrement restent approuvés. Revue RGPD au Lot 6 (veto sur `production`). Points DZ : notes. | § D72 |
| D73 | Charte « KEO Emerald » pour les espaces membres marque et créateur et pour le backoffice | Tranchée 2026-10-28 (fondateur ; F1 à F7 le 2026-10-29) : vert `#1dd68a`, fond `#0a0b0a`, navigation en colonne à gauche ; amende D6 ; vitrine inchangée (D6, D59). | § D73 |
| D74 | Sous-navigation dans la colonne : sous-menu des pages d'une rubrique, page-menu sur téléphone et tablette | Tranchée 2026-10-29 (fondateur) : amende D73 ; sous-menu dans l'entrée active, page-menu sous 1 024 px, onglets de rubrique en sous-pages. Ouverts : SN-O1 (Lot 4), SN-O2 (Lot 5). Amendée par D97 (troisième niveau : étapes du profil). | § D74 |
| D75 | Réalignement des espaces connectés sur la référence KEO Emerald | Tranchée 2026-10-30 (fondateur) : amende D73 (F6). RK-16 reporté au Lot 5 ; RK-B : fond rouge sombre du badge d'erreur (`#2e1213`, à confirmer par `expert-ux`). | § D75 |
| D76 | Cadence de validation et CI parallèle | Tranchée 2026-10-30 (fondateur) : avant commit `pnpm check:fast` + tests du domaine touché, suite complète en fin de jalon ; push par lot ; CI complète sur `main`. Amende `CLAUDE.md` §7. | § D76 |
| D77 | Chaîne automatisée lot → jalons → commits | Tranchée 2026-10-31 (fondateur) : `/lot-decoupe`, `/jalon-prepare`, `/jalon-commit`, `/jalon-run`, un sous-agent neuf par ligne ; arrêts obligatoires (validation, correctif demandé, `ETAT: arret`, CI rouge, recette, règle 4). Amendée 2026-11-13 : fiche de 10 Ko + annexe, notes de 160 car., revues de 10 Ko. | § D77 |
| D78 | Montants au pilote (`07` Q1) | Fondateur, 2026-11-01, étendue au Lot 3 le 2026-11-13 : aucun tarif ni montant côté créateur ; budget en tranche, vu du seul commercial. Alignement des specs fait le 2026-11-13. | § D78 |
| D79 | Arbitrages d'ouverture du Lot 2 (`03`, `06`, `07`, `08`) | Tranchée 2026-11-01 (fondateur) : « identité masquée », pièces 45 j, ville jamais révélée, pas de date de naissance, visages admis, « Compte vérifié » requis, 3 visuels minimum, tranches et paramètres de départ, registres tous pays. Revue RGPD au Lot 6. | § D79 |
| D80 | Stockage et chaîne d'images du Lot 2 (logo de marque) | Tranchée 2026-11-01 (`architecte`, à relire par le fondateur) : passe-plat 2 Mio, `sharp` ré-encode en WebP sans métadonnée, compartiment privé `brand-logo`, lecture JSON par `apps/api`, aucune URL signée, purge horaire. Pièces et portfolio : D82. Amendée par D90 (R2). | § D80 |
| D81 | Patron des files de validation du backoffice (file 1, L2C) | Tranchée 2026-11-03 (`architecte`, rôle à signer par `expert-cybersecurite`) : une entrée par objet examiné (verrou, échéances figées, décision), jeton = empreinte du contenu, codes `queue.*` communs, `influx_moderation_definer`. Repris par L2G. | § D81 |
| D82 | Pièces de vérification et portfolio (D80, L2E) | Tranchée 2026-11-07 (`architecte`, à relire par le fondateur) : passe-plat 8 Mio sur la seule route de dépôt, WebP qualité 90 sans métadonnée, compartiment privé `verification-evidence`, lecture JSON journalisée, aucune URL signée ; portfolio lu par l'annonceur au Lot 3. Amendée par D90 (R2). | § D82 |
| D83 | Validation d'un membre déjà connu à l'initiative d'un agent (« Compte vérifié », « Marque vérifiée ») | Tranchée 2026-11-08 (fondateur) : A + A-bis ; l'agent ouvre et constate, libellés inchangés ; marque prouvée par l'adresse de connexion sur son domaine ; « Audience vérifiée » sur pièce seulement. Réalisée au L2F ; amende `06` RG51. | § D83 |
| D84 | Double validation dans les cas d'usage métier | Tranchée 2026-11-16 (fondateur) : jamais obligatoire ; second avis facultatif, non bloquant ; administration et sécurité gardent le contrôle d'un pair (`0130`). Amende RG85, CA56, CA57, D51. | § D84 |
| D85 | Portes SQL à verrou consultatif par compte (L3FT-1, L3FS-1 à 3) | Tranchée 2026-11-20 (`architecte`, sur délégation du fondateur) : `lock_timeout` court, 55P03 → 429 `rate_limited` ; moteur hors verrou, recompte sous verrou ; débit par adresse sur toute écriture membre. | § D85 |
| D86 | Brouillon de campagne avant la publication du profil de marque | Tranchée 2026-11-22 (fondateur, audit UX U59) : une marque crée et complète un brouillon dès l'inscription ; la soumission reste refusée tant que le profil n'est pas publié (CA2 inchangé). Ajoute CA2-bis à `09`. Réalisée par RUG (D98). | § D86 |
| D87 | Lot 3bis, refonte UX/UI (code RU), avant le Lot 4 | Tranchée 2026-11-25 (fondateur), non réalisée : lot, lectures d'API additives, écarts accordés aux maquettes ; 18 décisions ouvertes, aucun code sans accord distinct. | § D87 |
| D88 | Lot 3bis, jalon RUA : décisions de charte et d'architecture du socle (RU-01 à RU-20) | Tranchée 2026-11-25 (fondateur F0 « oui partout » ; `expert-ux`, `architecte`), non réalisée : tokens, effets sur photo, paliers de titres, seuils, composants à deux implantations, petite fenêtre du backoffice. RU-02 : part du fondateur tranchée, juriste (D34) à venir. RU-27 (états non dessinés) tranchée par F1 : huit familles acceptées. | § D88 |
| D89 | Lot 3bis, jalon RUB : composants membres et coquille | Tranchée 2026-11-25 (fondateur F0 ; `architecte`, `expert-ux`), réalisée 2026-11-28 : effets sur les écrans actuels, gardes, AP1, AP2, coquille ; en-tête 360 px et F1, 2026-11-27 ; budget e2e de RUB 46,5 s (fix-10b, 2026-11-28). RU-02 : juriste (D34). | § D89 |
| D90 | Lot 3ter : migration images vers Cloudflare R2 | Tranchée 2026-11-26 (fondateur F0, `architecte`) : R2A–R2C (`23`), SigV4 natif, `s3-double`, `R2_*` (D70), `eu` en prod, sans réplication, `AbortIncompleteMultipartUpload` 1 j ; amende D80, D82. | § D90 |
| D91 | Lot 3bis, jalon RUC : composants, coquille et cadres du backoffice | Tranchée 2026-11-28 (fondateur F0 ; `architecte`, `expert-ux`), réalisée 2026-11-30 : retards en rouge, chevron au repos, effets en liste fermée ; budget e2e dépassé, accordé par le fondateur. | § D91 |
| D92 | Défilement du backoffice dès 1 024 px (RUC-A2, U-J1, U-J2) | Tranchée 2026-11-29 (`architecte` ; fondateur pour E-a, E-b), réalisée 2026-11-29 (`fix-1`) : la zone de travail défile sous la bande, pas la fenêtre ; colonne C59 collante et bornée par jetons dérivés, sans JavaScript. | § D92 |
| D93 | Lot 3bis, jalon RUD : lectures d'API additives (RU-21 B) | Tranchée 2026-11-30 (fondateur F0 ; `architecte`, `expert-cybersecurite`, `expert-matching`), réalisée 2026-12-02 (clôture de RUD) : sélection jointe codée (RU-22) ; désactivation au Lot 5, avis RGPD avant production. | § D93 |
| D94 | Lot 3bis, jalon RUE : entrée, accueils, compte | Tranchée 2026-12-02 (fondateur F0 ; quatre arbitres, aucun veto) : accueils au statut servi, aucun délai chiffré, 26 clés gelées, aucun token neuf. | § D94 |
| D95 | Lot 3bis, jalon RUI : vérifications, page de marque | Tranchée 2026-12-04 (fondateur F0 ; quatre arbitres, aucun veto) : demande au geste, badges datés, 67 clés gelées, nom de fichier jamais lu, aucune route ni champ. | § D95 |
| D96 | Lot 3bis, jalon RUF : profils en assistants | Tranchée 2026-12-05 (fondateur F0 ; quatre arbitres, aucun veto) : `?step=`, envoi en fin d'assistant, sans jauge, 16 clés gelées, aucune route ni champ. Précisée par D100 (réseaux en pages). | § D96 |
| D97 | Lot 3bis, extension RUF-X : profil en trois moments, étapes en troisième niveau de la colonne | Tranchée 2026-12-06 (fondateur, « oui aux trois », maquette `profil-definitif.html`, variante A) : assistant, aperçu = « Mon profil », modification d'une étape ; étapes sous « Mon profil » aux moments 1 et 3 seulement ; E03.6 et E03.7 remplacées par l'aperçu ; segments C41 masqués dès 1 024 px ; titre constant ; C44 une ligne ouverte, icônes et statuts ; aperçu de marque après RUF ; aucune lecture serveur nouvelle. Amende D74 (SN-B), D96. Source des icônes soldée (`architecte`, 2026-12-06, glyphes CC0 recopiés, aucune dépendance). Ouvert : deux textes au juriste (D34). Amendée par D100 (C44, une ligne ouverte). | § D97 |
| D98 | Lot 3bis, jalon RUG : campagnes, assistant, liste, fiches, fil | Tranchée 2026-12-07 (fondateur F0 ; quatre arbitres, aucun veto) : colonne à trois niveaux sous « Campagnes », envoi sur « Vérifier » seul, explication D86 au profil non publié, carte RG15 amendée (badge daté, nature et « à négocier »), fiche close : réponse unique, 8 clés gelées, aucune route ni champ. Réalise D86. Amende D97 (troisième niveau étendu), D96. | § D98 |
| D99 | Lot 3bis, jalon RUG : retours de la recette F1 (retrait, photos de campagne) | Tranchée 2026-12-08 (fondateur F1) : suppression = retrait journalisé (brouillon, refusée, soumise jamais publiée ; hors des six états, auteur et date, hors de toute lecture membre et agent, gardée au registre et à l'export) ; photos de campagne jusqu'à 3, facultatives, compartiment `portfolio` réutilisé, contrôle des visuels et examen en file 7. Amende D98 ; lève les invariants 2 et 5 de RUG pour fix-5 à fix-12. | § D99 |
| D100 | Lot 3bis, jalon RUR : étape 3 du profil créateur, réseaux en liste et une page par réseau | Tranchée 2026-12-10 (fondateur, « suis tes recommandations », puis « je valide les quatre recommandations », puis « je voudrais ajouter cette fonctionnalité au jalon ruh ») : liste sans accordéon (icône, nom, pseudo, état, deux vérifications datées gardées, étoile active sur la liste seule) ; page `?step=3&network=<code>` aux mêmes champs, titre « {réseau} · {pseudo} », mention « Compte principal » en lecture, lien de retour, pied de l'assistant inchangé ; aucun quatrième niveau de colonne ; enregistrement D96 inchangé ; ajout → page du réseau ; manques de l'étape 3 → page du compte principal, champ ciblé ; aucune route, champ, migration ni token. Amende C44 (une ligne ouverte, D97 (6)) ; précise D96, D97. RUR intégré au jalon RUH, ligne RUH-11b avant RUH-12 (Q1 révisée) ; code et captures de la demande groupée sur la page du réseau. Ouvert : H1 à H5 (`architecte`, `expert-ux`). RUH prend D101. | § D100 |
| D101 | Lot 3bis, jalon RUH : recherche, profil anonyme, sélections, aperçu, demande groupée | Tranchée 2026-12-10 (fondateur F0 « oui à tout » ; cinq arbitres, aucun veto) : carte résumée, 3 visuels, aperçu inerte, envoi groupé en un clic (RG12 au dépôt, RG16 à l'issue), réseaux en pages (D100). | § D101 |

> **Points ouverts de D72 (fiche de la zone de danger, close le 2026-10-28).** Défaut appliqué
> entre parenthèses. **DZ-1** délai de grâce avant exécution (aucun ; fondateur après avis
> `expert-cybersecurite` : une boîte e-mail compromise suffit à supprimer un compte, `03` S-2) ·
> **DZ-2** suppression pendant une affaire ou une mise en relation ouverte (non bloquante, données
> pseudonymisées, commission traçable, commercial alerté ; fondateur + `expert-paiement-facturation`
> avant le Lot 4) · **DZ-4** valeurs hex du rouge « danger » (calées sur Railway, AA ; fondateur) ·
> **DZ-5** entrée « Zone de danger » dans la navigation du compte (non, section de « Mes données » ;
> fondateur, avis `expert-ux`) · **DZ-6** aligner succès, alerte et information sur le rouge opaque
> (non ; `expert-ux` puis fondateur) · **DZ-7** D72 lève la séparation de rôles de `15` RG76 et modifie
> EC-14 (appliqué sur `main`/`staging` ; `expert-conformite-rgpd` au Lot 6, veto possible sur
> `production`). DZ-3 (e-mail de confirmation) et DZ-8 (Apollo sans suppression de contact : suppression
> manuelle, `erasure_not_propagated` demeure, à revérifier si Apollo publie un point de suppression) sont tranchées.

> **Questions ouvertes des spécifications.** En plus des décisions ci-dessus, les documents `04` à
> `16` portent **environ 156 questions ouvertes** (tableaux « Questions ouvertes » de chaque
> document), et `17` / `17b` leurs propres points à valider. Elles ne sont pas recopiées ici pour
> éviter deux sources de vérité ; leur décompte par document et les plus urgentes sont dans
> `docs/mvp/archives/19-revue-de-coherence-2026-09-24.md`.

> **Décisions reportées en V2 par l'arbitrage A1 (2026-09-18).** Le contrat, la signature,
> l'encaissement, le reversement et la facturation sortent du MVP : le contrat est envoyé et signé
> hors plateforme par le commercial et le paiement se fait à la confiance (§3, régime transitoire).
> Sont donc **reportées après le MVP** : **D7** (fiscalité de la commission), **D9** (prestataire de
> paiement), **D10** (signature électronique), **D19** (arrondi), **D20** (annulation et litige),
> **D22** (facturation électronique), **D23** (structure des factures), **D26** (pays ouverts aux
> contrats) et **D27** (devises).
> **Deux réserves importantes.** **D25** (pays de la société) reste la décision la plus urgente du
> projet : sans société, pas de mentions légales ni de CGU, donc pas de mise en ligne du Lot 1 vers
> la semaine 5. Et **D7 / D23 se réactivent plus tôt que prévu** : si le commercial encaisse une
> commission dès le pilote, la question fiscale se pose au premier euro, pas en V2.
>
> **Deux préconditions ajoutées le 2026-09-19 (`docs/mvp/14-pipeline-commercial.md`).**
> **(1) Aucun encaissement de commission avant que D25 soit tranchée et la société créée :** sans
> société, compte professionnel et numéro de TVA, aucune facture valide n'est émissible ; encaisser
> au nom d'une personne physique crée un revenu à déclarer et un risque de requalification. Le
> pipeline peut enregistrer des encaissements dès le Lot 5, mais **le pilote ne doit pas en produire
> tant que la société n'existe pas** (arbitre : fondateur, expert-comptable, avocat fiscaliste).
> **(2) D20 (sort de chaque part en cas d'annulation, de litige ou de non-livraison) ne peut pas
> attendre la V2 :** le premier litige surviendra pendant le pilote. À instruire après les dix
> premières affaires signées, avant si un litige apparaît.

**Autres arbitrages du fondateur (2026-09-16)** : répartition de la commission 20 % / 15 % incluse
dans le contrat (§3) ; portée internationale, inscriptions partout et contrats par pays ouverts,
français et anglais au lancement (§2) ; pas de remise de lancement générale ; au moins une personne
à plein temps sur le backoffice ; ~~envoi des campagnes Brevo depuis le backoffice juste après le
MVP~~ — **abrogé le 2026-09-18 (arbitrage A4) : l'envoi des e-mails Brevo depuis le backoffice entre
dans le MVP, au Lot 5**, avec trois sources de destinataires encadrées (contacts de la plateforme,
segments Brevo, saisie libre plafonnée). Voir `docs/mvp/00-cadrage-mvp-v2.md`.

---

