"use client";

// PROVISIONAL (jalons/ruj/modele-archi.md §3, RUJ F0 5): what the view of the failures of synchronisation adds to the list
// of the registered members until RUK draws its own screen — the box of each row in failure, the replay of a selection
// (05 RG101 to RG103, CA58 to CA61) and the hint toward the health of the services. Kept apart so that RUK removes this
// module and the three lines of `AccountsScreen` that call it, and nothing else. The ordinary list has no box and no
// replay (RG103: a normal case has none); the replay itself (cap, reason, confirmation, report) is ReplayPanel's.
import type { AccountRow } from "@influx/contracts/backoffice-accounts";
import { useState, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { SMALL_PRIMARY_CLASSES } from "./bo-classes";
import { ReplayPanel } from "./ReplayPanel";
import { ServicesHint } from "./ServicesLink";
import { formatDate, replayPairs, REPLAY_CAP } from "./view-model";

const NOTHING: ReadonlySet<string> = new Set();

export type SyncFailuresView = {
  /** Under the head: the hint toward the services. */
  hint: ReactNode;
  /** Over the table: the selection, the gesture and the replay panel. */
  tools: ReactNode;
  /** The properties of the table that make its rows selectable; none outside the view. */
  table: {
    selectable: true;
    selected: readonly string[];
    onSelect: (id: string, selected: boolean) => void;
    selectColumnLabel: string;
  } | null;
  /** The name of the box of a row. */
  selectLabelOf: (row: Pick<AccountRow, "createdAt">) => string;
};

/**
 * The view of the failures, or nothing (`active` false): the selection belongs to the load it was made on (a new
 * address, a new search or a reload empties it), `reload` reads the list again after a replay.
 */
export function useSyncFailures({
  active,
  rows,
  loadKey,
  reload,
}: {
  active: boolean;
  rows: readonly AccountRow[];
  loadKey: string;
  reload: () => void;
}): SyncFailuresView {
  const t = messages.accounts;
  const [selection, setSelection] = useState<{
    key: string;
    ids: ReadonlySet<string>;
  } | null>(null);
  const [replaying, setReplaying] = useState(false);
  const selected = selection?.key === loadKey ? selection.ids : NOTHING;
  const pairs = replayPairs(rows, selected);
  const selectLabelOf = (row: Pick<AccountRow, "createdAt">) =>
    t.selectRow(formatDate(row.createdAt));
  if (!active) {
    return { hint: null, tools: null, table: null, selectLabelOf };
  }
  return {
    hint: <ServicesHint text={t.servicesHint} />,
    tools: (
      <>
        {replaying && pairs.length > 0 ? (
          <ReplayPanel
            pairs={pairs}
            onCancel={() => setReplaying(false)}
            onDone={() => {
              setReplaying(false);
              reload();
            }}
          />
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <p className={HELP_CLASSES}>
            {messages.replay.selection(pairs.length, REPLAY_CAP)}
          </p>
          {pairs.length === 0 ? null : (
            <button
              type="button"
              onClick={() => setReplaying(true)}
              className={SMALL_PRIMARY_CLASSES}
            >
              {messages.replay.open(pairs.length)}
            </button>
          )}
        </div>
      </>
    ),
    table: {
      selectable: true,
      selected: [...selected],
      onSelect: (id, checked) => {
        const next = new Set(selected);
        if (checked) {
          next.add(id);
        } else {
          next.delete(id);
        }
        setSelection({ key: loadKey, ids: next });
      },
      selectColumnLabel: t.selectColumn,
    },
    selectLabelOf,
  };
}
