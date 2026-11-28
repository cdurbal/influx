import { ActionLink } from "@/components/ui/ActionLink";
import { Button } from "@/components/ui/Button";
import { CardActions } from "@/components/ui/CardActions";
import { ChipList } from "@/components/ui/ChipList";
import { CounterBadge } from "@/components/ui/CounterBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { InnerPanel } from "@/components/ui/InnerPanel";
import { LayerBadge } from "@/components/ui/LayerBadge";
import { LogoPlate } from "@/components/ui/LogoPlate";
import { Notice } from "@/components/ui/Notice";
import { PageFrame } from "@/components/ui/PageFrame";
import { PageHeader } from "@/components/ui/PageHeader";
import { PropertyList } from "@/components/ui/PropertyList";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { RowList } from "@/components/ui/RowList";
import { Section } from "@/components/ui/Section";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { BoardSection, BoardState } from "./board-section.board";

// The family `primitives` of the backoffice board (RUC-01): every twin of the line, in the keys a
// screen of the backoffice passes. Synthetic data, literal French labels, no session.

const TONES = [
  ["neutral", "Brouillon"],
  ["success", "Validé"],
  ["warning", "À compléter"],
  ["error", "Refusé"],
  ["info", "En revue"],
  ["verified", "Vérifié"],
] as const;

const ROLES = [
  ["advertiser", "Marque"],
  ["creator", "Créateur"],
] as const;

// The texts written between the tags: the rule of the literals reads the board as a screen.
const TEXT = {
  structure: "Cadre, en-tête et section",
  brand: "Marque de démonstration",
  identity: "Identité",
  surfaces: "Panneaux et actions de carte",
  reason: "Motif",
  buttons: "Boutons et liens d'action",
  badges: "Badges, pastilles et plaques",
  notices: "Notices",
  toKnow: "À savoir",
  lists: "Listes et états",
  noMatch: "Aucune entrée ne répond aux filtres",
  nothing: "Rien à traiter",
  replay: "Rejouer",
  send: "Envoyer",
  added: "Ajouté",
  openQueue: "Ouvrir la file",
  overdue: "Hors délai",
  saved: "Décision enregistrée.",
  lockExpires: "Le verrou expire bientôt.",
  viewed: "Consultation enregistrée.",
  inReview: "En revue",
  backToQueue: "Retour à la file",
  panelBody: "Contenu du panneau.",
  save: "Enregistrer",
  cancel: "Annuler",
  approve: "Valider",
  extend: "Prolonger",
  remove: "Retirer",
  unavailable: "Indisponible",
  openRecord: "Voir la fiche",
  reset: "Réinitialiser",
};

export function PrimitivesBoard() {
  return (
    <>
      <BoardSection component="structure" title={TEXT.structure}>
        <BoardState state="page-header" label="Cadre bo et en-tête">
          <PageFrame variant="bo">
            <PageHeader
              title={TEXT.brand}
              lead="Fiche synthétique, sans donnée réelle."
              badges={<StatusBadge tone="info">{TEXT.inReview}</StatusBadge>}
              actions={<Button variant="secondary">{TEXT.backToQueue}</Button>}
              meta="Déposée le 2 mars"
            />
            <Section
              title={TEXT.identity}
              variant="bo"
              count={2}
              description="Les blocs d'une fiche."
            >
              <PropertyList
                size="xs"
                labelWidth="compact"
                emptyLabel="Non renseigné"
                items={[
                  { label: "Pays", value: "Portugal" },
                  { label: "Site", value: null, empty: true },
                ]}
              />
            </Section>
          </PageFrame>
        </BoardState>
      </BoardSection>

      <BoardSection component="surface" title={TEXT.surfaces}>
        <BoardState state="panel-form" label="Panneau de formulaire">
          <InnerPanel variant="form" title={TEXT.reason} className="w-full">
            <p className="text-sm text-text-secondary">{TEXT.panelBody}</p>
            <CardActions>
              <Button>{TEXT.save}</Button>
              <Button variant="text">{TEXT.cancel}</Button>
            </CardActions>
          </InnerPanel>
        </BoardState>
      </BoardSection>

      <BoardSection component="button" title={TEXT.buttons}>
        <BoardState state="variants" label="Variantes, 28 px">
          <Button>{TEXT.approve}</Button>
          <Button variant="secondary">{TEXT.extend}</Button>
          <Button variant="danger">{TEXT.remove}</Button>
          <Button variant="text">{TEXT.cancel}</Button>
        </BoardState>
        <BoardState state="states" label="36 px, indisponible, en cours, fait">
          <Button size="sm" variant="secondary">
            {TEXT.replay}
          </Button>
          <Button aria-disabled>{TEXT.unavailable}</Button>
          <Button busy busyLabel="Envoi en cours">
            {TEXT.send}
          </Button>
          <Button added variant="secondary">
            {TEXT.added}
          </Button>
        </BoardState>
        <BoardState state="action-links" label="Liens d'action">
          <ActionLink href="#board-button">{TEXT.openRecord}</ActionLink>
          <ActionLink variant="go" href="#board-button">
            {TEXT.openQueue}
          </ActionLink>
        </BoardState>
      </BoardSection>

      <BoardSection component="badge" title={TEXT.badges}>
        <BoardState state="status" label="Statuts">
          {TONES.map(([tone, label]) => (
            <StatusBadge key={tone} tone={tone}>
              {label}
            </StatusBadge>
          ))}
          <StatusBadge tone="error" variant="text">
            {TEXT.overdue}
          </StatusBadge>
        </BoardState>
        <BoardState state="layer-and-role" label="Couche et rôle">
          <LayerBadge layer="public" label="Visible de tous" wrap />
          <LayerBadge layer="revealed" label="Après acceptation" wrap />
          <LayerBadge layer="internal" label="Interne" wrap />
          {ROLES.map(([role, label]) => (
            <RoleBadge key={role} role={role} label={label} />
          ))}
        </BoardState>
        <BoardState state="counters" label="Compteurs, à l'heure et en retard">
          <CounterBadge count={4} label="4 entrées" />
          <CounterBadge count={2} label="2 entrées hors délai" late />
          <CounterBadge count={3} label="3 filtres" variant="dot" />
        </BoardState>
        <BoardState state="plates" label="Plaques et puces">
          <LogoPlate name="Atelier Démo" size={32} shape="plate" />
          <LogoPlate name="Atelier Démo" size={56} shape="plate" />
          <LogoPlate name="Atelier Démo" size={48} shape="round" />
          <LogoPlate
            name="Atelier Démo"
            size={48}
            shape="plate"
            missing="dashed"
          />
          <ChipList label="Catégories" items={["Mode", "Voyage"]} />
        </BoardState>
      </BoardSection>

      <BoardSection component="notice" title={TEXT.notices}>
        <BoardState state="tones" label="Succès, alerte, information">
          <Notice tone="success" announce={false}>
            {TEXT.saved}
          </Notice>
          <Notice tone="warning" announce={false}>
            {TEXT.lockExpires}
          </Notice>
          <Notice tone="info" title={TEXT.toKnow} announce={false}>
            {TEXT.viewed}
          </Notice>
        </BoardState>
      </BoardSection>

      <BoardSection component="list" title={TEXT.lists}>
        <BoardState state="rows" label="Lignes à traiter et mini">
          <RowList
            variant="todo"
            label="À traiter"
            className="w-full"
            items={[
              {
                id: "one",
                title: "Profil de démonstration",
                sub: "Déposé hier",
                href: "#board-list",
              },
              {
                id: "two",
                title: "Visuel de démonstration",
                tone: "attention",
              },
            ]}
          />
          <RowList
            variant="mini"
            label="Historique"
            className="w-full"
            items={[{ id: "three", title: "Prise en charge", end: "09:12" }]}
          />
        </BoardState>
        <BoardState state="empty" label="Vide, filtré et sur une ligne">
          <EmptyState
            kind="filtered"
            title={TEXT.noMatch}
            body="Élargissez la recherche."
            action={<Button variant="secondary">{TEXT.reset}</Button>}
            live={false}
          />
          <EmptyState kind="inline" title={TEXT.nothing} live={false} />
        </BoardState>
        <BoardState state="loading" label="Squelette">
          <Skeleton
            shape="row"
            count={2}
            label="Chargement…"
            className="w-full"
          />
        </BoardState>
      </BoardSection>
    </>
  );
}
