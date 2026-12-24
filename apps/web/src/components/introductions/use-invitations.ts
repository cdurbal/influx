"use client";

// The memory of « Invitations » (docs/mvp/13 RG66, RG73, RG100; 17 §5.8; archives/jalons/l4d line 08), outside the components
// (CLAUDE.md §5): the member's own introductions read once at the mount, the invitations among them. Nothing is decided
// here: which introduction is an invitation is the base's state and acceptance, read by invitations-view.ts.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useMember } from "@/components/member/member-context";
import { readOwnIntroductions } from "./applications-api";
import { rowsOf, type InvitationRow } from "./invitations-view";
import type { Load } from "./introductions-view";

export type InvitationsMemory = {
  load: Load<InvitationRow[]>;
  reload: () => Promise<void>;
};

export function useInvitations(): InvitationsMemory {
  const { signedOut } = useMember();
  const [load, setLoad] = useState<Load<InvitationRow[]>>({
    phase: "loading",
  });

  const reload = useCallback(async () => {
    setLoad({ phase: "loading" });
    const result = await readOwnIntroductions();
    if (result.kind === "unauthenticated") {
      signedOut(null);
      return;
    }
    if (result.kind !== "ok") {
      setLoad({ phase: "failed" });
      return;
    }
    setLoad({ phase: "ready", value: rowsOf(result.data.introductions) });
  }, [signedOut]);

  useEffect(() => {
    // The read starts once, at the mount; its answer is the state of the screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  return useMemo(() => ({ load, reload }), [load, reload]);
}
