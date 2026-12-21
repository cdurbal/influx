# Objet `introduction`, cycle de vie et transitions

> Extrait de la skill `intermediation-tracking`, lu à la demande.

## Étape 2 — L'objet `introduction`

C'est l'objet pivot du produit. Tout le reste s'y rattache.

### Cycle de vie

```
   [demande de contact]  ──┐
   [candidature]        ──┤──►  pending_review ──► in_review ──►  approved (non révélée)
                          │           │               │              │
   [proposition INFLUXX] ──┴───────────┴───────────────┴──────────────┤
        (entre directement en approved, file court-circuitée)        │
                                      │                    acceptation des deux parties
                              rejected (motif typé)                  │
                              withdrawn (retrait de          approved RÉVÉLÉE : révélation
                                l'initiateur)                d'identité, conversation à trois,
                              expired (cause objective,      e-mails aux 2 parties
                                jamais le seul délai)
```

Transitions autorisées, et rien d'autre (alignées le 2026-09-24 sur
`docs/mvp/13-file-de-validation-et-mise-en-relation.md` RG102, D45 et D49) :

| Depuis | Vers | Qui | Condition |
|---|---|---|---|
| — | `pending_review` | Marque ou créateur | Déclencheur 1 ou 2 |
| — | `approved` non révélée | Commercial | Déclencheur 3, `owner_agent_id` = auteur |
| `pending_review` | `in_review` | Commercial | Prise en charge avec verrou |
| `pending_review` / `in_review` | `withdrawn` | L'initiateur | Avant décision |
| `pending_review` / `in_review` | `expired` | Système | **Cause objective seulement** (campagne close, compte suspendu…). **Jamais le seul dépassement du délai** : une entrée hors délai reste en file (D49) |
| `in_review` | `approved` non révélée | Commercial titulaire | — |
| `in_review` | `rejected` | Commercial titulaire | Motif typé obligatoire |
| `approved` non révélée | `approved` **révélée** | Système | **Les deux acceptations existent** (D45) — fonction unique, transaction unique |
| `approved` non révélée | `rejected` (`declined_by_party`) · `withdrawn` · `expired` | Une partie · l'initiateur ou le commercial · le système | Refus à l'écran d'acceptation · retrait avant révélation · silence à J+7 |
| `approved` **révélée** | — | — | **État terminal.** Une mise en relation révélée ne se dé-révèle pas. |

### Champs obligatoires

| Champ | Pourquoi il est obligatoire |
|---|---|
| `reference` — format lisible `MER-2026-000123` | Cité dans les e-mails, les conversations et la future facture. Une preuve qu'on ne sait pas nommer ne sert à rien. |
| `origin` — `brand_contact_request` · `creator_application` · `influx_proposal` | Qualifie l'initiative d'INFLUXX. Immuable. |
| `origin_reason` (texte) | Motif du demandeur ; **obligatoire** pour `influx_proposal`. |
| `campaign_id` | Obligatoire pour la candidature et la proposition, facultatif pour la demande de contact. |
| `advertiser_account_id`, `creator_account_id` | Les deux parties. |
| `owner_agent_id` | **Le commercial responsable.** Figé à la décision, réattribuable avec trace. |
| `advertiser_country_at_intro`, `creator_country_at_intro` (ISO 3166-1 alpha-2) | **Historisés à la date de la mise en relation.** Un utilisateur déménage ; le droit applicable, la fiscalité et la recevabilité de la clause se lisent au jour de la mise en relation, pas au jour du litige. Non reconstituable après coup. |
| `advertiser_terms_version_id`, `creator_terms_version_id` | La version de CGU acceptée **par chaque partie**, séparément. Sans elle, la clause de non-contournement n'est opposable à personne. |
| `advertiser_accepted_at`, `creator_accepted_at` | Acceptation **spécifique à l'écran** de cette mise en relation, distincte de l'acceptation des CGU à l'inscription. |
| `identity_revealed_at` (`timestamptz`) | **Write-once.** Date de naissance de la créance V2 et point de départ de la fenêtre de non-contournement. |
| `status`, `rejection_reason_code` | Statut et motif fermé. |
| `deal_state` | L'état commercial, tenu par le commercial (étape 6). |
| `conversation_id` | La conversation à trois, créée à la révélation. |
| `sla_due_at`, `claimed_at`, `decided_at` | Mesure de la file (D39). |
| `created_at`, `updated_at` | Horodatages `timestamptz`, jamais sans fuseau. |

**Règles non négociables :**

- Aucune transition hors du tableau ci-dessus ; toute transition est journalisée (étape 5).
- `identity_revealed_at` s'écrit **une seule fois**, en base, contrainte comprise. Une date de
  révélation modifiable ne prouve rien.
- Les pays et les versions de CGU sont **copiés** sur l'`introduction`, jamais lus par jointure
  vers le compte : le compte change, la preuve ne doit pas changer avec lui.

