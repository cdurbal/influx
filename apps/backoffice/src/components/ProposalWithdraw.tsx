"use client";

// « Retirer la proposition » on the file of an INFLUXX proposal (docs/mvp/13 RG63, CA37; archives/jalons/l4e/modele.md §1, §7;
// L4E-07): drawn while the proposal stands approved and its identities are not revealed, with a dialog that asks the
// reason and writes the consequence first. Withdrawn, the staff reads when and why (never a member). A refusal of the
// API is a sentence (404: not the caller's; 409: too late), the focus returns to the button that opened the dialog.
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { messages } from "@/messages/fr";
import { withdrawProposal } from "./backoffice-api";
import { actFailureOf, type ProposalActView } from "./proposal-act-view";
import { ProposalActDialog, type ActAnswer } from "./ProposalActDialog";
import { Button } from "./ui/Button";
import { Notice } from "./ui/Notice";

const t = messages.proposalAct.withdraw;

export function ProposalWithdraw({
  id,
  view,
}: {
  id: string;
  view: ProposalActView;
}) {
  const router = useRouter();
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const outcome = useRef<HTMLDivElement>(null);

  // The button is gone once the proposal is withdrawn: the sentence that says so takes the focus.
  useEffect(() => {
    if (done) {
      outcome.current?.focus();
    }
  }, [done]);

  async function confirm(reason: string): Promise<ActAnswer> {
    const result = await withdrawProposal(id, reason);
    if (result.kind === "ok") {
      setDone(true);
      setOpen(false);
      return { ok: true };
    }
    const text = actFailureOf("withdraw", result);
    if (text === "signedOut") {
      router.replace("/");
      return { ok: true };
    }
    return { ok: false, text };
  }

  if (done) {
    return (
      <div
        ref={outcome}
        tabIndex={-1}
        data-proposal-withdraw=""
        className="flex flex-col gap-3 outline-none"
      >
        <Notice tone="success">{t.done}</Notice>
      </div>
    );
  }
  if (view.kind === "withdrawn") {
    return (
      <div data-proposal-withdraw="" className="flex flex-col gap-3">
        <Notice tone="info">{view.text}</Notice>
      </div>
    );
  }
  if (view.kind === "revealed") {
    return (
      <div data-proposal-withdraw="" className="flex flex-col gap-3">
        <Notice tone="info">{t.revealed}</Notice>
      </div>
    );
  }
  if (view.kind !== "withdrawable") {
    return null;
  }
  return (
    <div data-proposal-withdraw="" className="flex flex-col gap-3">
      <Button ref={opener} variant="secondary" onClick={() => setOpen(true)}>
        {t.button}
      </Button>
      <ProposalActDialog
        open={open}
        title={t.title}
        lead={t.lead}
        label={t.label}
        confirm={t.confirm}
        busyLabel={t.busy}
        danger
        dataAttribute="data-withdraw-dialog"
        onClose={() => {
          setOpen(false);
          opener.current?.focus();
        }}
        onConfirm={confirm}
      />
    </div>
  );
}
