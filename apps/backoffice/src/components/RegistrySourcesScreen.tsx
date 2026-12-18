"use client";

// The registry sources of a brand's registration (docs/mvp/06 RG52, RG101; D79 (12); 17b §3.11; jalons/l2e/
// registres.md; L2E-23): the free public registers the agents open by hand, one active source per country and
// GLEIF in fallback. Read by an agent and by an administrator (an agent reads the register he consults);
// written by an administrator only (RG101): an agent has no button to write, and the server refuses him
// anyway. The sources that wait for a hand check ("à confirmer") are apart, on top: an administrator activates
// one after checking by hand that its search is free. Nothing here fetches a page. No rule here: the database
// holds one active source per country and State and writes the former and the new value in the register.
// L2F-21 (0229): an administrator also adds a source, for a country or for one of its States (a column
// « État », the form of RegistrySourceAdder); the list is read again to keep the server's order.
// RUK-09 (E21b §10; jalons/ruk/modele-ux.md §6): two dense tables (C58) and the panel of the form (C05) under the
// head, « Ajouter une source » at the end of the title, « Modifier » at the end of a row.
import type { VerificationRegistrySourceAdminRow } from "@influx/contracts/verification";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { messages } from "@/messages/fr";
import { readRegistrySources } from "./backoffice-api";
import { SUCCESS_CLASSES } from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import { WRAP_CELL_CLASSES } from "./queue-classes";
import {
  LIST_TITLE_CLASSES,
  NOTE_CLASSES,
  ROW_BUTTON_CLASSES,
  ROW_LINK_CLASSES,
} from "./InvitationParts";
import { RegistrySourceAdder } from "./RegistrySourceAdder";
import { RegistrySourceEditor } from "./RegistrySourceEditor";
import {
  canEditSources,
  partitionSources,
  sourceCountryWords,
  sourceLinkOf,
  sourceSubdivisionWords,
  type SourceRow,
} from "./registry-sources-view";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { DenseTable, type DenseColumn } from "./ui/DenseTable";
import { PlusIcon } from "./ui/icons";
import { PageHeader } from "./ui/PageHeader";
import { formatDay, formatDateTime } from "./view-model";

const t = messages.registrySources;

const COLUMNS: readonly DenseColumn[] = [
  { id: "country", label: t.columns.country },
  { id: "subdivision", label: t.columns.subdivision },
  { id: "name", label: t.columns.name },
  { id: "type", label: t.columns.type },
  { id: "checked", label: t.columns.checked },
  { id: "updated", label: t.columns.updated },
  { id: "state", label: t.columns.state },
];

/** The column of the gesture, an administrator's alone (RG101). */
const EDIT_COLUMNS: readonly DenseColumn[] = [
  ...COLUMNS,
  { id: "action", label: t.columns.action, labelHidden: true },
];

function SourcesTable({
  id,
  title,
  note,
  empty,
  rows,
  state,
  canEdit,
  onEdit,
}: {
  id: string;
  title: string;
  note?: string;
  empty: string;
  rows: readonly SourceRow[];
  state: "loading" | "ready";
  canEdit: boolean;
  onEdit: (row: SourceRow) => void;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className={LIST_TITLE_CLASSES}>
        {title}
      </h2>
      {note === undefined ? null : <p className={NOTE_CLASSES}>{note}</p>}
      <DenseTable
        caption={t.tableLabel(title)}
        state={state === "ready" && rows.length === 0 ? "empty" : state}
        message={<p className="text-sm text-text-secondary">{empty}</p>}
        columns={canEdit ? EDIT_COLUMNS : COLUMNS}
        rows={rows.map((row) => {
          const link = sourceLinkOf(row);
          return {
            id: row.id,
            attributes: { "data-source": row.id },
            cells: [
              sourceCountryWords(row),
              <span key="subdivision" className="tabular-nums">
                {sourceSubdivisionWords(row)}
              </span>,
              <span key="name" className={WRAP_CELL_CLASSES}>
                <span className="block font-semibold">{row.name}</span>
                {link === null ? (
                  <span className={NOTE_CLASSES}>{t.noLink}</span>
                ) : (
                  <a
                    href={link}
                    target="_blank"
                    rel="noreferrer noopener"
                    className={ROW_LINK_CLASSES}
                  >
                    {t.open(row.name)}
                  </a>
                )}
              </span>,
              t.types[row.sourceType],
              <span key="checked" className="tabular-nums">
                {formatDay(row.checkedOn)}
              </span>,
              <span key="updated" className="tabular-nums">
                {formatDateTime(row.updatedAt)}
              </span>,
              row.isActive ? t.state.active : t.state.inactive,
              ...(canEdit
                ? [
                    <button
                      key="edit"
                      type="button"
                      id={`edit-source-${row.id}`}
                      aria-label={t.edit(row.name)}
                      onClick={() => onEdit(row)}
                      className={ROW_BUTTON_CLASSES}
                    >
                      {t.editShort}
                    </button>,
                  ]
                : []),
            ],
          };
        })}
      />
    </section>
  );
}

export function RegistrySourcesScreen() {
  const me = useMe();
  const router = useRouter();
  const alive = useRef(false);
  const addRef = useRef<HTMLButtonElement>(null);
  const canEdit = canEditSources(me.role);
  const [rows, setRows] = useState<SourceRow[] | null>(null);
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const result = await readRegistrySources();
    if (!alive.current) {
      return;
    }
    if (result.kind === "ok") {
      setRows(result.data.sources);
      setError(false);
    } else if (result.kind === "unauthenticated") {
      router.replace("/");
    } else {
      setError(true);
    }
  }, [router]);

  useEffect(() => {
    alive.current = true;
    // the first reading: the state it sets arrives with the answer, after the effect
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    return () => {
      alive.current = false;
    };
  }, [load]);

  function focusAdd() {
    window.setTimeout(() => addRef.current?.focus(), 0);
  }

  function onSaved(source: VerificationRegistrySourceAdminRow) {
    setRows((current) =>
      current === null
        ? current
        : current.map((row) => (row.id === source.id ? source : row)),
    );
    setEditing(null);
    setSaved(t.saved(source.name));
    // the focus goes back to the button that opened the editor
    window.setTimeout(
      () => document.getElementById(`edit-source-${source.id}`)?.focus(),
      0,
    );
  }

  function onAdded(source: VerificationRegistrySourceAdminRow, where: string) {
    setAdding(false);
    setSaved(t.add.added(source.name, where));
    // the server's order (the country, its States after it) is the one shown: read again
    void load();
    focusAdd();
  }

  function edit(row: SourceRow) {
    setSaved(null);
    setAdding(false);
    setEditing(row.id);
  }

  const editedRow =
    editing === null ? null : (rows?.find((row) => row.id === editing) ?? null);
  const parts = rows === null ? null : partitionSources(rows);
  const state = parts === null ? "loading" : "ready";

  return (
    <>
      <PageHeader
        title={t.title}
        lead={t.lead}
        className="-my-4"
        actions={
          canEdit && !adding ? (
            <Button
              ref={addRef}
              icon={<PlusIcon className="size-(--size-icon-sm)" />}
              onClick={() => {
                setSaved(null);
                setEditing(null);
                setAdding(true);
              }}
            >
              {t.add.open}
            </Button>
          ) : undefined
        }
      />
      <div className="flex flex-col gap-1">
        <p className={NOTE_CLASSES}>{canEdit ? t.leadAdmin : t.leadAgent}</p>
        {canEdit ? <p className={NOTE_CLASSES}>{t.leadAddAdmin}</p> : null}
      </div>
      {saved === null ? null : (
        <p role="status" className={SUCCESS_CLASSES}>
          {saved}
        </p>
      )}
      {canEdit && adding ? (
        <RegistrySourceAdder
          onAdded={onAdded}
          onCancel={() => {
            setAdding(false);
            focusAdd();
          }}
        />
      ) : null}
      {canEdit && editedRow !== null ? (
        <RegistrySourceEditor
          key={editedRow.id}
          row={editedRow}
          onSaved={onSaved}
          onCancel={() => setEditing(null)}
        />
      ) : null}
      {error ? (
        <>
          <ErrorNotice>{t.error}</ErrorNotice>
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => void load()}
          >
            {t.retry}
          </Button>
        </>
      ) : (
        <>
          <SourcesTable
            id="registry-sources-inactive"
            title={t.inactiveTitle}
            note={t.inactiveNote}
            empty={t.inactiveNone}
            rows={parts?.inactive ?? []}
            state={state}
            canEdit={canEdit}
            onEdit={edit}
          />
          <SourcesTable
            id="registry-sources-active"
            title={t.activeTitle}
            empty={t.activeNone}
            rows={parts?.active ?? []}
            state={state}
            canEdit={canEdit}
            onEdit={edit}
          />
        </>
      )}
    </>
  );
}
