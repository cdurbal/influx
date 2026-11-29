"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FiltersDialog } from "@/components/ui/FiltersDialog";
import { IdentifiedView } from "@/components/ui/IdentifiedView";
import { MediaGallery } from "@/components/ui/MediaGallery";
import { PhotoCard } from "@/components/ui/PhotoCard";
import { BoardSection, BoardState } from "./board-section.board";

// The family `identified` of the backoffice board (RUC-07): the identified card (C31), alone and blocked, inside the
// identified view where alone it may show a name; the dialog of the filters (C28) with its internal group in a block
// of that view; the gallery (C34), which no screen draws yet, without a visual: the policy of the backoffice admits no
// picture written in the page, and it is not loosened for a workshop tool. Synthetic data, literal French labels, no
// session, no amount. A client file for the dialog that opens (useState only).

const TEXT = {
  card: "Carte identifiée",
  dialog: "Dialogue des filtres",
  gallery: "Galerie",
  frameLabel: "Vue identifiée",
  hat: "VUE IDENTIFIÉE",
  lead: "— vous voyez les noms, pseudos, liens et chiffres exacts.",
  name: "Camille Exemple",
  alias: "Profil 4K7TQX",
  owner: "Responsable : Alice",
  noOwner: "Sans responsable",
  logged: "(lecture enregistrée)",
  details: "Publié · 48 210 abonnés · France",
  blockedName: "Dominique Exemple",
  blockedAlias: "Profil 9R2WLM",
  blocked: "Vous ne pouvez pas proposer ce créateur à cette marque.",
  open: "Ouvrir les filtres",
  title: "Filtres",
  common: "Facettes de la marque",
  internal: "Facettes internes",
  internalText: "Les facettes internes, en vue identifiée.",
  apply: "Rechercher",
  clear: "Réinitialiser",
  close: "Fermer",
  all: "Voir les visuels",
  galleryTitle: "Visuels de la démonstration",
  empty: "Aucun visuel.",
};

const GRID = "grid w-full grid-cols-(--grid-photo-cards) gap-x-5 gap-y-6";

function Cards() {
  return (
    <IdentifiedView
      variant="zone"
      label={TEXT.frameLabel}
      hat={TEXT.hat}
      lead={TEXT.lead}
    >
      <div className={GRID}>
        <PhotoCard
          variant="identified"
          href="#fiche"
          media={[]}
          name={TEXT.name}
          markLabel={TEXT.logged}
          lines={[TEXT.alias, TEXT.owner]}
          details={<p>{TEXT.details}</p>}
        />
        <PhotoCard
          variant="identified"
          href="#fiche-bloquee"
          media={[]}
          name={TEXT.blockedName}
          markLabel={TEXT.logged}
          lines={[TEXT.blockedAlias, TEXT.noOwner]}
          blocked={TEXT.blocked}
        />
      </div>
    </IdentifiedView>
  );
}

function FiltersCell() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {TEXT.open}
      </Button>
      <FiltersDialog
        open={open}
        onClose={() => setOpen(false)}
        title={TEXT.title}
        groups={[
          <p key="common">{TEXT.common}</p>,
          <IdentifiedView
            key="internal"
            variant="block"
            label={TEXT.internal}
            hat={TEXT.internal}
          >
            <p>{TEXT.internalText}</p>
          </IdentifiedView>,
        ]}
        activeCount={1}
        onApply={() => setOpen(false)}
        onClear={() => setOpen(false)}
        applyLabel={TEXT.apply}
        clearLabel={TEXT.clear}
        closeLabel={TEXT.close}
      />
    </>
  );
}

export function IdentifiedBoard() {
  return (
    <>
      <BoardSection component="photo-card" title={TEXT.card}>
        <BoardState state="identified" label={TEXT.card}>
          <div className="w-full">
            <Cards />
          </div>
        </BoardState>
      </BoardSection>
      <BoardSection component="filters-dialog" title={TEXT.dialog}>
        <BoardState state="closed" label={TEXT.dialog}>
          <FiltersCell />
        </BoardState>
      </BoardSection>
      <BoardSection component="media-gallery" title={TEXT.gallery}>
        <BoardState state="empty" label={TEXT.gallery}>
          <div className="w-full">
            <MediaGallery
              items={[]}
              allLabel={TEXT.all}
              title={TEXT.galleryTitle}
              closeLabel={TEXT.close}
              emptyLabel={TEXT.empty}
            />
          </div>
        </BoardState>
      </BoardSection>
    </>
  );
}
