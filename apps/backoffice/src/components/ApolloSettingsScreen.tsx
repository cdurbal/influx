"use client";

// The Apollo settings, admin only (docs/mvp/05 RG81, RG83, RG84, CA63; 03 PD1 to PD7; 17b §3.11), as proto-bo-admin
// draws them (RUK-09, E21.6, state `apollo`; jalons/ruk/modele-po.md E21-Q20). Three sections, each its value in force,
// the date of its last change and its change folded with its own reason. A change is only REQUESTED here, then
// confirmed on the distinct screen of the dual control (PD2); a request still waiting is said above. An empty list of
// excluded countries excludes none (RG84, block-list since 0141): the screen says so.
import {
  PROSPECTING_LEGAL_BASES,
  PROSPECTING_SCOPES,
  PROSPECTING_SETTING_REASONS,
  type ApolloSetting,
  type ApolloSettingsResponse,
} from "@influx/contracts/backoffice-actions";
import type { CountryCode } from "@influx/contracts/countries";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { messages } from "@/messages/fr";
import { ActionFeedback } from "./ActionFeedback";
import { readApolloSettings, requestDualControl } from "./backoffice-api";
import { TEXTAREA_CLASSES } from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import {
  controlClasses,
  FIELD_CLASSES,
  FIELD_LABEL_CLASSES,
  LIST_TITLE_CLASSES,
} from "./InvitationParts";
import {
  PendingRequests,
  ReasonField,
  RequestButton,
  SETTING_FOLD_CLASSES,
  SETTING_HELP_CLASSES,
  SETTING_SECTION_CLASSES,
  SETTING_VALUE_CLASSES,
} from "./SettingParts";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { Disclosure } from "./ui/Disclosure";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
} from "./ui/field-classes";
import { CloseIcon } from "./ui/icons";
import { PageHeader } from "./ui/PageHeader";
import { PropertyList } from "./ui/PropertyList";
import { Skeleton } from "./ui/Skeleton";
import {
  TAG_LIST_CLASSES,
  TAG_REMOVE_CLASSES,
  TAG_REMOVE_ICON_CLASSES,
} from "./ui/tag-picker-classes";
import { useAction } from "./use-action";
import {
  countryName,
  countryOptions,
  formatByCountry,
  formatDate,
  parseByCountry,
} from "./view-model";

const t = messages.apollo;
type Reason = (typeof PROSPECTING_SETTING_REASONS)[number];
type Row = ApolloSettingsResponse["settings"][number];
type Setting<Key extends ApolloSetting["key"]> = Extract<
  ApolloSetting,
  { key: Key }
>;

const PENDING_CODES = ["leads.change_apollo_setting"] as const;

/** A tag of the mockup (`.tag`): the tag of ui/TagPicker under the hairline of a value in force. */
const COUNTRY_TAG_CLASSES =
  "inline-flex min-h-(--size-chip) items-center gap-1 rounded-pill border-(length:--border-width-thin) border-border-default bg-surface-raised pl-3 pr-1 text-sm text-text-primary";

/** The order of the sections of the mockup, whatever the order served. */
const SECTION_ORDER: readonly ApolloSetting["key"][] = [
  "apollo_scope",
  "apollo_excluded_countries",
  "apollo_legal_basis",
];

/** The reason of a request and the request itself: a problem of the form, else the screen of the dual control. */
function useApolloRequest() {
  const router = useRouter();
  const action = useAction();
  const [reason, setReason] = useState<Reason | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  /** `value` is the new setting as the contract types it, or the message of the form. */
  function send(value: ApolloSetting | string) {
    if (action.busy) {
      return;
    }
    if (typeof value === "string") {
      setFormError(value);
      return;
    }
    if (reason === null) {
      setFormError(messages.common.reasonPlaceholder);
      return;
    }
    setFormError(null);
    void action.run(
      () =>
        requestDualControl({
          code: "leads.change_apollo_setting",
          setting: value,
          reasonCode: reason,
        }),
      (view) => router.push(`/double-validation/${view.id}`),
    );
  }
  return { action, reason, setReason, formError, send };
}

/** The foot of a fold: the reason, the problem, the answer of the gesture, then the request. */
function RequestFoot({
  id,
  request,
}: {
  id: string;
  request: ReturnType<typeof useApolloRequest>;
}) {
  return (
    <>
      <ReasonField
        id={id}
        label={messages.common.reason}
        placeholder={messages.common.reasonPlaceholder}
        codes={PROSPECTING_SETTING_REASONS}
        words={t.reasons}
        value={request.reason}
        onChange={request.setReason}
      />
      {request.formError === null ? null : (
        <ErrorNotice>{request.formError}</ErrorNotice>
      )}
      <ActionFeedback action={request.action} fieldWidth="xs" />
      <RequestButton busy={request.action.busy} label={t.change} />
    </>
  );
}

function ScopeForm({
  setting,
  updatedAt,
}: {
  setting: Setting<"apollo_scope">;
  updatedAt: string;
}) {
  const ids = { title: useId(), reason: useId(), scope: useId() };
  const request = useApolloRequest();
  const [scope, setScope] = useState(setting.value);
  return (
    <section
      data-setting={setting.key}
      aria-labelledby={ids.title}
      className={SETTING_SECTION_CLASSES}
    >
      <h2 id={ids.title} className={LIST_TITLE_CLASSES}>
        {t.scope}
      </h2>
      <p className={SETTING_VALUE_CLASSES}>
        {t.scopes[setting.value]}{" "}
        <span className="font-regular text-text-tertiary">
          {t.updatedAfter(formatDate(updatedAt))}
        </span>
      </p>
      <Disclosure variant="change" summary={t.scopeFold}>
        <form
          noValidate
          className={SETTING_FOLD_CLASSES}
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            request.send({ key: setting.key, value: scope });
          }}
        >
          <fieldset className="flex flex-wrap gap-x-6">
            <legend className="sr-only">{t.scope}</legend>
            {PROSPECTING_SCOPES.map((code) => (
              <label key={code} className={memberChoiceRowClasses()}>
                <input
                  type="radio"
                  name={ids.scope}
                  value={code}
                  checked={scope === code}
                  onChange={() => setScope(code)}
                  className={memberChoiceInputClasses()}
                />
                <span>{t.scopes[code]}</span>
              </label>
            ))}
          </fieldset>
          <RequestFoot id={ids.reason} request={request} />
        </form>
      </Disclosure>
    </section>
  );
}

/**
 * The list being asked for, filled with the one in force: each country a tag with its cross, a country added by the
 * list of the fold. A removal opens the fold, where the reason and the request are.
 */
function CountriesForm({
  setting,
  updatedAt,
}: {
  setting: Setting<"apollo_excluded_countries">;
  updatedAt: string;
}) {
  const ids = { title: useId(), reason: useId(), country: useId() };
  const request = useApolloRequest();
  const [draft, setDraft] = useState<CountryCode[]>(() => [...setting.value]);
  const [picked, setPicked] = useState("");
  const changed = draft.join() !== setting.value.join();
  const crosses = useRef(new Map<string, HTMLButtonElement>());
  const select = useRef<HTMLSelectElement>(null);
  // where the focus goes once a removal is drawn: the cross of this code, or the list of countries (null)
  const focusAfter = useRef<{ code: string | null } | null>(null);
  useEffect(() => {
    const target = focusAfter.current;
    if (target === null) {
      return;
    }
    focusAfter.current = null;
    const cross =
      target.code === null ? undefined : crosses.current.get(target.code);
    (cross ?? select.current)?.focus();
  }, [draft]);

  function add() {
    const option = countryOptions().find(({ code }) => code === picked);
    if (option !== undefined) {
      setDraft([...draft, option.code as CountryCode]);
      setPicked("");
    }
  }

  return (
    <section
      data-setting={setting.key}
      aria-labelledby={ids.title}
      className={SETTING_SECTION_CLASSES}
    >
      <h2 id={ids.title} className={LIST_TITLE_CLASSES}>
        {t.countries}
      </h2>
      {draft.length === 0 ? null : (
        <ul aria-label={t.countries} className={TAG_LIST_CLASSES}>
          {draft.map((code, index) => (
            <li key={code} className={COUNTRY_TAG_CLASSES}>
              {t.countryTag(countryName(code), code)}
              <button
                type="button"
                aria-label={t.removeCountry(countryName(code))}
                ref={(element) => {
                  if (element === null) {
                    crosses.current.delete(code);
                  } else {
                    crosses.current.set(code, element);
                  }
                }}
                onClick={() => {
                  focusAfter.current = { code: draft[index + 1] ?? null };
                  setDraft(draft.filter((chosen) => chosen !== code));
                }}
                className={TAG_REMOVE_CLASSES}
              >
                <CloseIcon
                  aria-hidden="true"
                  className={TAG_REMOVE_ICON_CLASSES}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className={SETTING_HELP_CLASSES}>
        {draft.length === 0 && setting.value.length === 0
          ? t.countriesEmpty
          : t.countriesHelp}{" "}
        <span className="text-text-tertiary">
          {t.updatedAfter(formatDate(updatedAt))}
        </span>
      </p>
      <Disclosure
        variant="change"
        summary={t.countriesFold}
        forceOpen={changed}
      >
        <form
          noValidate
          className={SETTING_FOLD_CLASSES}
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            request.send({ key: setting.key, value: draft });
          }}
        >
          <div className="flex w-full flex-wrap gap-2">
            <select
              id={ids.country}
              ref={select}
              aria-label={t.country}
              value={picked}
              onChange={(event) => setPicked(event.target.value)}
              className={cn(controlClasses(), "max-w-(--container-field-xs)")}
            >
              <option value="">{t.countryPlaceholder}</option>
              {countryOptions()
                .filter(({ code }) => !(draft as string[]).includes(code))
                .map(({ code, name }) => (
                  <option key={code} value={code}>
                    {t.countryTag(name, code)}
                  </option>
                ))}
            </select>
            <Button variant="secondary" onClick={add}>
              {t.addCountry}
            </Button>
          </div>
          <RequestFoot id={ids.reason} request={request} />
        </form>
      </Disclosure>
    </section>
  );
}

function LegalBasisForm({
  setting,
  updatedAt,
}: {
  setting: Setting<"apollo_legal_basis">;
  updatedAt: string;
}) {
  const ids = {
    title: useId(),
    reason: useId(),
    basis: useId(),
    byCountry: useId(),
  };
  const request = useApolloRequest();
  const [basis, setBasis] = useState(setting.value.default);
  const [byCountry, setByCountry] = useState(() =>
    formatByCountry(setting.value.byCountry),
  );

  function newSetting(): ApolloSetting | string {
    const entries = parseByCountry(byCountry);
    return entries === null
      ? t.byCountryInvalid
      : {
          key: setting.key,
          value: {
            default: basis,
            byCountry: entries.map((entry) => ({
              countryCode: entry.countryCode as CountryCode,
              basis: entry.basis,
            })),
          },
        };
  }

  return (
    <section
      data-setting={setting.key}
      aria-labelledby={ids.title}
      className={SETTING_SECTION_CLASSES}
    >
      <h2 id={ids.title} className={LIST_TITLE_CLASSES}>
        {t.legalBasis}
      </h2>
      <PropertyList
        items={[
          {
            label: t.legalBasisDefault,
            value: t.legalBases[setting.value.default],
          },
          {
            label: t.byCountry,
            value:
              setting.value.byCountry.length === 0
                ? t.byCountryNone
                : setting.value.byCountry
                    .map((entry) =>
                      t.countryBasis(
                        countryName(entry.countryCode),
                        t.legalBases[entry.basis],
                      ),
                    )
                    .join(" · "),
          },
        ]}
      />
      <p className={cn(SETTING_HELP_CLASSES, "text-text-tertiary")}>
        {t.updated(formatDate(updatedAt))}
      </p>
      <Disclosure variant="change" summary={t.legalBasisFold}>
        <form
          noValidate
          className={SETTING_FOLD_CLASSES}
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            request.send(newSetting());
          }}
        >
          <div
            className={cn(FIELD_CLASSES, "w-full max-w-(--container-field-sm)")}
          >
            <label htmlFor={ids.basis} className={FIELD_LABEL_CLASSES}>
              {t.legalBasisDefault}
            </label>
            <select
              id={ids.basis}
              value={basis}
              onChange={(event) => setBasis(event.target.value as typeof basis)}
              className={controlClasses()}
            >
              {PROSPECTING_LEGAL_BASES.map((code) => (
                <option key={code} value={code}>
                  {t.legalBases[code]}
                </option>
              ))}
            </select>
          </div>
          <div className={cn(FIELD_CLASSES, "w-full")}>
            <label htmlFor={ids.byCountry} className={FIELD_LABEL_CLASSES}>
              {t.byCountry}
            </label>
            <textarea
              id={ids.byCountry}
              spellCheck={false}
              value={byCountry}
              aria-describedby={`${ids.byCountry}-help`}
              onChange={(event) => setByCountry(event.target.value)}
              className={TEXTAREA_CLASSES}
            />
            <p id={`${ids.byCountry}-help`} className={SETTING_HELP_CLASSES}>
              {t.byCountryHelp}
            </p>
          </div>
          <RequestFoot id={ids.reason} request={request} />
        </form>
      </Disclosure>
    </section>
  );
}

function SettingForm({ row }: { row: Row }) {
  const { setting, updatedAt } = row;
  switch (setting.key) {
    case "apollo_scope":
      return <ScopeForm setting={setting} updatedAt={updatedAt} />;
    case "apollo_excluded_countries":
      return <CountriesForm setting={setting} updatedAt={updatedAt} />;
    case "apollo_legal_basis":
      return <LegalBasisForm setting={setting} updatedAt={updatedAt} />;
  }
}

export function ApolloSettingsScreen() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<"forbidden" | "failed" | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    void readApolloSettings().then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setRows(result.data.settings);
        setError(null);
      } else if (result.kind === "unauthenticated") {
        router.replace("/");
      } else {
        setError(result.code === "forbidden" ? "forbidden" : "failed");
      }
    });
    return () => {
      active = false;
    };
  }, [reload, router]);

  return (
    <>
      <PageHeader title={t.title} lead={t.lead} className="-my-4" />
      <PendingRequests codes={PENDING_CODES} />
      {error === "forbidden" ? (
        <ErrorNotice>{messages.failure.forbidden}</ErrorNotice>
      ) : error === "failed" ? (
        <>
          <ErrorNotice>{t.error}</ErrorNotice>
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => setReload((count) => count + 1)}
          >
            {messages.common.retry}
          </Button>
        </>
      ) : rows === null ? (
        <Skeleton shape="field" count={3} label={messages.common.loading} />
      ) : (
        SECTION_ORDER.flatMap((key) =>
          rows
            .filter((row) => row.setting.key === key)
            .map((row) => <SettingForm key={key} row={row} />),
        )
      )}
    </>
  );
}
