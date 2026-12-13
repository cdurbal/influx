# RUH, recette du fondateur n° 1 : aperçu du profil créateur (2026-12-11)

Statut : **à traiter après la ligne 12** (ordre du fondateur). Une ligne `fix` sera ajoutée à `run.md` après 12 et avant U.

## Ordre général du fondateur

> Trop de différences avec les maquettes. **La maquette est la vérité**, même si cela contredit des règles déjà établies. Coller au maximum à `docs/audit-ux-ui/prototypes/proto-apercu.html`. En cas de doute, **demander au fondateur**. Rester concis : il y a trop de texte.

Cet ordre prime sur les écarts décidés plus tôt dans le jalon (M, 09, 09b : badge « Profil vérifié » en plus, date dans le badge, libellés longs). Toute règle ou clé gelée qui s'y oppose est levée par cet ordre ; l'agent le consigne dans le commit et dans `21` §8 si un texte réglementaire change (D34, RG13 restent des portes de `production`).

## Règles de texte (fondateur, 2026-12-11)

- **Aucun texte entre parenthèses** à l'écran : le détail passe en infobulle.
- **Aucun badge de plus de 2 mots.** Un badge à texte long est interdit ; le complément (date, constat) va en infobulle.

## Constats

1. **Première section (réseau principal).** L'écran dit « Compte vérifié — YouTube, le 10 décembre 2026 / INFLUXX a constaté que ce compte appartient au créateur inscrit. » La maquette dit **« Audience vérifiée Instagram »**. Rester sur le modèle de la maquette. Si du détail est utile : une **infobulle** (date, constat), pas du texte en ligne.
2. **Tranches de taille (précisé par le fondateur, 2026-12-11).** « Méga (1 million et plus) » devient **« 1M+ »** : « 1M+ » n'est qu'**un exemple** pour les très grosses audiences ; **les autres tranches restent** (ex. « 10–50 k »). L'idée du « + » vaut pour les audiences énormes ; **le seuil reste à déterminer** (question à poser au fondateur avec la liste des tranches servies). **Le texte entre parenthèses est interdit** : le détail va en infobulle. Pas de « · Micro » accolé à la tranche.
3. **Icône utilisateur à deux lettres (pastille).** Le style de la maquette n'est pas respecté, et le texte à gauche n'est pas identique : il manque **« Profil 93JMS4 »** (le nom de l'alias en toutes lettres, à côté de la pastille). Recopier la maquette.
4. **Section suivante.** Les icônes ne sont pas celles de la maquette et **l'ordre est différent**. Pour la thématique principale, **adapter l'icône à la thématique** : auto-moto = voiture, cuisine = couteau et fourchette, etc. (une icône par thématique de la liste fermée).
5. **Section réseaux.** Même consigne : la maquette est la vérité, la recopier. Reprendre les **badges de la maquette** : « Compte vérifié », « Audience vérifiée ». **Ne pas ajouter la date** dans le badge (trop long) ; la date va en **infobulle** si nécessaire. **Ajouter les logos** des réseaux sociaux absents de la maquette.

## Pour l'agent de la ligne `fix`

- Lire la maquette en premier, puis comparer écran par écran (E15.1 dans C66, E02b côté marque pour le corps partagé `ProfileBody`).
- Les infobulles doivent être accessibles au clavier et au toucher (WCAG AA) ; aucun contenu essentiel uniquement en survol.
- Les écarts que la maquette ne tranche pas : **poser la question au fondateur**, ne pas choisir.
- Le corps est partagé avec la marque (E02b) : vérifier ce que le changement fait côté marque, et que l'anonymat reste intact (S2 : mois d'ancienneté uniquement à la tête, pastille `aria-hidden` sans `title`).
- Retirer ou remplacer les assertions de tests qui figent les textes contredits, et le dire dans le commit.
