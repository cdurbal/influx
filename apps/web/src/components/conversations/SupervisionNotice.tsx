"use client";

// The information before the first message (docs/mvp/12 RG102 to RG104, RG141, RG142; 17 §4.7; archives/jalons/l4f line 08): the
// points of the version in force, as the API serves them and in their order, and one button, « J'ai compris ». It is not
// a consent: no checkbox, no refusal, no way to close it without taking note, so no false choice (RG104). Shown once per
// account and per version; the thread behind it stays where it is. The text is the API's (use-supervision-notice.ts);
// nothing is decided here.
import type { SupervisionNoticeVersion } from "@influx/contracts/conversations";
import { useTranslations } from "next-intl";
import { Button } from "@/components/member/ui/Button";
import { Dialog } from "@/components/member/ui/Dialog";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { noticeViewOf } from "./notice-view";

export function SupervisionNotice({
  version,
  busy,
  failed,
  onAcknowledge,
}: {
  /** The version due, or null: the dialog is then closed. */
  version: SupervisionNoticeVersion | null;
  busy: boolean;
  failed: boolean;
  onAcknowledge: () => void;
}) {
  const t = useTranslations("conversations.notice");
  const view = version === null ? null : noticeViewOf(version.content);
  return (
    <Dialog
      open={version !== null}
      onClose={() => undefined}
      dismissible={false}
      size="wide"
      title={view?.title ?? t("title")}
      data-supervision-notice={version?.label}
      actions={
        <Button
          variant="primary"
          busy={busy}
          busyLabel={t("acknowledging")}
          onClick={onAcknowledge}
          data-supervision-notice-ack=""
        >
          {t("acknowledge")}
        </Button>
      }
    >
      {view === null ? undefined : (
        <div className="flex flex-col gap-3 text-sm text-text-secondary">
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            {view.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ol>
          {failed ? <ErrorNotice>{t("failed")}</ErrorNotice> : null}
        </div>
      )}
    </Dialog>
  );
}
