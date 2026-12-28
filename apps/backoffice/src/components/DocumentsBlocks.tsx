"use client";

// The dossier of a document of queue 11, block by block in the order of the frame (docs/mvp/12 RG65 to RG75; 15 C1,
// RG36; 17b §2.4 to §2.8; jalons/l4i/modele.md §5, §8; L4I-06): the document (label, precision of the depositor, side,
// original name of the file, size, dimensions, dates, state of the thread), the image once the document is in the
// agent's charge (every read is journaled by the door, RG75), the way to the thread, and what each side learns. The
// original name of the file is the agent's alone (RG69): it is written here and in no list. The comment is a text node
// in a frame of its own, `dir="auto"`, every line break kept, long words broken, never cut. No account, e-mail nor
// phone (D46), no amount (D48, D78).
import Link from "next/link";
import { useEffect, useState } from "react";
import { messages } from "@/messages/fr";
import { DOCUMENT_LARGE_CLASSES } from "./agent-conversations-classes";
import { bytesOfBase64, labelWords } from "./agent-document-view";
import { cn, HELP_CLASSES } from "./auth-classes";
import { readAgentDocumentImage } from "./backoffice-api";
import { LINK_CLASSES } from "./bo-classes";
import { claimedModeOf } from "./claimed-entry-view";
import {
  closedWordsOf,
  depositorWords,
  dimensionsWords,
  referenceWords,
  sizeWords,
  threadAddressOf,
  threadStateWords,
  type DocumentView,
} from "./documents-view";
import { ClosedSummary } from "./DossierParts";
import { ErrorNotice } from "./ErrorNotice";
import { plainText } from "./team-selection-view";
import { ActionLink } from "./ui/ActionLink";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";
import { formatDateTime } from "./view-model";

const t = messages.documentsReview;

const COMMENT_CLASSES = cn(
  "rounded-md border-(length:--border-width-thin) border-border-default bg-surface-page p-3",
  "text-sm break-words whitespace-pre-wrap text-text-primary",
);

/** « Document »: what is deposited and by which side; the way to the thread, whose read is journaled. */
export function DocumentSection({ view }: { view: DocumentView }) {
  const { document } = view;
  if (document === null) {
    return (
      <Section
        variant="bo"
        title={t.sections.document}
        data-review-block="document"
      >
        <p data-document-gone="" className="text-sm text-text-primary">
          {closedWordsOf(view)}
        </p>
      </Section>
    );
  }
  return (
    <Section
      variant="bo"
      title={t.sections.document}
      data-review-block="document"
    >
      <PropertyList
        items={[
          { label: t.reference, value: referenceWords(document) },
          { label: t.label, value: labelWords(document.label) },
          { label: t.depositor, value: depositorWords(document.uploaderRole) },
          {
            label: t.fileName,
            value:
              document.originalFilename === null
                ? t.fileNameNone
                : plainText(document.originalFilename),
          },
          { label: t.size, value: sizeWords(document.byteSize) },
          { label: t.dimensions, value: dimensionsWords(document) },
          { label: t.depositedAt, value: formatDateTime(document.depositedAt) },
          { label: t.deadline, value: formatDateTime(document.reviewDueAt) },
          { label: t.threadState, value: threadStateWords(document) },
        ]}
      />
      {document.comment === null ? (
        <p className="text-sm text-text-primary">{t.commentNone}</p>
      ) : (
        <p data-document-comment dir="auto" className={COMMENT_CLASSES}>
          {plainText(document.comment)}
        </p>
      )}
      <p className="text-sm">
        <Link
          href={threadAddressOf(document)}
          data-document-thread=""
          className={LINK_CLASSES}
        >
          {t.openThread}
        </Link>
      </p>
      <p className={HELP_CLASSES}>{t.openThreadHelp}</p>
    </Section>
  );
}

type ImageRead =
  { phase: "loading" } | { phase: "failed" } | { phase: "ready"; src: string };

/**
 * « Image »: read once the document is in the caller's charge (the door writes the line of the read first, RG75), kept
 * for the screen once read. Another's claim or a decided document read nothing.
 */
export function ImageSection({ view }: { view: DocumentView }) {
  const { document } = view;
  const reading =
    document !== null &&
    claimedModeOf(view) === "deciding" &&
    view.entry.claim.heldByCaller;
  const documentId = document?.documentId ?? null;
  const [read, setRead] = useState<{ id: string; image: ImageRead } | null>(
    null,
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!reading || documentId === null) {
      return;
    }
    let live = true;
    let url: string | null = null;
    void readAgentDocumentImage(documentId, null).then((result) => {
      if (!live) {
        return;
      }
      if (result.kind === "ok") {
        // a blob address: the CSP of the backoffice allows `blob:`, never `data:`
        url = URL.createObjectURL(
          new Blob([bytesOfBase64(result.data.data)], {
            type: result.data.contentType,
          }),
        );
      }
      setRead({
        id: documentId,
        image:
          url !== null ? { phase: "ready", src: url } : { phase: "failed" },
      });
    });
    return () => {
      live = false;
      if (url !== null) {
        URL.revokeObjectURL(url);
      }
    };
  }, [reading, documentId, attempt]);
  const image: ImageRead =
    read !== null && read.id === documentId ? read.image : { phase: "loading" };
  return (
    <Section variant="bo" title={t.sections.image} data-review-block="image">
      {document === null ? null : image.phase === "ready" ? (
        // eslint-disable-next-line @next/next/no-img-element -- a blob address made from the bytes read at the door
        <img
          src={image.src}
          alt={t.imageAlt(labelWords(document.label))}
          width={document.width}
          height={document.height}
          data-document-image=""
          className={DOCUMENT_LARGE_CLASSES}
        />
      ) : !reading ? (
        <p className={HELP_CLASSES}>{t.imageHelp}</p>
      ) : image.phase === "failed" ? (
        <>
          <ErrorNotice>{t.imageFailed}</ErrorNotice>
          <div>
            <ActionLink
              onClick={() => {
                setRead(null);
                setAttempt((count) => count + 1);
              }}
            >
              {t.imageRetry}
            </ActionLink>
          </div>
        </>
      ) : (
        <p data-document-image-loading="" className="text-sm">
          {t.imageLoading}
        </p>
      )}
    </Section>
  );
}

/** « Ce que chacun apprend »: the other party reads the document on a transmission, the depositor the reason on a refusal. */
export function EffectsSection() {
  return (
    <Section
      variant="bo"
      title={t.sections.effects}
      data-review-block="effects"
    >
      <ul className="flex flex-col gap-1 text-sm text-text-primary">
        <li>{t.effectsApproved}</li>
        <li>{t.effectsRejected}</li>
      </ul>
    </Section>
  );
}

/** How a decided document ended, in the column: said once the opening reads it closed; never an account. */
export function DecidedBlock({ view }: { view: DocumentView }) {
  return (
    <div data-document-decided="">
      <ClosedSummary
        lines={[closedWordsOf(view)]}
        message={null}
        comment={null}
      />
    </div>
  );
}
