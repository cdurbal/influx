# Jalon L4I — Une image se joint depuis la saisie, contrôlée avant transmission dans le commun
> Source : `jalons/lot4-plan.md@L4I` · 2026-12-28 · Statut : à valider · Annexe : `l4i/annexe.md`

## Objectif et périmètre
Une partie ou un agent joint une image (PNG, JPEG, WebP) depuis la zone de saisie, sous un libellé de liste fermée
(`12` RG65 à RG78, D112, `17` §4.8). Dans le fil commun, le document d'une partie n'atteint l'autre qu'après le
contrôle d'un agent (file 11 `documents`, `15:324`, SLA 1 jour ouvré) ; en aparté et pour un agent, il est disponible
aussitôt. La mise à disposition écrit `document.available` (commun) ou `document.shared` (aparté), qui comptent comme
un message du déposant. Octets relayés par `apps/api` (D90), ré-encodés sans métadonnée (E1-5, E1-6), jamais d'URL
signée. **P11** (antivirus, 10 Mo contre 8 Mio, `12` Q5, `03` E1-11) est tranché par la ligne A avant tout code.
**Inchangé :** messages, plafonds et portes de 0433 et 0436 hors ajout ; journal de lecture de L4G (étendu aux seuls
documents) ; détection de L4H (ne lit pas les images, RG76) ; échange direct, récapitulatif, alerte (L4J) ; portfolio,
pièces de vérification, photos de campagne (RG78) ; aucun montant ni taux (D48, D78) ; mode sombre seul (D112 (4)).

## Invariants
1. Dans le fil commun, tant que `available_at` est nul, l'autre partie ne voit rien : ni ligne, ni compteur, ni ordre,
   ni activité, ni non-lu, ni notification ; charge utile brute identique à celle d'un fil sans dépôt (RG72, CA37).
2. Un document d'aparté n'est jamais lisible par l'autre partie et n'entre dans aucune file (RG71, TB2, RG118).
3. Le nom de fichier d'origine n'atteint aucun membre, déposant compris : aucun `GRANT`, aucune réponse, aucun
   e-mail, aucun journal pino ; la clé d'objet est calculée par le serveur, sans lui (RG69, CA38, TB7, T9.9, D46).
4. Types fermés (PNG, JPEG, WebP, sniffés sur les octets), PDF et tout autre type refusés avec un message nommant la
   contrainte ; taille et quotas tranchés par A, tenus côté serveur (RG68, CA36, T9.4, T9.8).
5. Image ré-encodée, métadonnées absentes, prouvé sur les octets (T9.5) ; servie en `nosniff`, jamais exécutée.
6. Dix documents au plus par déposant et par conversation, tous canaux confondus, tenus en base ; l'autre partie
   dépose encore (RG68, TB3, CA84).
7. Libellés : liste fermée sans contrat, devis ni facture ; commentaire obligatoire sur `autre` (RG69, RG70, CA41).
8. Contrôle une fois, par un agent, motif typé au refus ; le refus n'écrit aucun message et n'informe que le
   déposant ; deux agents, un seul l'emporte (RG73, CA39, `12` cas limite 4).
9. Dépôt, contrôle, mise à disposition et chaque téléchargement sont journalisés avec auteur et date (RG75) ; un agent
   non participant lit un document comme un message, avec motif et canal (C(24), C(51)).
10. Aucune URL signée ni publique, aucun hôte, clé, en-tête R2/S3 dans une réponse ou un journal (D90, T9.2, T9.7).
11. Un document contrôlé après la clôture du fil est mis à disposition sans rouvrir le fil (`12` cas limites).
12. Écritures neuves par portes `SECURITY DEFINER`, `search_path` vide ; front par l'API seule ; tokens KEO, WCAG AA,
    libellés FR/EN externalisés ; aucun e-mail ni téléphone d'une partie affiché (D46).

## Lectures
- Tous : `12:528-604` (§F), `04:3910-4040`, `04:4545-4593`, `03:706-710` (C(51)).
- A : en plus `03:1823-1833` (E1), `18:645-668` (T9), `04:4612-4627`, `15:324`, `12:779-815`, `12@RG74`, D90, D112+,
  D132 ; code `platform/storage.ts:30-75`, `platform/images.ts:40-280`, 0242 (compartiment, clé), 0405:120-160,
  0440:80-95, `profiles/creator/routes.ts:425-473`.
- 01, 02 : `l4i/modele.md` et les migrations citées. 03, 04 : `platform/storage.ts`, `platform/images.ts`,
  `conversations/member-routes.ts`, `backoffice/reports-queue-routes.ts`.
- 05, 06 : `17:1329-1357`, `17b:587-640`, `17b:1115-1125`, composants `conversations/` de `apps/web`,
  `AgentThread*` et `Reports*` de `apps/backoffice`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `feat(db): message documents, deposited by channel and read by their members` | Tables, libellés, plafond, politiques, portes de dépôt et de lecture membre ; TB1 à TB3, TB7 ; I-4. |
| 02 | `feat(db): documents reviewed by an agent, the documents queue and logged downloads` | Contrôle typé, mise à disposition, file 11, alerte de délai, lecture d'agent motivée, téléchargements ; I-4. |
| 03 | `feat(api): a member attaches an image and downloads the documents of its channels` | Relais d'octets, ré-encodage, quotas, liste et téléchargement membre ; T9 étendu aux documents. |
| 04 | `feat(api): agents deposit and review documents, and the documents queue` | Routes agent : dépôt, contrôle depuis le fil, file 11, téléchargement journalisé. |
| 05 | `feat(web): attach an image from the composer and its card in the thread` | Menu, libellé, progression chiffrée, carte et ses états, liste du panneau, image en grand. |
| 06 | `feat(backoffice): the document card in the thread and the documents queue` | Carte « À contrôler » (Transmettre, Refuser), file 11 au gabarit de `17b` §2. |
| 07 | `test(e2e): an image held for review, then delivered` | L4I-E1 : dépôt commun invisible, transmis, reçu ; aparté lu aussitôt ; budget mesuré. |
