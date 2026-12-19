# Registre append-only et pipeline commercial

> Extrait de la skill `intermediation-tracking`, lu à la demande.

## Étape 5 — Le registre append-only chaîné

Chaque événement d'une `introduction` est écrit dans un registre qu'on ne peut ni modifier ni
supprimer : création, prise en charge, attribution, refus motivé, acceptation de chaque partie,
révélation d'identité, entrée d'un agent dans la conversation, **lecture d'une conversation par un
agent non participant** (A10), changement d'état de l'affaire, détection de coordonnées.

### Comment on garantit techniquement qu'il n'est pas réécrit

1. **Droits retirés en base** : `REVOKE UPDATE, DELETE` sur la table pour tous les rôles
   applicatifs, y compris le rôle de service. Seul l'`INSERT` est accordé.
2. **Trigger `BEFORE UPDATE OR DELETE`** qui lève une exception. Ceinture et bretelles : le `REVOKE`
   protège du code, le trigger protège d'une future migration distraite qui redonnerait un `GRANT`.
3. **Chaînage par hachage** : chaque ligne porte l'empreinte de son contenu canonique
   (`payload_hash`) et l'empreinte de la ligne précédente (`prev_hash`), plus une **séquence
   monotone**. Modifier ou retirer une ligne casse toutes les suivantes.
4. **Vérification périodique** de la chaîne (tâche nocturne), avec alerte immédiate en cas de
   rupture ou de trou de séquence. Une chaîne qu'on ne vérifie jamais n'est pas une chaîne.
5. **Aucune purge** : le registre survit à la suppression d'un compte (conservation probatoire, à
   inscrire dans la politique de confidentialité **dès le Lot 1** — c'est une obligation
   d'information, pas un détail).

### L'honnêteté nécessaire

> **C'est une preuve auto-produite.** Elle est produite par INFLUXX, hébergée par INFLUXX, et INFLUXX
> est la partie intéressée. Sa force ne vient pas de son autorité : elle vient de sa **cohérence**
> avec des éléments détenus par des tiers — l'e-mail reçu par les deux parties et ses en-têtes, les
> journaux du prestataire d'envoi, les traces de connexion. Un registre cohérent avec cinq e-mails
> tiers est convaincant ; le même registre seul ne l'est pas.

Conséquences pratiques :

- **Ne jamais écrire « horodatage certifié », « valeur probante » ou « preuve légale »** dans
  l'interface, les CGU ou un e-mail. C'est faux en l'état et ça se retournerait contre nous.
- Les termes justes : « journal d'activité », « historique de la mise en relation »,
  « confirmation envoyée le … ».
- L'**ancrage ou l'horodatage qualifié par un tiers** est une option V2, à ouvrir si un contentieux
  réel le justifie. Pas au MVP : coût et complexité sans rapport avec le risque actuel.

---

## Étape 6 — Le pipeline commercial

Le contrat et le paiement sont hors application. Le pipeline est donc **la seule chose qui dise à
INFLUXX combien il gagne, sur quoi et avec qui**. C'est le remplaçant de M7 : au lieu de demander aux
utilisateurs de déclarer la suite donnée, **le commercial saisit lui-même l'issue** — c'est son
métier, c'est son intéressement, et c'est une donnée bien plus fiable obtenue sans friction.

### États de l'affaire

```
  open ──► negotiating ──► contract_sent ──► signed ──► commission_invoiced ──► commission_received
    │           │                │             │                │
    └───────────┴────────────────┴─────────────┴────────────────┴──►  lost (motif typé)
                │                │             │
                └────────────────┴─────────────┴──────────────────►  stalled  ·  disputed
```

| État | Ce qu'il signifie | Ce qui devient obligatoire |
|---|---|---|
| `open` | Conversation ouverte, rien de convenu | — |
| `negotiating` | Un montant est discuté | Montant négocié + devise |
| `contract_sent` | Contrat envoyé hors plateforme | Date d'envoi + **mode d'envoi** (e-mail, DocuSign, main propre) |
| `signed` | Contrat signé entre les parties | Date de signature, montant, **commission convenue** |
| `commission_invoiced` | INFLUXX a facturé sa commission | Date + référence de facture externe |
| `commission_received` | Commission encaissée, totalement ou partiellement | Montant encaissé + date |
| `lost` | L'affaire ne se fera pas | **Motif typé** |
| `stalled` | Sans nouvelle depuis 14 jours | Alerte, pas un état subi |
| `disputed` | Litige entre les parties, ou sur la commission | Commentaire interne obligatoire |

Une affaire est **toujours rattachée à une `introduction`**. Pas de `deal` orphelin : une affaire
sans mise en relation, c'est une affaire qu'INFLUXX n'a pas produite.

### Champs saisis par le commercial

| Champ | Type | Contrôle serveur |
|---|---|---|
| `negotiated_amount` | Entier en plus petite unité monétaire, ou `numeric` exact — **jamais un flottant** | > 0 |
| `currency` | ISO 4217, liste fermée | Obligatoire dès qu'un montant existe, immuable une fois `signed` |
| `agreed_commission_amount` | Même type | > 0 et **≤ `negotiated_amount`** |
| `agreed_commission_note` | Texte libre (ex. « barème standard 35 % » ou « dérogation partenariat ») | Texte, **jamais un taux exploité par le code** |
| `commission_invoice_ref` | Référence externe | — |
| `commission_received_amount` | Même type | ≤ `agreed_commission_amount`, sinon justification obligatoire |
| `commission_received_at`, `contract_sent_at`, `signed_at` | `timestamptz` | Cohérence chronologique |
| `contract_sent_channel` | `email` · `docusign` · `in_person` · `other` | Obligatoire en `contract_sent` |
| `lost_reason_code` | Liste fermée | Obligatoire en `lost` |
| `owner_agent_id` | Le commercial responsable | Repris de l'`introduction` |

**Toute modification d'un montant ou d'une date est historisée** : qui, quand, ancienne valeur,
nouvelle valeur. C'est la matière de la facturation V2 et du contentieux éventuel ; un montant
écrasé sans trace est un montant perdu.

### Rapprochement et relances

- Rapprocher `commission_received_amount` avec le relevé bancaire, par devise. Tout écart est une
  alerte, pas une correction silencieuse.
- Relance automatique au commercial sur : affaire `signed` sans commission facturée à J+7,
  `commission_invoiced` sans encaissement à J+30, `stalled` à 14 jours.
- Export comptable par devise, avec la référence `MER-…` de la mise en relation d'origine en regard
  de chaque ligne.

