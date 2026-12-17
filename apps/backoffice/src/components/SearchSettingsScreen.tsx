"use client";

// The settings of the creator search, admin only (docs/mvp/10 RG2, RG57; 05 CA63; 03 PD1 to PD7; 17b §3.11;
// jalons/l3g/modele.md §6, §7, §8; l3g-fiche invariants 9, 10, 12, 13; L3G-13), in the pattern of the Apollo settings
// (RUK-09, E21b §10; jalons/ruk/modele-ux.md §6): sections in their order, each setting its value in force, its help
// and its change folded. The ten keys are read as the base holds them, with the counters of the last snapshot and the
// alerts of the critical mass; the switch of the opening, the thresholds of the critical mass and k are REQUESTED here
// with a typed reason, then confirmed on the distinct screen of the dual control by ANOTHER administrator (D84, D38
// Q2): without a peer the API answers 409 `no_peer_admin` and nothing is requested, and there is no degraded mode. The
// opening is never decided by a counter or an alert (CA60). Who changed a key and when are in the register, not in the
// reader (EC-L3G-08b-1): the screen says so. It only draws: the rules are the database's and apps/api's.
import type { Alert } from "@influx/contracts/backoffice-actions";
import type { SearchSettingsResponse } from "@influx/contracts/search-settings";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { messages } from "@/messages/fr";
import { alertLink, alertText } from "./alert-words";
import { ActionFeedback } from "./ActionFeedback";
import { WARNING_CLASSES } from "./auth-classes";
import {
  readAlerts,
  readSearchSettings,
  requestDualControl,
} from "./backoffice-api";
import { LINK_CLASSES } from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import {
  controlClasses,
  FIELD_CLASSES,
  FIELD_LABEL_CLASSES,
  LIST_TITLE_CLASSES,
  PANEL_TITLE_CLASSES,
} from "./InvitationParts";
import {
  anonymityRequest,
  countersViewOf,
  openingRequest,
  READ_ONLY_KEYS,
  REASONS,
  requestRefusal,
  SEARCH_SETTINGS_HREF,
  settingOf,
  settingWords,
  thresholdsRequest,
  type CountRow,
  type SearchSettingReason,
  type SettingField,
  type SettingProblem,
  type SettingRequest,
} from "./search-settings-view";
import {
  PendingRequests,
  ReasonField,
  RequestButton,
  SETTING_FOLD_CLASSES,
  SETTING_HELP_CLASSES,
  SETTING_SECTION_CLASSES,
  SETTING_VALUE_CLASSES,
} from "./SettingParts";
import { useMe } from "./Shell";
import { useAction } from "./use-action";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { DenseTable } from "./ui/DenseTable";
import { Disclosure } from "./ui/Disclosure";
import { PageHeader } from "./ui/PageHeader";
import { PropertyList } from "./ui/PropertyList";
import { Skeleton } from "./ui/Skeleton";
import Link from "next/link";

const t = messages.searchSettings;

type Settings = SearchSettingsResponse["settings"];

const PENDING_CODES = ["search.change_setting", "search.change_facet"] as const;

/** The reason of a request and the request itself: one gesture, its refusal, then the dual control screen. */
function useRequest() {
  const router = useRouter();
  const action = useAction();
  const [problem, setProblem] = useState<SettingProblem | null>(null);
  function send(request: SettingRequest) {
    if (!request.ok) {
      setProblem(request.problem);
      return;
    }
    setProblem(null);
    void action.run(
      () => requestDualControl(request.body),
      (view) => router.push(`/double-validation/${view.id}`),
      requestRefusal,
    );
  }
  return { action, problem, send };
}

/** The foot of a fold: the reason, the answer of the gesture, then the request. */
function RequestFoot({
  id,
  reason,
  setReason,
  request,
  label,
}: {
  id: string;
  reason: SearchSettingReason | null;
  setReason: (value: SearchSettingReason | null) => void;
  request: ReturnType<typeof useRequest>;
  label: string;
}) {
  const { action, problem } = request;
  return (
    <>
      <ReasonField
        id={id}
        label={t.reasonLabel}
        placeholder={t.reasonPlaceholder}
        codes={REASONS}
        words={t.reasons}
        value={reason}
        problem={problem?.field === "reason" ? problem.text : null}
        onChange={setReason}
      />
      <ActionFeedback action={action} fieldWidth="xs" />
      <RequestButton busy={action.busy} label={label} />
    </>
  );
}

function NumberField({
  id,
  label,
  describedBy,
  value,
  field,
  problem,
  onChange,
}: {
  id: string;
  label: string;
  /** The help of the setting, drawn outside its fold. */
  describedBy?: string;
  value: string;
  field: SettingField;
  problem: SettingProblem | null;
  onChange: (value: string) => void;
}) {
  const mine = problem?.field === field ? problem : null;
  const described = [describedBy, mine === null ? null : `${id}-problem`]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cn(FIELD_CLASSES, "w-full max-w-(--container-field-sm)")}>
      <label htmlFor={id} className={FIELD_LABEL_CLASSES}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={value}
        aria-invalid={mine !== null || undefined}
        aria-describedby={described === "" ? undefined : described}
        onChange={(event) => onChange(event.target.value)}
        className={controlClasses(mine !== null)}
      />
      {mine === null ? null : (
        <ErrorNotice id={`${id}-problem`} announce={false}>
          {mine.text}
        </ErrorNotice>
      )}
    </div>
  );
}

function OpeningSection({ settings }: { settings: Settings }) {
  const ids = { title: useId(), reason: useId() };
  const request = useRequest();
  const [reason, setReason] = useState<SearchSettingReason | null>(null);
  const isOpen = settingOf(settings, "is_open_to_advertisers");
  if (isOpen === null) {
    return null;
  }
  return (
    <form
      noValidate
      aria-labelledby={ids.title}
      className={SETTING_SECTION_CLASSES}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (!request.action.busy) {
          request.send(openingRequest(isOpen, reason));
        }
      }}
    >
      <h2 id={ids.title} className={LIST_TITLE_CLASSES}>
        {t.opening.title}
      </h2>
      <p
        data-search-opening={isOpen ? "open" : "closed"}
        className={SETTING_VALUE_CLASSES}
      >
        {isOpen ? t.opening.open : t.opening.closed}
      </p>
      <p className={SETTING_HELP_CLASSES}>{t.opening.help}</p>
      <Disclosure variant="change" summary={t.change}>
        <div className={SETTING_FOLD_CLASSES}>
          <RequestFoot
            id={ids.reason}
            reason={reason}
            setReason={setReason}
            request={request}
            label={isOpen ? t.opening.askClose : t.opening.askOpen}
          />
        </div>
      </Disclosure>
    </form>
  );
}

function CountTable({
  title,
  firstColumn,
  rows,
}: {
  title: string;
  firstColumn: string;
  rows: readonly CountRow[];
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className={PANEL_TITLE_CLASSES}>{title}</h3>
      <DenseTable
        caption={title}
        state={rows.length === 0 ? "empty" : "ready"}
        message={<p className={SETTING_HELP_CLASSES}>{t.mass.empty}</p>}
        columns={[
          { id: "name", label: firstColumn },
          { id: "published", label: t.mass.columns.published, align: "end" },
          { id: "searchable", label: t.mass.columns.searchable, align: "end" },
        ]}
        rows={rows.map((row) => ({
          id: row.key,
          cells: [
            <b key="name" className="font-semibold">
              {row.label}
            </b>,
            row.published,
            row.searchable,
          ],
        }))}
      />
    </div>
  );
}

function MassSection({
  settings,
  counters,
}: {
  settings: Settings;
  counters: SearchSettingsResponse["counters"];
}) {
  const ids = {
    title: useId(),
    published: useId(),
    topic: useId(),
    reason: useId(),
    help: useId(),
  };
  const request = useRequest();
  const current = settingOf(settings, "critical_mass_thresholds");
  const inForce = settings.find(
    (setting) => setting.key === "critical_mass_thresholds",
  );
  const [published, setPublished] = useState(
    current === null ? "" : String(current.publishedProfiles),
  );
  const [perTopic, setPerTopic] = useState(
    current === null ? "" : String(current.perTopic),
  );
  const [reason, setReason] = useState<SearchSettingReason | null>(null);
  const view = counters === null ? null : countersViewOf(counters);
  return (
    <section aria-labelledby={ids.title} className={SETTING_SECTION_CLASSES}>
      <h2 id={ids.title} className={LIST_TITLE_CLASSES}>
        {t.mass.title}
      </h2>
      {view === null ? (
        <p className={SETTING_HELP_CLASSES}>{t.mass.noSnapshot}</p>
      ) : (
        <>
          <p className="text-sm text-text-secondary">{view.snapshot}</p>
          <p data-supply-global className={SETTING_VALUE_CLASSES}>
            {view.global}
          </p>
          <CountTable
            title={t.mass.topicsTitle}
            firstColumn={t.mass.columns.topic}
            rows={view.topics}
          />
          <CountTable
            title={t.mass.countriesTitle}
            firstColumn={t.mass.columns.country}
            rows={view.countries}
          />
          <CountTable
            title={t.mass.curveTitle}
            firstColumn={t.mass.columns.day}
            rows={view.curve}
          />
        </>
      )}
      <form
        noValidate
        aria-label={t.mass.thresholdsTitle}
        className="flex flex-col gap-3"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (!request.action.busy) {
            request.send(
              thresholdsRequest(
                { publishedProfiles: published, perTopic },
                current,
                reason,
              ),
            );
          }
        }}
      >
        <h3 className={PANEL_TITLE_CLASSES}>{t.mass.thresholdsTitle}</h3>
        {inForce === undefined ? null : (
          <p className={SETTING_VALUE_CLASSES}>{settingWords(inForce)}</p>
        )}
        <p id={ids.help} className={SETTING_HELP_CLASSES}>
          {t.mass.thresholdsHelp}
        </p>
        <Disclosure variant="change" summary={t.change}>
          <div className={SETTING_FOLD_CLASSES}>
            <NumberField
              id={ids.published}
              label={t.mass.publishedProfiles}
              describedBy={ids.help}
              value={published}
              field="publishedProfiles"
              problem={request.problem}
              onChange={setPublished}
            />
            <NumberField
              id={ids.topic}
              label={t.mass.perTopic}
              describedBy={ids.help}
              value={perTopic}
              field="perTopic"
              problem={request.problem}
              onChange={setPerTopic}
            />
            <RequestFoot
              id={ids.reason}
              reason={reason}
              setReason={setReason}
              request={request}
              label={t.submit}
            />
          </div>
        </Disclosure>
      </form>
    </section>
  );
}

function AnonymitySection({ settings }: { settings: Settings }) {
  const ids = { title: useId(), k: useId(), reason: useId(), help: useId() };
  const request = useRequest();
  const current = settingOf(settings, "k_anonymity_threshold");
  const inForce = settings.find(
    (setting) => setting.key === "k_anonymity_threshold",
  );
  const [k, setK] = useState(current === null ? "" : String(current));
  const [reason, setReason] = useState<SearchSettingReason | null>(null);
  return (
    <form
      noValidate
      aria-labelledby={ids.title}
      className={SETTING_SECTION_CLASSES}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (!request.action.busy) {
          request.send(anonymityRequest(k, current, reason));
        }
      }}
    >
      <h2 id={ids.title} className={LIST_TITLE_CLASSES}>
        {t.anonymity.title}
      </h2>
      {inForce === undefined ? null : (
        <p className={SETTING_VALUE_CLASSES}>{settingWords(inForce)}</p>
      )}
      <p id={ids.help} className={SETTING_HELP_CLASSES}>
        {t.anonymity.help}
      </p>
      <Disclosure variant="change" summary={t.change}>
        <div className={SETTING_FOLD_CLASSES}>
          <NumberField
            id={ids.k}
            label={t.anonymity.label}
            describedBy={ids.help}
            value={k}
            field="k"
            problem={request.problem}
            onChange={setK}
          />
          <RequestFoot
            id={ids.reason}
            reason={reason}
            setReason={setReason}
            request={request}
            label={t.submit}
          />
        </div>
      </Disclosure>
    </form>
  );
}

function OthersSection({ settings }: { settings: Settings }) {
  return (
    <section
      aria-labelledby="search-others"
      className={SETTING_SECTION_CLASSES}
    >
      <h2 id="search-others" className={LIST_TITLE_CLASSES}>
        {t.others.title}
      </h2>
      <p className={SETTING_HELP_CLASSES}>{t.others.help}</p>
      <PropertyList
        items={READ_ONLY_KEYS.flatMap((key) => {
          const found = settings.find((setting) => setting.key === key);
          return found === undefined
            ? []
            : [{ label: t.keys[key] ?? key, value: settingWords(found) }];
        })}
      />
    </section>
  );
}

function AlertsSection({ alerts }: { alerts: readonly Alert[] | "failed" }) {
  return (
    <section
      aria-labelledby="search-alerts"
      className={SETTING_SECTION_CLASSES}
    >
      <h2 id="search-alerts" className={LIST_TITLE_CLASSES}>
        {t.alerts.title}
      </h2>
      {alerts === "failed" ? (
        <ErrorNotice>{t.alerts.error}</ErrorNotice>
      ) : alerts.length === 0 ? (
        <p className={SETTING_HELP_CLASSES}>{t.alerts.none}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {alerts.map((alert) => {
            const link = alertLink(alert);
            return (
              <li
                key={`${alert.code}-${alert.cause}`}
                className={WARNING_CLASSES}
              >
                {alertText(alert)}
                {link === null || link.href === SEARCH_SETTINGS_HREF ? null : (
                  <>
                    {" "}
                    <Link href={link.href} className={LINK_CLASSES}>
                      {link.label}
                    </Link>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The alerts of the search among those the API derives: AL22 and AL65 (the others have their own screens). */
function searchAlertsOf(alerts: readonly Alert[]): Alert[] {
  return alerts.filter(
    (alert) => alert.code === "AL22" || alert.code === "AL65",
  );
}

export function SearchSettingsScreen() {
  const router = useRouter();
  const admin = useMe().role === "admin";
  const [loaded, setLoaded] = useState<SearchSettingsResponse | null>(null);
  const [alerts, setAlerts] = useState<Alert[] | "failed" | null>(null);
  const [error, setError] = useState<"forbidden" | "failed" | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    void readSearchSettings().then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setLoaded(result.data);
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

  useEffect(() => {
    // RUK-S S5: an agent leaves one trace at most, the refusal of the main read
    if (!admin) {
      return undefined;
    }
    let active = true;
    void readAlerts().then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setAlerts(searchAlertsOf(result.data.alerts));
      } else if (result.kind !== "unauthenticated") {
        setAlerts("failed");
      }
    });
    return () => {
      active = false;
    };
  }, [admin, reload]);

  return (
    <>
      <PageHeader title={t.title} lead={t.lead} className="-my-4" />
      <p className={SETTING_HELP_CLASSES}>{t.historyNote}</p>
      <PendingRequests codes={PENDING_CODES} />
      {error === "forbidden" ? (
        <ErrorNotice>{t.forbidden}</ErrorNotice>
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
      ) : loaded === null ? (
        <Skeleton shape="field" count={4} label={t.loading} />
      ) : (
        <>
          {alerts === null ? null : <AlertsSection alerts={alerts} />}
          <OpeningSection settings={loaded.settings} />
          <MassSection settings={loaded.settings} counters={loaded.counters} />
          <AnonymitySection settings={loaded.settings} />
          <OthersSection settings={loaded.settings} />
        </>
      )}
    </>
  );
}
