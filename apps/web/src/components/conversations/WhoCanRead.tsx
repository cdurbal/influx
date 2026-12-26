"use client";

// « Qui peut lire ? » (docs/mvp/12 RG31, RG102, RG141, RG142, D112; 17 §4.7; archives/jalons/l4f line 08): the dialog the banner
// of the space opens. In « À trois » it speaks of the supervision (the five points of RG103); in the aparté, of the
// readers of that space and of the rule of RG122 seen from the reader's side. It never says that the other party may
// write to INFLUXX in private (D112), and "private" only ever means not visible to the other party (RG142).
import { useTranslations } from "next-intl";
import { Button } from "@/components/member/ui/Button";
import { Dialog } from "@/components/member/ui/Dialog";
import type { ConversationSpace } from "./conversations-view";

const COMMON_POINTS = ["one", "two", "three", "four", "five"] as const;
const PRIVATE_POINTS = ["one", "two", "three", "four"] as const;

export function WhoCanRead({
  space,
  other,
  open,
  onClose,
}: {
  space: ConversationSpace;
  other: string;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("conversations.thread");
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="wide"
      title={t(space === "common" ? "who.titleCommon" : "who.titlePrivate")}
      data-thread-who-dialog={space}
      actions={
        <Button variant="secondary" onClick={onClose} data-thread-who-close="">
          {t("who.close")}
        </Button>
      }
    >
      <div
        className="flex flex-col gap-2 text-sm text-text-secondary"
        data-thread-who={space}
      >
        {space === "common" ? (
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            {COMMON_POINTS.map((n) => (
              <li key={n}>{t(`supervision.points.${n}`)}</li>
            ))}
          </ol>
        ) : (
          <ul className="flex list-disc flex-col gap-2 pl-5">
            {PRIVATE_POINTS.map((n) => (
              <li key={n}>{t(`privateBanner.points.${n}`, { other })}</li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
