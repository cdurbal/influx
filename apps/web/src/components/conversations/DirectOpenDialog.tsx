"use client";

// « Écrire à INFLUXX » (docs/mvp/12 RG147 to RG150; l4j/modele.md §8, EC-L4J-A-3): the subject of the exchange, a field
// alone in a dialog (the prototype has none). 3 to 80 characters, the constraint written before and after a refusal;
// the dialog never says who will answer, nor anything of another member. The memory is use-direct-open.ts's.
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Button } from "@/components/member/ui/Button";
import { Dialog } from "@/components/member/ui/Dialog";
import { Notice } from "@/components/member/ui/Notice";
import { TextField } from "@/components/member/ui/TextField";
import {
  DIRECT_SUBJECT_MAX_LENGTH,
  DIRECT_SUBJECT_MIN_LENGTH,
} from "@influx/contracts/conversations";
import { subjectLengthOf } from "./direct-view";
import type { DirectOpen } from "./use-direct-open";

export function DirectOpenDialog({ direct }: { direct: DirectOpen }) {
  const t = useTranslations("conversations.thread");
  const existing = direct.existingId !== null;
  const goRef = useRef<HTMLButtonElement>(null);
  // The field and its button leave when the existing exchange is offered: the focus goes to the way in (J1).
  useEffect(() => {
    if (existing) {
      goRef.current?.focus();
    }
  }, [existing]);
  return (
    <Dialog
      open={direct.open}
      onClose={direct.close}
      title={t("direct.dialog.title")}
      dismissible={!direct.busy}
      data-direct-dialog=""
      actions={
        existing ? (
          <>
            <Button
              variant="secondary"
              onClick={direct.close}
              data-direct-existing-close=""
            >
              {t("direct.dialog.existingClose")}
            </Button>
            <Button
              variant="primary"
              ref={goRef}
              onClick={direct.openExisting}
              data-direct-existing-open=""
            >
              {t("direct.dialog.existingOpen")}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="secondary"
              onClick={direct.close}
              disabled={direct.busy}
              data-direct-cancel=""
            >
              {t("direct.dialog.cancel")}
            </Button>
            <Button
              variant="primary"
              busy={direct.busy}
              busyLabel={t("direct.dialog.opening")}
              onClick={direct.submit}
              data-direct-submit=""
            >
              {t("direct.dialog.submit")}
            </Button>
          </>
        )
      }
    >
      {existing ? (
        // The exchange already open is returned instead of a new one: the field gives way to the sentence (J1).
        <Notice tone="info" announce={false} data-direct-existing="">
          {t("direct.dialog.existingNotice")}
        </Notice>
      ) : (
        <>
          <p>{t("direct.dialog.lead")}</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              direct.submit();
            }}
            noValidate
          >
            <TextField
              name="direct-subject"
              label={t("direct.dialog.label")}
              help={t("direct.dialog.help", {
                min: DIRECT_SUBJECT_MIN_LENGTH,
                max: DIRECT_SUBJECT_MAX_LENGTH,
              })}
              error={direct.error}
              value={direct.subject}
              onChange={direct.edit}
              maxLength={DIRECT_SUBJECT_MAX_LENGTH}
              counter={{
                value: subjectLengthOf(direct.subject),
                max: DIRECT_SUBJECT_MAX_LENGTH,
              }}
              data-direct-subject=""
            />
          </form>
        </>
      )}
    </Dialog>
  );
}
