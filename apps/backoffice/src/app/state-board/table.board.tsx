"use client";

import { useState } from "react";
import { BatchBar } from "@/components/ui/BatchBar";
import { DENSE_RAISED_CLASSES } from "@/components/ui/dense-table-classes";
import { DenseTable, type DenseRow } from "@/components/ui/DenseTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { Pager } from "@/components/ui/Pager";
import { BoardSection, BoardState } from "./board-section.board";

// The family `table` of the backoffice board (RUC-03): the dense table, the filters, the foot of a
// list and the bar of a mass action. Synthetic data, literal French labels, no session.

const TEXT = {
  table: "Tableau dense",
  filters: "Barre de filtres",
  pager: "Pied de liste",
  batch: "Barre d’action sur la sélection",
  holder: "Camille depuis 09:42",
  noMatch: "Aucune entrée ne correspond à ces filtres.",
};

const COLUMNS = [
  {
    id: "brand",
    label: "Marque",
    sort: { direction: "ascending" as const, mark: " ▲" },
  },
  { id: "due", label: "Échéance" },
  { id: "country", label: "Pays" },
  { id: "completeness", label: "Complétude", align: "end" as const },
  { id: "holder", label: "Verrou" },
];

const ROWS: readonly DenseRow[] = [
  {
    id: "one",
    href: "#ligne-une",
    linkLabel: "Ouvrir l’entrée de Atelier Démonstration",
    cells: [
      "Atelier Démonstration",
      "HORS DÉLAI depuis 3 h 12",
      "France",
      "80 %",
      "libre",
    ],
    tone: "overdue",
    note: "Alerte : marque semblable déjà publiée",
    selectLabel: "Choisir Atelier Démonstration",
  },
  {
    id: "two",
    href: "#ligne-deux",
    linkLabel: "Ouvrir l’entrée de Maison Exemple",
    cells: [
      "Maison Exemple",
      "dans 2 h 05",
      "Belgique",
      "92 %",
      <a
        key="holder"
        href="#fiche-camille"
        className={`${DENSE_RAISED_CLASSES} underline`}
      >
        {TEXT.holder}
      </a>,
    ],
    tone: "new",
    locked: true,
    selectLabel: "Choisir Maison Exemple",
  },
];

function TableDemo() {
  const [selected, setSelected] = useState<readonly string[]>(["two"]);
  return (
    <>
      <BoardState state="ready" label="Prête, première colonne liée">
        <DenseTable
          caption="Entrées de démonstration"
          state="ready"
          columns={COLUMNS}
          rows={ROWS}
          surface="card"
          framed
          className="w-full"
        />
      </BoardState>
      <BoardState state="selectable" label="File à action de masse">
        <DenseTable
          caption="Échecs de démonstration"
          state="ready"
          columns={COLUMNS}
          rows={ROWS}
          surface="card"
          selectable
          selected={selected}
          selectColumnLabel="Sélection"
          onSelect={(id, on) =>
            setSelected((current) =>
              on ? [...current, id] : current.filter((value) => value !== id),
            )
          }
          className="w-full"
        />
      </BoardState>
      <BoardState state="loading" label="Chargement">
        <DenseTable
          caption="Chargement de la démonstration"
          state="loading"
          columns={COLUMNS}
          rows={[]}
          className="w-full"
        />
      </BoardState>
      <BoardState state="filtered" label="Aucun résultat">
        <DenseTable
          caption="Liste filtrée de démonstration"
          state="filtered"
          columns={COLUMNS}
          rows={[]}
          message={
            <p role="status" className="text-sm text-text-secondary">
              {TEXT.noMatch}
            </p>
          }
        />
      </BoardState>
    </>
  );
}

function FilterDemo() {
  const [overdue, setOverdue] = useState(false);
  const [holder, setHolder] = useState("");
  const [open, setOpen] = useState(false);
  return (
    <>
      <BoardState state="bar" label="Bascule, menu et listes">
        <FilterBar
          density="bo"
          label="Filtres de démonstration"
          pills={[
            {
              id: "overdue",
              label: "Hors délai seuls",
              active: overdue,
              onToggle: () => setOverdue(!overdue),
            },
            {
              id: "period",
              label: "Période",
              expanded: open,
              onOpen: () => setOpen(!open),
            },
          ]}
          selects={[
            {
              id: "holder",
              label: "Verrou",
              value: holder,
              options: [
                { value: "", label: "Verrou : Tous" },
                { value: "free", label: "Verrou : Libre" },
              ],
              onChange: setHolder,
            },
          ]}
        />
      </BoardState>
      <BoardState state="chips" label="Critères actifs">
        <FilterBar
          density="bo"
          label="Critères actifs de démonstration"
          pills={[
            {
              id: "country",
              label: "Pays : Belgique",
              active: true,
              onClear: () => undefined,
              clearLabel: "Retirer le filtre : Pays : Belgique",
            },
          ]}
        />
      </BoardState>
    </>
  );
}

function PagerDemo({
  state,
  hasPrevious,
  hasNext,
  summary,
  total,
}: {
  state: string;
  hasPrevious: boolean;
  hasNext: boolean;
  summary: string;
  total?: string;
}) {
  return (
    <Pager
      kind="cursor"
      hasPrevious={hasPrevious}
      hasNext={hasNext}
      onPrevious={() => undefined}
      onNext={() => undefined}
      summary={summary}
      total={total}
      label={`Pages de démonstration (${state})`}
      previousLabel="Page précédente"
      nextLabel="Page suivante"
      className="w-full"
    />
  );
}

function BatchDemo({
  name,
  count,
  report,
  busy = false,
}: {
  name: string;
  count: number;
  report?: string;
  busy?: boolean;
}) {
  return (
    <BatchBar
      label={`Action sur la sélection (${name})`}
      count={count}
      max={50}
      countLabel={
        count === 0 ? "Aucun échec sélectionné" : `${count} échecs sélectionnés`
      }
      capLabel="Plafond atteint"
      action={{
        label: "Rejouer la sélection",
        busyLabel: "Rejeu en cours…",
        busy,
        onRun: () => undefined,
      }}
      report={report}
      className="w-full"
    />
  );
}

export function TableBoard() {
  return (
    <>
      <BoardSection component="dense-table" title={TEXT.table}>
        <TableDemo />
      </BoardSection>
      <BoardSection component="filter-bar" title={TEXT.filters}>
        <FilterDemo />
      </BoardSection>
      <BoardSection component="pager" title={TEXT.pager}>
        <BoardState state="both" label="Deux voisines">
          <PagerDemo state="both" hasPrevious hasNext summary="Page 2" />
        </BoardState>
        <BoardState state="total" label="Sans voisine, avec total">
          <PagerDemo
            state="total"
            hasPrevious={false}
            hasNext={false}
            summary="Page 1"
            total="2 entrées"
          />
        </BoardState>
      </BoardSection>
      <BoardSection component="batch-bar" title={TEXT.batch}>
        <BoardState state="none" label="Aucune sélection">
          <BatchDemo name="vide" count={0} />
        </BoardState>
        <BoardState state="selection" label="Sélection">
          <BatchDemo name="sélection" count={3} />
        </BoardState>
        <BoardState state="cap" label="Plafond et envoi">
          <BatchDemo name="plafond" count={50} busy />
        </BoardState>
        <BoardState state="report" label="Compte rendu">
          <BatchDemo
            name="compte rendu"
            count={0}
            report="3 échecs rejoués, aucun refusé."
          />
        </BoardState>
      </BoardSection>
    </>
  );
}
