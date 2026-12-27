# L4H-F — décisions du fondateur

Question de la ligne A (`modele.md` §9), mot pour mot. Aucune ligne de L4H n'attend la réponse : la ligne 04 code la
variable sans valeur, et sa pose sur `staging` reste un reliquat du fondateur (annexe, Écarts).

## Q1. Destinataire de l'e-mail de tête (I-3)

« Q1. À quelle adresse, hors du domaine INFLUXX et hors de portée des administrateurs, l'e-mail nocturne de la tête du
registre d'audit (I-3) doit-il partir ? »

- **Options.** (a) Une boîte personnelle du fondateur, hors du domaine INFLUXX. (b) Une boîte dédiée chez un fournisseur
  tiers, que le fondateur est seul à détenir. (c) Un tiers de confiance (expert-comptable, commissaire de justice),
  avec une copie au fondateur.
- **Recommandation.** (b). L'empreinte n'est opposable que si aucun administrateur ne peut réécrire ni effacer les
  e-mails reçus. Une boîte dédiée garde cette trace hors de la messagerie courante, et (c) reste possible en copie plus
  tard.
- **Effet.** Aucun sur les lignes 01 à 11. La valeur va dans `AUDIT_HEAD_RECIPIENTS`, une variable du worker seul,
  posée sur `staging` puis sur `production` par le fondateur. Tant qu'elle manque, la vérification nocturne tourne et
  ouvre AL36 en cas de rupture. La publication, elle, n'est pas réclamée et le signale par un code pino fermé.

Réponse du fondateur (2026-12-27) : approuvé tel que proposé, soit l'option (b), boîte dédiée chez un fournisseur tiers détenue par le fondateur seul. L'adresse reste à poser par lui dans `AUDIT_HEAD_RECIPIENTS`.
