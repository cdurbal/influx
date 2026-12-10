"use client";

// "Mes données" (docs/mvp/17 §6.3; 05 RG57, RG70; EC-14; D72; E20b E20.6, E20.7): the export is a REQUEST, approved by
// an INFLUXX admin; the screen never says that anything was exported before it was. Once an export is published it is
// downloaded here, after a fresh code for each download, 3 times and 7 days at most. One header for every state, so that
// the focus of arrival stays on its h1; the fresh code is drawn in the section of its gesture. The deletion is the last
// part of the page, a fold closed on arrival whose summary is its title (E20-Q16): the warning, the two lists of the
// same weight (what disappears, what is kept and why), the word to type, then a fresh code `account_deletion` — never
// one click, nothing sent without the word and the code (RUE-S §3). Closing the fold forgets the word and the code.
// A request that left is never undone: an authorised erasure ends on "account deleted" whatever the fold.
import type {
  DataExportStateResponse,
  DataRequest,
  DataRequestType,
} from "@influx/contracts/account";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { CheckLists } from "@/components/member/ui/CheckLists";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { Notice } from "@/components/member/ui/Notice";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { RowList } from "@/components/member/ui/RowList";
import { Section } from "@/components/member/ui/Section";
import { TextField } from "@/components/member/ui/TextField";
import { saveTextFile } from "@/browser/save-file";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ListChecksIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { LEGAL_DOCUMENT_SLUGS } from "@/lib/legal-documents";
import {
  ACCOUNT_SECTION_CLASSES,
  DANGER_FOLD_CLASSES,
  DATA_OPEN_CLASSES,
  DATA_TEXT_CLASSES,
  DELETION_FORM_CLASSES,
  DELETION_NEXT_CLASSES,
  DELETION_NOTE_CLASSES,
  DELETION_PANEL_CLASSES,
  DELETION_WARNING_CLASSES,
  FOLD_TITLE_CLASSES,
  INLINE_LINK_CLASSES,
  REQUEST_ICON_CLASSES,
} from "./account-classes";
import {
  downloadDataExport,
  readDataExport,
  readDataRequests,
  submitDataRequest,
} from "./account-api";
import {
  CONFIRMATION_WORD_MAX_LENGTH,
  continuedSentenceOf,
  formatDate,
  isConfirmationWordTyped,
  openRequestOf,
} from "./account-view";
import type { AccountContext } from "./AccountShell";
import { FreshCode } from "./FreshCode";

/** Which fresh code is on screen, if any: one at a time, in the section of its gesture. */
type Phase =
  | { kind: "overview" }
  | { kind: "exportCode" }
  | { kind: "downloadCode"; exportId: string }
  | { kind: "deletionCode" };

/** What the last gesture led to, said once by the announcer of the page and kept on screen. */
type Outcome =
  | { kind: "received"; request: DataRequest }
  | { kind: "alreadyOpen" }
  | { kind: "unavailable"; type: DataRequestType }
  | { kind: "saved"; name: string }
  | { kind: "exportGone" }
  | { kind: "downloadFailed" }
  | null;

type DataExport = DataExportStateResponse["export"];

/** The mark between the two dates of a request's line: drawn by the code, never part of a text (textes.md). */
const LINE_SEPARATOR = "·";

const PURPOSES = {
  access: "data_export",
  erasure: "account_deletion",
} as const;

export function DataScreen({
  me,
  online,
  accountDeleted,
  notices,
}: AccountContext) {
  const t = useTranslations("account.data");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const announce = useAnnouncer();
  const ids = {
    exportButton: useId(),
    downloadButton: useId(),
    word: useId(),
    next: useId(),
    fold: useId(),
  };
  const [requests, setRequests] = useState<DataRequest[] | null>(null);
  const [dataExport, setDataExport] = useState<DataExport>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: "overview" });
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState("");
  const [wordError, setWordError] = useState(false);
  // Where the focus goes once a fresh code closes: the control that opened it, or the h1 when it is gone.
  const returnTo = useRef<string | null>(null);
  const foldRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    void readDataRequests().then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setRequests(result.data.requests);
      } else {
        setUnreadable(true);
      }
    });
    void readDataExport().then((result) => {
      if (active && result.kind === "ok") {
        setDataExport(result.data.export);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const target = returnTo.current;
    if (target === null || phase.kind !== "overview") {
      return;
    }
    returnTo.current = null;
    (
      document.getElementById(target) ??
      document.querySelector<HTMLElement>("main h1")
    )?.focus();
  }, [phase]);

  /** Closes the code on screen and sends the focus back to where it came from. */
  function closeCode(target: string) {
    returnTo.current = target;
    setPhase({ kind: "overview" });
  }

  function tell(next: Exclude<Outcome, null>) {
    setOutcome(next);
    switch (next.kind) {
      case "received":
        announce(
          t("done.access", { date: formatDate(next.request.dueAt, locale) }),
        );
        return;
      case "alreadyOpen":
        announce(t("done.alreadyOpen"));
        return;
      case "saved":
        announce(t("download.saved", { name: next.name }));
        return;
      default:
        // An error is an alert of its own (ErrorNotice), read when it appears.
        return;
    }
  }

  /** One download, its fresh code just verified (or still fresh): the file saved as received. */
  async function download(exportId: string) {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      const result = await downloadDataExport(exportId);
      if (
        result.kind === "failed" &&
        result.code === "reauthentication_required"
      ) {
        setPhase({ kind: "downloadCode", exportId });
        return;
      }
      closeCode(ids.downloadButton);
      if (result.kind === "ok") {
        const file = result.data.export;
        saveTextFile(file.fileName, file.content);
        tell({ kind: "saved", name: file.fileName });
        setDataExport((current) =>
          current === null
            ? null
            : {
                ...current,
                downloadsLeft: file.downloadsLeft,
                available: file.downloadsLeft > 0,
              },
        );
        return;
      }
      if (
        result.kind === "failed" &&
        (result.code === "export_unavailable" || result.code === "not_found")
      ) {
        tell({ kind: "exportGone" });
        setDataExport((current) =>
          current === null ? null : { ...current, available: false },
        );
        return;
      }
      tell({ kind: "downloadFailed" });
    } finally {
      setBusy(false);
    }
  }

  async function submit(type: DataRequestType) {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      const result = await submitDataRequest(type);
      const data = result.kind === "ok" ? result.data : null;
      if (data?.outcome === "erasure_authorised") {
        // D72: every session is closed and the cookie cleared; the account is erased by the worker. Shown whatever
        // became of the fold meanwhile: a request that left is never undone.
        accountDeleted();
        return;
      }
      if (
        result.kind === "failed" &&
        result.code === "reauthentication_required"
      ) {
        // the proof expired: a new code
        setPhase(
          type === "erasure"
            ? { kind: "deletionCode" }
            : { kind: "exportCode" },
        );
        return;
      }
      closeCode(type === "erasure" ? ids.word : ids.exportButton);
      if (data === null || data.request.type === "erasure") {
        // an erasure is only ever authorised by the member's own code (D72): nothing else to announce
        tell({ kind: "unavailable", type });
        return;
      }
      const { request } = data;
      setRequests([
        request,
        ...(requests ?? []).filter((item) => item.id !== request.id),
      ]);
      tell(
        data.outcome === "received"
          ? { kind: "received", request }
          : { kind: "alreadyOpen" },
      );
    } finally {
      setBusy(false);
    }
  }

  /** 17 §6.3: the word first; a wrong one sends nothing, says so under the field and keeps the focus there. */
  function confirmWord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!online || busy) {
      return;
    }
    if (!isConfirmationWordTyped(typed, t("confirm.word"))) {
      setWordError(true);
      document.getElementById(ids.word)?.focus();
      return;
    }
    setOutcome(null);
    setPhase({ kind: "deletionCode" });
  }

  // Closing the fold is giving up (E20-Q22, RUE-S §3): the word goes, the code is unmounted and its token forgotten.
  // C26 and its backoffice twin stay as they are (RUE-A): the `toggle` of the `details`, which does not bubble, is
  // heard on its way down, at the section that holds it.
  useEffect(() => {
    const part = foldRef.current;
    if (part === null) {
      return undefined;
    }
    const closed = (event: Event) => {
      if (!(event.target instanceof HTMLDetailsElement) || event.target.open) {
        return;
      }
      setTyped("");
      setWordError(false);
      setOutcome((current) =>
        current?.kind === "unavailable" && current.type === "erasure"
          ? null
          : current,
      );
      setPhase((current) =>
        current.kind === "deletionCode" ? { kind: "overview" } : current,
      );
    };
    part.addEventListener("toggle", closed, true);
    return () => part.removeEventListener("toggle", closed, true);
  }, []);

  const openAccess = openRequestOf(requests ?? [], "access");
  const openErasure = openRequestOf(requests ?? [], "erasure");
  const exportReady = dataExport !== null && dataExport.available;
  const word = t("confirm.word");
  const privacyHref = `/${LEGAL_DOCUMENT_SLUGS.privacy_policy[locale]}`;

  return (
    <>
      <PageHeader titleSize="section" title={t("title")} lead={t("lead")} />
      {notices}
      {outcome?.kind === "received" ? (
        <Notice tone="success" announce={false}>
          {t("done.access", {
            date: formatDate(outcome.request.dueAt, locale),
          })}
        </Notice>
      ) : null}
      {outcome?.kind === "alreadyOpen" ? (
        <Notice tone="info" announce={false}>
          {t("done.alreadyOpen")}
        </Notice>
      ) : null}
      {outcome?.kind === "unavailable" && outcome.type === "access" ? (
        <ErrorNotice>{t("unavailable")}</ErrorNotice>
      ) : null}
      {outcome?.kind === "saved" ? (
        <Notice tone="success" announce={false}>
          {t("download.saved", { name: outcome.name })}
        </Notice>
      ) : null}
      {outcome?.kind === "exportGone" ? (
        <ErrorNotice>{t("download.gone")}</ErrorNotice>
      ) : null}
      {outcome?.kind === "downloadFailed" ? (
        <ErrorNotice>{t("download.failed")}</ErrorNotice>
      ) : null}
      {unreadable ? <ErrorNotice>{tAccount("unavailable")}</ErrorNotice> : null}
      {exportReady ? (
        <Section
          variant="account"
          title={t("download.title")}
          className={ACCOUNT_SECTION_CLASSES}
        >
          <p className={DATA_TEXT_CLASSES}>
            {t("download.text", {
              date: formatDate(dataExport.expiresAt, locale),
              count: dataExport.downloadsLeft,
            })}{" "}
            {t("download.how")}
          </p>
          {phase.kind === "downloadCode" ? (
            <FreshCode
              purpose="data_export"
              gesture="download"
              email={me.email}
              online={online}
              onVerified={() => void download(phase.exportId)}
              onCancel={() => closeCode(ids.downloadButton)}
            />
          ) : (
            <Button
              id={ids.downloadButton}
              variant="secondary"
              aria-disabled={!online || busy ? true : undefined}
              className="self-start"
              onClick={() => {
                setOutcome(null);
                setPhase({ kind: "downloadCode", exportId: dataExport.id });
              }}
            >
              {t("download.action")}
            </Button>
          )}
        </Section>
      ) : null}
      {requests !== null && requests.length > 0 ? (
        <Section
          variant="account"
          title={t("requests.title")}
          className={ACCOUNT_SECTION_CLASSES}
        >
          <RowList
            variant="sessions"
            label={t("requests.title")}
            items={requests.map((request) => ({
              id: request.id,
              title: t("requests.line", {
                type: t(`requests.type.${request.type}`),
                status: t(`requests.status.${request.status}`),
              }),
              sub: (
                <>
                  {t("requests.receivedAt", {
                    date: formatDate(request.receivedAt, locale),
                  })}
                  <span aria-hidden="true"> {LINE_SEPARATOR} </span>
                  {continuedSentenceOf(
                    request.completedAt !== null
                      ? t("requests.completedAt", {
                          date: formatDate(request.completedAt, locale),
                        })
                      : t("requests.dueAt", {
                          date: formatDate(request.dueAt, locale),
                        }),
                    locale,
                  )}
                </>
              ),
              media: (
                <ListChecksIcon
                  aria-hidden="true"
                  className={REQUEST_ICON_CLASSES}
                />
              ),
            }))}
          />
        </Section>
      ) : null}
      <Section
        variant="account"
        title={t("export.title")}
        className={ACCOUNT_SECTION_CLASSES}
      >
        <p className={DATA_TEXT_CLASSES}>
          {t("export.text")} {t("export.how")}
        </p>
        {openAccess !== null ? (
          <p className={DATA_OPEN_CLASSES}>{t("export.open")}</p>
        ) : phase.kind === "exportCode" ? (
          <FreshCode
            purpose={PURPOSES.access}
            gesture="export"
            email={me.email}
            online={online}
            onVerified={() => void submit("access")}
            onCancel={() => closeCode(ids.exportButton)}
          />
        ) : (
          <Button
            id={ids.exportButton}
            variant="secondary"
            aria-disabled={!online ? true : undefined}
            className="self-start"
            onClick={() => {
              setOutcome(null);
              setPhase({ kind: "exportCode" });
            }}
          >
            {t("export.action")}
          </Button>
        )}
      </Section>
      {/* E20-Q16: the deletion is a part of the page with its h2, read and not seen as E20.5-S02's (EC-09-2). */}
      <section ref={foldRef} aria-labelledby={ids.fold}>
        <h2 id={ids.fold} className={FOLD_TITLE_CLASSES}>
          {t("danger.deleteTitle")}
        </h2>
        <Disclosure
          variant="danger"
          summary={t("danger.deleteTitle")}
          className={DANGER_FOLD_CLASSES}
        >
          <div className={DELETION_PANEL_CLASSES}>
            <p className={DELETION_WARNING_CLASSES}>
              {t.rich("danger.warning", {
                strong: (chunks) => <strong>{chunks}</strong>,
              })}
              {exportReady || openAccess !== null ? (
                <> {t("danger.exportFirst")}</>
              ) : null}
            </p>
            <CheckLists
              columns={[
                {
                  title: t("confirm.goneTitle"),
                  tone: "plain",
                  items: [
                    t("confirm.gone.details"),
                    t("confirm.gone.crm"),
                    t("confirm.gone.access"),
                  ],
                },
                {
                  title: t("confirm.keptTitle"),
                  tone: "plain",
                  items: [
                    t("confirm.kept.emails"),
                    t("confirm.kept.journal"),
                    t("confirm.kept.terms"),
                  ],
                },
              ]}
            />
            <p className={DELETION_NOTE_CLASSES}>
              {t("confirm.durations")}{" "}
              <Link href={privacyHref} className={INLINE_LINK_CLASSES}>
                {t("confirm.durationsLink")}
              </Link>
            </p>
            <p className={DELETION_NOTE_CLASSES}>{t("confirm.newAccount")}</p>
            {openErasure !== null ? (
              <p className={DATA_OPEN_CLASSES}>{t("delete.open")}</p>
            ) : phase.kind === "deletionCode" ? (
              <FreshCode
                purpose={PURPOSES.erasure}
                gesture="deletion"
                email={me.email}
                online={online}
                onVerified={() => void submit("erasure")}
                onCancel={() => {
                  setTyped("");
                  closeCode(ids.word);
                }}
              />
            ) : (
              <form
                noValidate
                onSubmit={confirmWord}
                className={DELETION_FORM_CLASSES}
              >
                <TextField
                  id={ids.word}
                  name="confirmationWord"
                  width="xs"
                  autoCapitalize="characters"
                  maxLength={CONFIRMATION_WORD_MAX_LENGTH}
                  label={t("confirm.wordLabel", { word })}
                  value={typed}
                  error={wordError ? t("confirm.wordError", { word }) : null}
                  onChange={(value) => {
                    setTyped(value);
                    setWordError(false); // E20.7-S05: the message goes at the first keystroke
                  }}
                  className="w-full"
                />
                <Button
                  type="submit"
                  variant="danger"
                  aria-describedby={ids.next}
                  aria-disabled={!online ? true : undefined}
                >
                  {t("confirm.submit")}
                </Button>
                <p id={ids.next} className={DELETION_NEXT_CLASSES}>
                  {t("confirm.next")}
                </p>
              </form>
            )}
            {outcome?.kind === "unavailable" && outcome.type === "erasure" ? (
              <ErrorNotice>{t("unavailable")}</ErrorNotice>
            ) : null}
          </div>
        </Disclosure>
      </section>
    </>
  );
}
