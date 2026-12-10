"use client";

// The private selection of a profile (E02b.1-S35 to S42; docs/mvp/10 RG51, RG55, RG61; D45, D48, D78; jalons/ruh line
// 05, A §1, B Q6, Q8, S §4): the box beside the reading from 1 024 px (C39) and, below, the block that ends the column
// and the bar fixed over the bottom bar. The box: the availability served, « Ma sélection privée » and its sentence,
// the choice of the list or the making of a new one (S37), the add button (S38), where the creator is (S39), the
// sentence of the costs (S40) and the request to the INFLUXX team (S41, permanent). Two actions only (RG55); nothing
// reaches the creator (RG51); no amount, no rate, no name of an agent (S40, D95 (2)). Nothing is decided here: the
// gestures are `useSelectionToggle` and `useShortlists`, the base holds the lists and their bounds.
import { useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Button } from "@/components/member/ui/Button";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { Notice } from "@/components/member/ui/Notice";
import { Section } from "@/components/member/ui/Section";
import { TextField } from "@/components/member/ui/TextField";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import {
  MEMBER_FIELD_LABEL_CLASSES,
  memberControlClasses,
} from "@/components/member/ui/field-classes";
import { cn } from "@/components/ui/class-names";
import {
  CalendarCheckIcon,
  CircleCheckIcon,
  HeartIcon,
  SparklesIcon,
} from "@/components/ui/icons";
import {
  PROFILE_AVAILABILITY_CLASSES,
  PROFILE_AVAILABILITY_ICON_CLASSES,
  PROFILE_BOX_HEAD_CLASSES,
  PROFILE_END_CLASSES,
  PROFILE_HEART_CLASSES,
  PROFILE_HEART_HELD_CLASSES,
  PROFILE_IN_LIST_CLASSES,
  PROFILE_IN_LIST_ICON_CLASSES,
  PROFILE_PICKER_ACTIONS_CLASSES,
  PROFILE_PICKER_CLASSES,
  PROFILE_PICKER_FIELD_CLASSES,
  PROFILE_RULE_CLASSES,
} from "./creator-search-classes";
import {
  elsewhereListOf,
  nameProblemOf,
  SHORTLIST_NAME_MAX,
  type SelectionFailure,
} from "./shortlists-view";
import type { SelectionControl, SelectionToggle } from "./use-selection-toggle";
import type { Selection } from "./use-shortlists";

/** The value of the option « Nouvelle sélection… »: never an id of a list (the ids are UUIDs). */
const NEW_LIST = "new";

/** What the box and the block below 1 024 px are given: the lists, the gesture, the way to the request. */
export type ProfileSelectionProps = {
  alias: string;
  selection: Selection;
  toggle: SelectionToggle;
  /** S35: the availability served, already in words; null without one. */
  availability: string | null;
  /** The address of the request (S41), its locale written: the criteria, the campaign and the `list` of the address. */
  requestHref: string;
  /** Another list chosen or a new one made: the address takes its `list`, the profile is not read again (A §1). */
  onChoose: (listId: string) => void;
};

/** The heart of a button of the selection, filled once the creator is in the active list. */
export function SelectionHeart({ held }: { held: boolean }) {
  return (
    <HeartIcon
      aria-hidden="true"
      className={cn(PROFILE_HEART_CLASSES, held && PROFILE_HEART_HELD_CLASSES)}
    />
  );
}

/** A refusal of a gesture, under the control that was pressed (C19, B §1); the region has said it already. */
export function SelectionRefusal({
  id,
  toggle,
  from,
}: {
  id: string;
  toggle: SelectionToggle;
  from: SelectionControl;
}) {
  const t = useTranslations("creatorSearch");
  const { refusal } = toggle;
  if (refusal === null || refusal.from !== from) {
    return null;
  }
  return (
    <FieldMessage kind="error" id={id} data-selection-failure={refusal.failure}>
      {t(`shortlist.refusal.${refusal.failure}`)}
    </FieldMessage>
  );
}

/** The id a button points to by `aria-describedby` while its refusal is shown. */
export function refusalIdOf(
  toggle: SelectionToggle,
  from: SelectionControl,
  id: string,
): string | undefined {
  return toggle.refusal?.from === from ? id : undefined;
}

/** S35 to S41, from 1 024 px: the content of the sticky box (C39). */
export function ProfileSelectionBox(props: ProfileSelectionProps) {
  const t = useTranslations("creatorSearch");
  const { alias, selection, toggle, availability } = props;
  const refusalId = useId();
  return (
    <>
      {availability === null ? null : (
        <p data-availability="" className={PROFILE_AVAILABILITY_CLASSES}>
          <CalendarCheckIcon
            aria-hidden="true"
            className={PROFILE_AVAILABILITY_ICON_CLASSES}
          />
          {availability}
        </p>
      )}
      <div className={PROFILE_BOX_HEAD_CLASSES}>
        <p className={CARD_TITLE}>{t("profile.selection.title")}</p>
        <p className="text-sm text-text-secondary">
          {t("profile.selection.private")}
        </p>
      </div>
      <SelectionState selection={selection} />
      <ListPicker {...props} />
      <Button
        variant={toggle.held ? "secondary" : "primary"}
        block
        pressed={toggle.held}
        aria-disabled={toggle.busy || toggle.waiting}
        aria-describedby={refusalIdOf(toggle, "box", refusalId)}
        icon={<SelectionHeart held={toggle.held} />}
        data-add-to-selection={alias}
        data-held={toggle.held ? "yes" : "no"}
        onClick={() => void toggle.press("box")}
      >
        {toggle.held ? t("shortlist.remove") : t("shortlist.add")}
      </Button>
      <SelectionRefusal id={refusalId} toggle={toggle} from="box" />
      <InList selection={selection} toggle={toggle} />
      <div aria-hidden="true" className={PROFILE_RULE_CLASSES} />
      <Costs {...props} />
    </>
  );
}

/**
 * Below 1 024 px the box is away: the block « Ma sélection privée » ends the column with the choice of the list, the
 * sentence of the costs and the request (B Q8); the add button is the bar's (S42). One of the two per width (CSS).
 */
export function ProfileSelectionEnd(props: ProfileSelectionProps) {
  const t = useTranslations("creatorSearch");
  const { selection, toggle } = props;
  return (
    <Section
      variant="reading"
      title={t("profile.selection.title")}
      description={t("profile.selection.private")}
      data-selection-end=""
      className={PROFILE_END_CLASSES}
    >
      <SelectionState selection={selection} />
      <ListPicker {...props} />
      <InList selection={selection} toggle={toggle} />
      <Costs {...props} />
    </Section>
  );
}

/** The lists could not be read: said, with « Recharger » (E02b §5, « Sélections en échec »). */
function SelectionState({ selection }: { selection: Selection }) {
  const t = useTranslations("creatorSearch");
  if (selection.state.phase !== "failed") {
    return null;
  }
  return (
    <Notice
      tone="warning"
      action={
        <Button variant="secondary" size="sm" onClick={selection.reload}>
          {t("panel.retry")}
        </Button>
      }
    >
      <span data-selection-failure="unreadable">{t("panel.failed")}</span>
    </Notice>
  );
}

/** S39: the list the creator is in and its count, once the API has answered. */
function InList({
  selection,
  toggle,
}: {
  selection: Selection;
  toggle: SelectionToggle;
}) {
  const t = useTranslations("creatorSearch");
  if (!toggle.held || selection.active === null) {
    return null;
  }
  return (
    <p data-in-list="" className={PROFILE_IN_LIST_CLASSES}>
      <CircleCheckIcon
        aria-hidden="true"
        className={PROFILE_IN_LIST_ICON_CLASSES}
      />
      <span>
        {t("profile.selection.in", {
          name: selection.active.name,
          count: selection.active.count,
        })}
      </span>
    </p>
  );
}

/** S40 and S41: the costs negotiated with the commercial, never a figure (S §4); the request, at every width (RG61). */
function Costs({ requestHref }: ProfileSelectionProps) {
  const t = useTranslations("creatorSearch");
  return (
    <>
      <p data-costs="" className="text-sm text-text-secondary">
        {t("profile.costs")}
      </p>
      <ActionLink href={requestHref} dense data-profile-request="">
        <SparklesIcon aria-hidden="true" className={PROFILE_HEART_CLASSES} />
        {t("request.link")}
      </ActionLink>
    </>
  );
}

/**
 * S37 (B Q6): the brand's lists with their count, then « Nouvelle sélection… », which opens a field of its name. The
 * button follows the list chosen; a list already read that holds the creator is named. Shown while the creator is not
 * in the active list (the mockup's `ajoute` hides it), and once the brand has a list (its first is made by the add).
 */
function ListPicker({
  alias,
  selection,
  toggle,
  onChoose,
}: ProfileSelectionProps) {
  const t = useTranslations("creatorSearch");
  const selectId = useId();
  const nameId = useId();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<"empty" | "too_long" | null>(null);
  const [failure, setFailure] = useState<SelectionFailure | null>(null);
  const [sending, setSending] = useState(false);
  const { state } = selection;
  if (state.phase !== "ready" || state.lists.length === 0 || toggle.held) {
    return null;
  }
  const elsewhere = elsewhereListOf(state, selection.activeId, alias);

  function focusLater(id: string) {
    // the field or the list is drawn by the next render
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

  function cancel() {
    setCreating(false);
    setProblem(null);
    setFailure(null);
    focusLater(selectId);
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    if (sending) {
      return;
    }
    const found = nameProblemOf(name);
    setProblem(found);
    if (found !== null) {
      return;
    }
    setSending(true);
    setFailure(null);
    const outcome = await selection.create(name.trim(), null);
    setSending(false);
    if (outcome.kind === "refused") {
      setFailure(outcome.failure);
      return;
    }
    if (outcome.listId !== null) {
      setCreating(false);
      setName("");
      onChoose(outcome.listId);
      focusLater(selectId);
    }
  }

  const nameError =
    problem !== null
      ? t(`lists.problem.${problem}`)
      : failure === "invalid_name"
        ? t("shortlist.refusal.invalid_name")
        : null;
  return (
    <div data-list-picker="" className={PROFILE_PICKER_CLASSES}>
      <div className={PROFILE_PICKER_FIELD_CLASSES}>
        <label htmlFor={selectId} className={MEMBER_FIELD_LABEL_CLASSES}>
          {t("profile.selection.label")}
        </label>
        <select
          id={selectId}
          value={creating ? NEW_LIST : (selection.activeId ?? "")}
          onChange={(event) => {
            const value = event.target.value;
            if (value === NEW_LIST) {
              setCreating(true);
              focusLater(nameId);
            } else {
              setCreating(false);
              onChoose(value);
            }
          }}
          className={memberControlClasses(false)}
          data-list-choice=""
        >
          {state.lists.map((list) => (
            <option key={list.id} value={list.id}>
              {t("profile.selection.option", {
                name: list.name,
                count: list.count,
              })}
            </option>
          ))}
          <option value={NEW_LIST}>{t("profile.selection.new")}</option>
        </select>
        {elsewhere === null || creating ? null : (
          <p data-elsewhere="" className="text-sm text-text-secondary">
            {t("profile.selection.elsewhere", { name: elsewhere.name })}
          </p>
        )}
      </div>
      {creating ? (
        <form
          onSubmit={(event) => void create(event)}
          className={PROFILE_PICKER_CLASSES}
          data-new-list=""
        >
          <TextField
            id={nameId}
            name="shortlist-name"
            label={t("lists.form.name")}
            value={name}
            maxLength={SHORTLIST_NAME_MAX}
            onChange={(value) => {
              setName(value);
              setProblem(null);
            }}
            error={nameError}
          />
          {failure === null || failure === "invalid_name" ? null : (
            <FieldMessage kind="error" data-selection-failure={failure}>
              {t(`shortlist.refusal.${failure}`)}
            </FieldMessage>
          )}
          <div className={PROFILE_PICKER_ACTIONS_CLASSES}>
            <Button
              type="submit"
              variant="secondary"
              aria-disabled={sending}
              data-create-list=""
            >
              {t("lists.form.create")}
            </Button>
            <Button variant="text" onClick={cancel}>
              {t("list.delete.cancel")}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
