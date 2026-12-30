import type { CreatorPublicFiguresSource } from "@influx/contracts/creator-projection";
import type { ComponentType } from "react";
import {
  BadgeCheckIcon,
  ClockIcon,
  HourglassIcon,
  RepeatIcon,
} from "@/components/ui/icons";
import { InfoTip } from "./InfoTip";
import type { PassThroughProps } from "./pass-through";
import { provenanceViewOf, type ProvenanceIcon } from "./provenance-view";
import { StatusBadge } from "./StatusBadge";

type MarkIcon = ComponentType<{ className?: string; "aria-hidden"?: "true" }>;

const ICONS: Readonly<Record<ProvenanceIcon, MarkIcon>> = {
  clock: ClockIcon,
  "badge-check": BadgeCheckIcon,
  repeat: RepeatIcon,
  hourglass: HourglassIcon,
};

export type ProvenanceMarkProps = {
  /** The source as the API served it: this component derives nothing from it but an icon and a tone. */
  source: CreatorPublicFiguresSource;
  /** The words already composed, source and date (« Déclarés par le créateur · chiffres au 12 mars 2026 »). */
  text: string;
  /** What the brand's page adds on a declared line and on one to refresh (RUH R1); absent on the creator's own preview. */
  tip?: readonly string[];
};

/**
 * The provenance of some figures (RG-CONF02, D114): an icon hidden from a screen reader and the words that say the
 * source and the date, in the tone of the source; never the colour or the icon alone. With `tip`, the words are the
 * trigger of an `InfoTip`.
 */
export function ProvenanceMark({
  source,
  text,
  tip,
  ...rest
}: ProvenanceMarkProps & PassThroughProps) {
  const { icon, tone } = provenanceViewOf(source);
  const mark = (
    <StatusBadge
      tone={tone}
      variant="text"
      icon={ICONS[icon]}
      {...(tip === undefined ? rest : {})}
      data-provenance={source}
    >
      {text}
    </StatusBadge>
  );
  return tip === undefined || tip.length === 0 ? (
    mark
  ) : (
    <InfoTip tip={tip} {...rest}>
      {mark}
    </InfoTip>
  );
}
