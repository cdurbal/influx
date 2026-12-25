"use client";

// The criteria of the identified search (docs/mvp/10 RG11, RG12, RG16, RG17; 17b §3.3; E13.1-S05 to S10, S24 to S27;
// jalons/ruk/modele-po.md E13-Q04, Q06; modele-ux.md §4; RUK-05): the bar of the mockup (C30) — the pill « Filtres »
// and its count of the facets applied, one chip per facet that takes it away (or, with none applied, the pills
// « Thématique », « Réseaux », « Tranche d'audience » that open the dialog), then « Internes » and the pills that sum up
// the state of the profile and the agent in charge — and the dialog (C28) that keeps every facet served, in the order
// of E13-Q04: the facets of the brand's search, then the internal ones inside a block of the identified view (C62).
// Nothing applies before « Voir les résultats », because every search is journaled (a facet does not search on its
// own, E13-Q06): the cross, `Échap` and the backdrop give the draft up, « Tout effacer » empties it, and no count is
// told before the search. The list of the team (G8) is read by the screen at the first opening of the dialog, then
// kept. The base refuses a closed facet or a list out of its bounds; this dialog only offers the lists.
import {
  IDENTIFIED_OPEN_INTRODUCTIONS_MAX,
  type BackofficeAgent,
} from "@influx/contracts/identified-creator-search";
import { useId, useState, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import { FilterBar, type FilterPill } from "./ui/FilterBar";
import { FiltersDialog } from "./ui/FiltersDialog";
import { FILTERS_GROUP_CLASSES } from "./ui/dialog-classes";
import { FILTER_BAR_SEPARATOR_CLASSES } from "./ui/filter-bar-classes";
import { IdentifiedView } from "./ui/IdentifiedView";
import {
  CRITERIA_ROW_CLASSES,
  FACET_CHECK_CLASSES,
  FACET_CHOICE_CLASSES,
  FACET_CHOICES_CLASSES,
  FACET_HELP_CLASSES,
  FACET_NOTE_CLASSES,
  FACET_SELECT_CLASSES,
  FACET_TITLE_CLASSES,
  INTERNAL_LABEL_CLASSES,
} from "./identified-search-classes";
import {
  appliedCountOf,
  choicesOf,
  facetCriteriaOf,
  ownerPillOf,
  profileStatePillOf,
  shareChoices,
  proposedChoiceOf,
  toggledFilters,
  topicChoices,
  withCountry,
  withNeverProposed,
  withOpenLimit,
  withOwner,
  withProposedChoice,
  withShareBand,
  withTopic,
  type Choice,
  type Criterion,
  type Filters,
  type ListFacet,
  type ProposedChoice,
} from "./identified-search-view";
import { countryOptions } from "./view-model";

const t = messages.identifiedSearch.facets;
const chips = messages.identifiedSearch.criteria;

/** The list of the team for « Responsable » (G8): read once, at the first opening of the dialog. */
export type AgentsState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ok"; agents: readonly BackofficeAgent[] }
  | { kind: "failed" };

/**
 * A group of the dialog (keo `.fgroup`): its title names the group of boxes, or the one select it holds (`select`),
 * which is then labelled by it alone.
 */
function FacetGroup({
  title,
  help,
  select = false,
  children,
}: {
  title: string;
  help?: string;
  select?: boolean;
  children: (titleId: string) => ReactNode;
}) {
  const titleId = useId();
  return (
    <div
      role={select ? undefined : "group"}
      aria-labelledby={select ? undefined : titleId}
      className="flex flex-col gap-2"
    >
      <h3 id={titleId} className={FACET_TITLE_CLASSES}>
        {title}
      </h3>
      {help === undefined ? null : <p className={FACET_HELP_CLASSES}>{help}</p>}
      {children(titleId)}
    </div>
  );
}

/** The choices of a list facet, native boxes in a wrapping row (keo `.choices`). */
function Checks({
  name,
  choices,
  chosen,
  onToggle,
}: {
  name: string;
  choices: readonly Choice[];
  chosen: readonly string[];
  onToggle: (code: string) => void;
}) {
  return (
    <div className={FACET_CHOICES_CLASSES}>
      {choices.map((choice) => (
        <label key={choice.code} className={FACET_CHOICE_CLASSES}>
          <input
            type="checkbox"
            name={name}
            value={choice.code}
            checked={chosen.includes(choice.code)}
            onChange={() => onToggle(choice.code)}
            className={FACET_CHECK_CLASSES}
          />
          <span>{choice.label}</span>
        </label>
      ))}
    </div>
  );
}

/** A facet of one choice (a topic, a country, an agent): a native select whose first choice is « all ». */
function OneChoice({
  labelledBy,
  name,
  all,
  choices,
  value,
  onChange,
  disabled = false,
}: {
  labelledBy: string;
  name: string;
  all: string;
  choices: readonly Choice[];
  value: string | null;
  onChange: (code: string | null) => void;
  disabled?: boolean;
}) {
  return (
    <select
      aria-labelledby={labelledBy}
      name={name}
      value={value ?? ""}
      disabled={disabled}
      onChange={(event) =>
        onChange(event.target.value === "" ? null : event.target.value)
      }
      className={FACET_SELECT_CLASSES}
    >
      <option value="">{all}</option>
      {choices.map((choice) => (
        <option key={choice.code} value={choice.code}>
          {choice.label}
        </option>
      ))}
    </select>
  );
}

export function IdentifiedFacets({
  applied,
  onApply,
  onRemove,
  agents = { kind: "idle" },
  onOpen,
  campaignLinked = false,
}: {
  /** The facets applied: the chips tell them and the draft starts from them. */
  applied: Filters;
  onApply: (filters: Filters) => void;
  /** A chip takes one facet away: a search of its own. */
  onRemove: (criterion: Criterion) => void;
  /** The team, for « Responsable »: the screen reads it at the first opening. */
  agents?: AgentsState;
  /** The dialog opens: the screen reads the team the first time. */
  onOpen?: () => void;
  /** G5 means « this campaign »: it is offered only when the search is linked to one (the base refuses it otherwise). */
  campaignLinked?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Filters>(applied);
  // The facets applied changed (a search, a chip taken away, the brief read): the draft starts from them.
  const appliedKey = JSON.stringify(applied);
  const [seenKey, setSeenKey] = useState(appliedKey);
  if (seenKey !== appliedKey) {
    setSeenKey(appliedKey);
    setDraft(applied);
  }
  const team = agents.kind === "ok" ? agents.agents : [];
  const names = Object.fromEntries(
    team.map((agent) => [agent.accountId, agent.firstName ?? t.ownerUnknown]),
  );
  const countries = countryOptions().map((country) => ({
    code: country.code,
    label: country.name,
  }));
  const openDialog = () => {
    setDraft(applied);
    setOpen(true);
    onOpen?.();
  };
  const toggle = (facet: ListFacet) => (code: string) =>
    setDraft((previous) => toggledFilters(previous, facet, code));
  const list = (facet: ListFacet, title: string, help?: string) => (
    <FacetGroup key={facet} title={title} help={help}>
      {() => (
        <Checks
          name={facet}
          choices={choicesOf(facet)}
          chosen={draft[facet] ?? []}
          onToggle={toggle(facet)}
        />
      )}
    </FacetGroup>
  );

  const criteria = facetCriteriaOf(applied);
  const opener = (id: string, label: string): FilterPill => ({
    id,
    label,
    onOpen: openDialog,
    expanded: open,
  });
  const pills: FilterPill[] =
    criteria.length > 0
      ? criteria.map((criterion) => ({
          id: criterion.id,
          label: criterion.text,
          active: true,
          onClear: () => onRemove(criterion),
          clearLabel: chips.remove(criterion.text),
        }))
      : [
          opener("F1", t.topic),
          opener("F3", t.networks),
          opener("F4", t.audienceBands),
        ];
  const summed = (facet: "G2" | "G8", label: string): FilterPill => ({
    ...opener(facet, label),
    active: applied[facet] !== undefined,
    ...(applied[facet] === undefined
      ? {}
      : {
          onClear: () =>
            onRemove({ id: facet, facet, value: null, text: label }),
          clearLabel: chips.remove(label),
        }),
  });

  const ownerChoices = team.map((agent) => ({
    code: agent.accountId,
    label: agent.firstName ?? t.ownerUnknown,
  }));
  const groups: ReactNode[] = [
    <p key="lead" className={FACET_HELP_CLASSES}>
      {t.shared}
    </p>,
    <FacetGroup key="F1" title={t.topic} select>
      {(titleId) => (
        <OneChoice
          labelledBy={titleId}
          name="F1"
          all={t.all}
          choices={topicChoices()}
          value={draft.F1 ?? null}
          onChange={(code) => setDraft((previous) => withTopic(previous, code))}
        />
      )}
    </FacetGroup>,
    list("F3", t.networks),
    <FacetGroup key="F6" title={t.audienceCountry} select>
      {(titleId) => (
        <>
          <OneChoice
            labelledBy={titleId}
            name="F6"
            all={t.all}
            choices={countries}
            value={draft.F6?.country ?? null}
            onChange={(code) =>
              setDraft((previous) => withCountry(previous, "F6", code))
            }
          />
          {draft.F6 === undefined ? null : (
            <FacetGroup title={t.shareBands}>
              {() => (
                <Checks
                  name="F6-share"
                  choices={shareChoices()}
                  chosen={draft.F6?.shareBands ?? []}
                  onToggle={(band) =>
                    setDraft((previous) => withShareBand(previous, band))
                  }
                />
              )}
            </FacetGroup>
          )}
        </>
      )}
    </FacetGroup>,
    list("F8", t.languages),
    list("F4", t.audienceBands),
    list("F11", t.formats),
    list("F17", t.badges),
    <IdentifiedView
      key="internal"
      variant="block"
      label={t.internal}
      hat={t.internal}
    >
      <div className={FILTERS_GROUP_CLASSES}>{list("G2", t.profileState)}</div>
      <div className={FILTERS_GROUP_CLASSES}>
        <FacetGroup title={t.owner} select>
          {(titleId) => (
            <>
              <OneChoice
                labelledBy={titleId}
                name="G8"
                all={t.allMasculine}
                choices={ownerChoices}
                value={draft.G8?.[0] ?? null}
                disabled={agents.kind !== "ok"}
                onChange={(id) =>
                  setDraft((previous) => withOwner(previous, id))
                }
              />
              {agents.kind === "loading" ? (
                <p role="status" className={FACET_NOTE_CLASSES}>
                  {t.ownerLoading}
                </p>
              ) : null}
              {agents.kind === "failed" ? (
                <p role="status" className={FACET_NOTE_CLASSES}>
                  {t.ownerFailed}
                </p>
              ) : null}
            </>
          )}
        </FacetGroup>
      </div>
      <div className={FILTERS_GROUP_CLASSES}>
        {list("G1", t.declaredStatus)}
      </div>
      <div className={FILTERS_GROUP_CLASSES}>
        <FacetGroup title={t.residence} select>
          {(titleId) => (
            <OneChoice
              labelledBy={titleId}
              name="G9"
              all={t.all}
              choices={countries}
              value={draft.G9?.country ?? null}
              onChange={(code) =>
                setDraft((previous) => withCountry(previous, "G9", code))
              }
            />
          )}
        </FacetGroup>
      </div>
      <div className={FILTERS_GROUP_CLASSES}>
        {list("G10", t.refusedSectors, t.refusedSectorsHelp)}
      </div>
      <div className={FILTERS_GROUP_CLASSES}>
        <FacetGroup
          title={t.openIntroductions}
          help={t.openIntroductionsHelp}
          select
        >
          {(titleId) => (
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={IDENTIFIED_OPEN_INTRODUCTIONS_MAX}
              step={1}
              name="G4"
              aria-labelledby={titleId}
              value={draft.G4 ?? ""}
              onChange={(event) =>
                setDraft((previous) =>
                  withOpenLimit(previous, event.target.value),
                )
              }
              className={FACET_SELECT_CLASSES}
            />
          )}
        </FacetGroup>
      </div>
      <div className={FILTERS_GROUP_CLASSES}>
        <FacetGroup
          title={t.proposedToCampaign}
          help={campaignLinked ? undefined : t.proposedNeedsCampaign}
          select
        >
          {(titleId) => (
            <select
              aria-labelledby={titleId}
              name="G5"
              value={proposedChoiceOf(draft)}
              disabled={!campaignLinked}
              onChange={(event) =>
                setDraft((previous) =>
                  withProposedChoice(
                    previous,
                    event.target.value as ProposedChoice,
                  ),
                )
              }
              className={FACET_SELECT_CLASSES}
            >
              <option value="any">{t.proposedAny}</option>
              <option value="yes">{t.proposedYes}</option>
              <option value="no">{t.proposedNo}</option>
            </select>
          )}
        </FacetGroup>
      </div>
      <div className={FILTERS_GROUP_CLASSES}>
        <FacetGroup title={t.neverProposed} help={t.neverProposedHelp}>
          {() => (
            <label className={FACET_CHOICE_CLASSES}>
              <input
                type="checkbox"
                name="G6"
                checked={draft.G6 === true}
                onChange={(event) =>
                  setDraft((previous) =>
                    withNeverProposed(previous, event.target.checked),
                  )
                }
                className={FACET_CHECK_CLASSES}
              />
              <span>{t.neverProposed}</span>
            </label>
          )}
        </FacetGroup>
      </div>
      <p className={FACET_NOTE_CLASSES}>{t.note}</p>
      <p className={FACET_NOTE_CLASSES}>{t.later}</p>
    </IdentifiedView>,
  ];

  return (
    <>
      <div className={CRITERIA_ROW_CLASSES}>
        <FilterBar
          density="bo"
          label={chips.label}
          filtersButton={{
            label: t.pill,
            count: appliedCountOf(applied),
            countLabel: t.activeCount(appliedCountOf(applied)),
            expanded: open,
            onOpen: openDialog,
          }}
          pills={pills}
        />
        <span aria-hidden="true" className={FILTER_BAR_SEPARATOR_CLASSES} />
        <span aria-hidden="true" className={INTERNAL_LABEL_CLASSES}>
          {t.internalBar}
        </span>
        <FilterBar
          density="bo"
          label={t.internalBar}
          pills={[
            summed("G2", profileStatePillOf(applied)),
            summed("G8", ownerPillOf(applied, names)),
          ]}
        />
      </div>
      <FiltersDialog
        open={open}
        onClose={() => {
          setOpen(false);
          setDraft(applied);
        }}
        title={t.pill}
        groups={groups}
        activeCount={appliedCountOf(draft)}
        onApply={() => {
          setOpen(false);
          onApply(draft);
        }}
        onClear={() => setDraft({})}
        applyLabel={t.submit}
        clearLabel={t.reset}
        closeLabel={t.close}
      />
    </>
  );
}
