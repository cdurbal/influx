"use client";

// The one frame of the decision screens of the nine queues (docs/mvp/08 RG77, RG78, RG98; 15 RG27 C1 to C8;
// 17b §2.4 to §2.6; jalons/l2f, commit 19; RUJ-X1, jalons/ruj/modele-archi.md §4; RUJ-05, E05, modele-ux.md §4):
// the title and its actions, the line of facts, the logged opening, the claim in a sentence, the reminder before
// it falls, the lifting of a claim by an administrator, the confirmation before the typed work is dropped, the
// decision said where it was made with the next entry offered (never opened without the agent's gesture), and
// the keys declared to the one list of the shell. What is inside (the dossier, and the decisions in the dossier
// or in the column) is the screen's own; the words of its family come with the cycle (`ClaimedRules`). It only
// draws: the state and the calls are `use-claimed-entry.ts`.
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { useMountHold } from "@/lib/small-window";
import { messages } from "@/messages/fr";
import { CODE_TEXT_CLASSES, HELP_CLASSES, TITLE_CLASSES } from "./auth-classes";
import {
  SECTION_CLASSES,
  SECTION_TITLE,
  SMALL_SECONDARY_CLASSES,
} from "./bo-classes";
import { useScreenKeys } from "./BoShortcuts";
import type { ClaimHolding, ClaimedMode, HeadFact } from "./claimed-entry-view";
import { ErrorNotice } from "./ErrorNotice";
import { dueWords } from "./queue-view-model";
import { ExpiryBanner, ForceReleasePanel, StatusBanner } from "./ReviewBanners";
import { useMe, usePageCrumb } from "./Shell";
import { buttonClasses } from "./ui/button-classes";
import { cn } from "./ui/class-names";
import {
  DECISION_FACT_LINE_CLASSES,
  DECISION_FLAG_CLASSES,
  DECISION_OVERDUE_CLASSES,
} from "./ui/decision-layout-classes";
import { DecisionLayout, DecisionPanel } from "./ui/DecisionLayout";
import { ChevronRightIcon, FlagIcon } from "./ui/icons";
import { IdentifiedMark } from "./ui/IdentifiedView";
import { Notice } from "./ui/Notice";
import type { ClaimedDone, useClaimedEntry } from "./use-claimed-entry";
import type { Draft, FieldName } from "./verification-decision-view";
import { VerificationReleasePanel } from "./VerificationReleasePanel";

const t = messages.claimedReview;

/** The key of « Rendre la main », shown beside its words (E05.1-S03). */
const RELEASE_KEY = "l";

/** What `useClaimedEntry` returns, for the screen that draws it. */
export type ClaimedController<
  View extends ClaimHolding,
  Decision extends string,
  D = Draft,
  Field extends string = FieldName,
> = ReturnType<typeof useClaimedEntry<View, Decision, D, Field>>;

/**
 * The keys of a screen: the rows it declares to the list of the shell (B §1: one list, one dialog) and the
 * reminder of the column, a sentence (`keys`) or, drawn as keys, `line` (E05.1-S31).
 */
export type ShortcutRows = {
  keys: string;
  rows: readonly (readonly [string | readonly string[], string])[];
  line?: readonly (readonly [string, string])[];
};

/** The reminder of the keys at the foot of the column, 12 px; gone once decided. */
function KeysLine({ words }: { words: ShortcutRows }) {
  if (words.line === undefined) {
    return <p className={HELP_CLASSES}>{words.keys}</p>;
  }
  return (
    <p
      data-keys-line=""
      className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-secondary"
    >
      {words.line.map(([key, meaning]) => (
        <span key={key}>
          <kbd className={CODE_TEXT_CLASSES}>{key}</kbd> {meaning}
        </span>
      ))}
    </p>
  );
}

/** The line of facts of a family that composes it (E05.1-S05): the lateness a flag and words, once. */
function FactLine({ facts }: { facts: readonly HeadFact[] }) {
  return (
    <p data-decision-facts="" className={DECISION_FACT_LINE_CLASSES}>
      {facts.map((fact) =>
        fact.late === true ? (
          <span key={fact.text} className={DECISION_OVERDUE_CLASSES}>
            <FlagIcon aria-hidden="true" className={DECISION_FLAG_CLASSES} />
            {fact.text}
          </span>
        ) : (
          <span key={fact.text}>{fact.text}</span>
        ),
      )}
    </p>
  );
}

/**
 * What a decision left (E05.1-S39, S40; E05-Q02): the notice, « Entrée suivante : … » that only a click opens (a
 * link, never preloaded: RUJ-T3), focused, then the way back; the last entry of a queue says so.
 */
function DonePanel({ done, list }: { done: ClaimedDone; list: string }) {
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    first.current?.focus();
  }, []);
  const label =
    done.next === null
      ? null
      : done.next.label == null || done.next.label.trim() === ""
        ? null
        : done.next.label;
  return (
    <div data-decision-done="" className="flex flex-col gap-3">
      <Notice tone="success">
        {done.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
        {done.next === null || label === null ? null : (
          <span className="sr-only">{t.done.nextAnnounce(label)}</span>
        )}
      </Notice>
      {done.next === null ? (
        <p className={HELP_CLASSES}>{t.done.last}</p>
      ) : (
        <Link
          ref={first}
          href={`${list}/${done.next.entryId}`}
          prefetch={false}
          className={cn(buttonClasses("primary"), "w-full")}
        >
          {label === null ? t.done.nextUnnamed : t.done.next(label)}
        </Link>
      )}
      <Link
        ref={done.next === null ? first : undefined}
        href={list}
        prefetch={false}
        className="inline-flex min-h-(--size-touch-target) items-center gap-1 self-start font-display text-sm font-action-secondary text-text-primary underline underline-offset-(--offset-link)"
      >
        {t.done.back}
        <ChevronRightIcon
          aria-hidden="true"
          className="size-(--size-icon-sm) shrink-0"
        />
      </Link>
    </div>
  );
}

export function ClaimedEntryFrame<
  View extends ClaimHolding,
  Decision extends string,
  D,
  Field extends string,
>({
  entry,
  list,
  heading,
  titleOf,
  subtitleOf,
  shortcuts,
  notices,
  column,
  recordOf,
  logged = true,
  children,
}: {
  entry: ClaimedController<View, Decision, D, Field>;
  /** The address of the queue's list: the way back. */
  list: string;
  /** The title of the queue, over the states that have no entry to name yet. */
  heading: string;
  /** The name the API serves for the entry: the title and the last step of the breadcrumb (B §1). */
  titleOf: (view: View) => string;
  subtitleOf: (view: View) => string;
  shortcuts: ShortcutRows;
  /** The banners of the screen's own under the claim's (queue 1: what moved since the reading). */
  notices?: ReactNode;
  /**
   * RUJ-05 (E05.1-S27 to S38; modele-archi.md §4): the decisions in the column, under its h2 « Décision », when the
   * screen carries them there, with its own confirmation before typed work is dropped (E05.1-S38) and, closed, how
   * the entry ended; « Aller à la décision » then leads to them below 1 024 px.
   */
  column?: (view: View, mode: ClaimedMode) => ReactNode;
  /** The record of the account behind the entry (E05.1-S04): a logged read, said before the click. */
  recordOf?: (view: View) => string | null;
  /** The logged line of the head; false where a hat of C62 says the read (modele-ux.md §4). */
  logged?: boolean;
  children: (view: View, mode: ClaimedMode) => ReactNode;
}) {
  const me = useMe();
  const { screen, panel, problem, busy, rules } = entry;
  const ready = screen.kind === "ready" ? screen.view : null;
  const named = ready === null ? null : titleOf(ready);
  usePageCrumb(named === null ? null : named.trim() === "" ? t.unnamed : named);
  useScreenKeys({ title: t.shortcuts.title, rows: shortcuts.rows });
  // RU-20: a page that holds a claim stays mounted, hidden, in a window that gets too small.
  useMountHold(
    entry.done === null &&
      screen.kind === "ready" &&
      rules.modeOf(screen.view) === "deciding",
  );

  if (screen.kind === "loading") {
    return (
      <>
        <h1 className={TITLE_CLASSES}>{heading}</h1>
        <p role="status" className={HELP_CLASSES}>
          {rules.words.loading}
        </p>
      </>
    );
  }

  if (screen.kind === "failed") {
    return (
      <>
        <h1 className={TITLE_CLASSES}>{heading}</h1>
        <ErrorNotice>{screen.text}</ErrorNotice>
        <div className="flex flex-wrap gap-3">
          {screen.retry ? (
            <button
              type="button"
              onClick={entry.retryOpening}
              className={SMALL_SECONDARY_CLASSES}
            >
              {messages.common.retry}
            </button>
          ) : null}
          <Link href={list} className={SMALL_SECONDARY_CLASSES}>
            {t.back}
          </Link>
        </div>
      </>
    );
  }

  const { view, offsetMs, notice } = screen;
  const done = entry.done;
  const mode: ClaimedMode = done === null ? rules.modeOf(view) : "decided";
  const facts = rules.factsOf?.(view) ?? null;
  // a family that composes its facts carries the claim and the lateness in the head (B §4)
  const claim = facts === null ? rules.claimBanner(view) : null;
  const overdue = facts === null ? rules.overdueBanner(view) : null;
  const lifted = rules.forcedNotice(view);
  const expiry = rules.expiryOf(view, entry.now, offsetMs);
  const due =
    facts === null && rules.isPending(view)
      ? dueWords(view.entry, view.asOf)
      : null;
  const busyNow = busy !== null;
  const record = recordOf?.(view) ?? null;
  const title = titleOf(view);

  const state =
    done === null ? (
      <>
        {claim === null ? null : <StatusBanner banner={claim} />}
        {overdue === null ? null : <StatusBanner banner={overdue} />}
        {facts !== null && mode === "readOnly" ? (
          <Notice tone="info">{messages.queueReview.banner.readOnly}</Notice>
        ) : null}
        {lifted === null ? null : (
          <StatusBanner banner={{ tone: "info", lines: [lifted] }} />
        )}
        {expiry.kind === "soon" || expiry.kind === "expired" ? (
          <ExpiryBanner
            kind={expiry.kind}
            minutes={expiry.kind === "soon" ? expiry.minutes : 0}
            busy={busyNow}
            onExtend={() => entry.extend(view)}
            onResume={() => entry.resume(view)}
          />
        ) : null}
        {notice === null ? null : (
          <StatusBanner banner={{ tone: "info", lines: [notice] }} />
        )}
        {notices}
      </>
    ) : null;

  // the frame's own confirmation of giving back, for a screen whose decisions are in the dossier
  const releasing =
    column === undefined && panel === "release" && mode === "deciding";

  return (
    <DecisionLayout
      title={title.trim() === "" ? t.unnamed : title}
      markLabel={messages.queueReview.parenthesized(
        messages.queueReview.markerLabel,
      )}
      subtitle={subtitleOf(view)}
      facts={facts === null ? undefined : <FactLine facts={facts} />}
      due={due}
      separator={messages.queueReview.separator}
      logged={logged ? rules.loggedLine(view, me.email) : undefined}
      skipLabel={
        column !== undefined && done === null && mode === "deciding"
          ? messages.queueReview.skip
          : undefined
      }
      panelLabelledBy={column === undefined ? undefined : "decision-title"}
      actions={
        <>
          {mode === "deciding" ? (
            <button
              type="button"
              aria-keyshortcuts="l"
              aria-disabled={busyNow || undefined}
              onClick={() => {
                if (!busyNow) {
                  entry.askRelease(view);
                }
              }}
              className={SMALL_SECONDARY_CLASSES}
            >
              {rules.words.release}
              <kbd aria-hidden="true" className={cn(CODE_TEXT_CLASSES, "ml-2")}>
                {RELEASE_KEY}
              </kbd>
            </button>
          ) : null}
          {mode === "readOnly" && me.role === "admin" && entry.canForce ? (
            <button
              type="button"
              aria-expanded={panel === "force"}
              onClick={() => entry.setPanel(panel === "force" ? null : "force")}
              className={SMALL_SECONDARY_CLASSES}
            >
              {messages.queueReview.force.button}
            </button>
          ) : null}
          {record === null ? null : (
            <Link
              href={record}
              prefetch={false}
              title={`${messages.queueReview.record} : ${messages.queueReview.recordMark}`}
              className={SMALL_SECONDARY_CLASSES}
            >
              {messages.queueReview.record}
              <IdentifiedMark
                label={messages.queueReview.parenthesized(
                  messages.queueReview.recordMark,
                )}
              />
            </Link>
          )}
        </>
      }
      panel={
        <DecisionPanel
          state={
            <>
              {column === undefined ? null : (
                <h2 id="decision-title" className={SECTION_TITLE}>
                  {messages.queueReview.sections.decision}
                </h2>
              )}
              {state}
            </>
          }
          exit={
            done !== null ? (
              <DonePanel done={done} list={list} />
            ) : (
              <>
                {panel === "force" && mode === "readOnly" ? (
                  <ForceReleasePanel
                    reason={entry.forceReason}
                    problem={problem?.text ?? null}
                    busy={busy === "force"}
                    onReason={entry.setForceReason}
                    onConfirm={() => entry.forceRelease(view)}
                    onCancel={() => entry.setPanel(null)}
                  />
                ) : null}
                {releasing ? (
                  <VerificationReleasePanel
                    busy={busy === "release"}
                    onConfirm={() => entry.release(view)}
                    onKeep={() => entry.setPanel(null)}
                  />
                ) : null}
              </>
            )
          }
          actions={
            done === null && mode !== "readOnly" && column !== undefined
              ? column(view, mode)
              : null
          }
          readOnly={
            done === null && mode === "readOnly" ? (
              column === undefined ? (
                <section
                  aria-labelledby="claimed-readonly"
                  className={SECTION_CLASSES}
                >
                  <h2 id="claimed-readonly" className={SECTION_TITLE}>
                    {messages.queueReview.sections.decision}
                  </h2>
                  <p className="text-sm text-text-primary">
                    {rules.words.readOnly}
                  </p>
                </section>
              ) : (
                <p className="text-sm text-text-primary">
                  {rules.words.readOnly}
                </p>
              )
            ) : null
          }
          problem={
            done === null &&
            problem !== null &&
            mode !== "deciding" &&
            panel !== "force" ? (
              <ErrorNotice>{problem.text}</ErrorNotice>
            ) : null
          }
          shortcuts={
            done === null && (column === undefined || mode === "deciding") ? (
              <KeysLine words={shortcuts} />
            ) : null
          }
        />
      }
      dossier={children(view, mode)}
    />
  );
}
