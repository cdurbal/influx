"use client";

// « Autoriser » on the card of a creator whose proposal a party declined on this campaign (docs/mvp/13 RG64, CA36;
// archives/jalons/l4e/modele.md §2, §7; L4E-07): the administrator's alone (the base refuses an agent, the API answers him the
// 404 of an address that does not exist, D84: one administrator, no peer), with a compulsory reason that is journaled.
// The sentence of the refusal stays under the card either way; once authorised, the search is read again and the box
// can be ticked. A refusal of the API is a sentence; the focus returns to this button when the dialog closes.
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { messages } from "@/messages/fr";
import { authoriseProposalRenewal } from "./backoffice-api";
import { actFailureOf } from "./proposal-act-view";
import { ProposalActDialog, type ActAnswer } from "./ProposalActDialog";
import { Button } from "./ui/Button";

const t = messages.proposalAct.renewal;

export function ProposalRenew({
  alias,
  declinedIntroductionId,
  onAuthorised,
}: {
  alias: string;
  declinedIntroductionId: string;
  onAuthorised: () => void;
}) {
  const router = useRouter();
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  async function confirm(reason: string): Promise<ActAnswer> {
    const result = await authoriseProposalRenewal(
      declinedIntroductionId,
      reason,
    );
    if (result.kind === "ok") {
      setOpen(false);
      onAuthorised();
      return { ok: true };
    }
    const text = actFailureOf("renewal", result);
    if (text === "signedOut") {
      router.replace("/");
      return { ok: true };
    }
    return { ok: false, text };
  }

  return (
    <>
      <Button
        ref={opener}
        variant="secondary"
        size="sm"
        aria-label={t.buttonFor(alias)}
        data-renewal-authorise=""
        onClick={() => setOpen(true)}
      >
        {t.button}
      </Button>
      <ProposalActDialog
        open={open}
        title={t.title}
        lead={t.lead}
        label={t.label}
        confirm={t.confirm}
        busyLabel={t.busy}
        dataAttribute="data-renewal-dialog"
        onClose={() => {
          setOpen(false);
          opener.current?.focus();
        }}
        onConfirm={confirm}
      />
    </>
  );
}
