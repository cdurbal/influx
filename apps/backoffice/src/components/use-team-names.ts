"use client";

// The first names of the team, to name a requester or a confirmer (the admin screens of the dual control, the weekly
// review of the dashboard). Read for an administrator only (RUK-S S5): `GET /v1/bo/internal-accounts` is theirs, and
// an agent who reaches one of these screens by its address must leave one trace, the refusal of its main read, never
// a second one for a list it never asked for.
import { useEffect, useState } from "react";
import { readInternalAccounts } from "./backoffice-api";
import { useMe } from "./Shell";

const NO_NAMES: ReadonlyMap<string, string | null> = new Map();

export function useTeamNames(): ReadonlyMap<string, string | null> {
  const admin = useMe().role === "admin";
  const [names, setNames] =
    useState<ReadonlyMap<string, string | null>>(NO_NAMES);
  useEffect(() => {
    if (!admin) {
      return undefined;
    }
    let active = true;
    void readInternalAccounts().then((result) => {
      if (active && result.kind === "ok") {
        setNames(
          new Map(
            result.data.accounts.map((account) => [
              account.id,
              account.firstName,
            ]),
          ),
        );
      }
    });
    return () => {
      active = false;
    };
  }, [admin]);
  return names;
}
