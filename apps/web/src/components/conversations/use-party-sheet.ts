"use client";

// The sheet of the other party, read when it is opened (docs/mvp/12 RG29, RG30; 13 RG76, RG77; D46): the revealed layers
// only, from the route the reveal already uses; never an e-mail, a phone nor a contact page. Read once per opening of the
// thread, not repeated by the clock.
import type { RevealedPartyResponse } from "@influx/contracts/introduction-reveal";
import { useEffect, useState } from "react";
import { useMember } from "@/components/member/member-context";
import { readRevealed } from "@/components/introductions/acceptance-api";
import type { Load } from "@/components/introductions/introductions-view";

export function usePartySheet(
  introductionId: string,
  open: boolean,
): Load<RevealedPartyResponse> {
  const { signedOut } = useMember();
  const [load, setLoad] = useState<Load<RevealedPartyResponse>>({
    phase: "loading",
  });
  const [asked, setAsked] = useState(false);
  if (open && !asked) {
    setAsked(true);
  }
  useEffect(() => {
    if (!asked) {
      return;
    }
    let live = true;
    void readRevealed(introductionId).then((result) => {
      if (!live) {
        return;
      }
      if (result.kind === "unauthenticated") {
        signedOut(null);
      } else if (result.kind === "ok") {
        setLoad({ phase: "ready", value: result.data });
      } else {
        setLoad({ phase: "failed" });
      }
    });
    return () => {
      live = false;
    };
  }, [asked, introductionId, signedOut]);
  return load;
}
