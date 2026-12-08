// The deliverables of a campaign as step 2 holds them (docs/mvp/17 §4.3; 09 RG34 to RG37; jalons/rug, commit 03,
// modele-po.md E07-Q6, modele-ux.md §2): the networks ticked, a quantity per format, and the lines the API takes made of
// them. A format of a network unticked is not sent (a line leaves the charge with its network) but stays here, in the
// memory of the page, so that ticking the network again brings it back (RU-32); nothing is promised after a reload,
// which holds what the API stored. The formats without network (UGC, delivered to the brand) go with any network (RG36):
// the line of one carries a network, the one it already had while that network stays ticked, else the first ticked.
// Pure functions, unit-tested (tests/campaign-deliverables.test.ts): the screen only draws. The bounds are the domain's
// (20 pieces here, 10 lines in the picker's cap), never restated. No amount, rate or price (D48, D78).
import type { CampaignReferences } from "@influx/contracts/campaign";
import { CAMPAIGN_DELIVERABLE_QUANTITY_MAX } from "./campaign-domain";
import type { DeliverableDraft } from "./campaign-view";

/** What the API says of the formats: a code and its network, none for a UGC format. */
export type DeliverableFormat = CampaignReferences["formats"][number];

/** The identifier of the group of the formats with no network, in the picker and in the announcements. */
export const UGC_GROUP_ID = "ugc";

/** What step 2 remembers while the page stays open. */
export type DeliverablesMemory = {
  /** The networks ticked, as codes. */
  ticked: readonly string[];
  /** The quantity of each format, by `network/format` (`ugc/format` for a UGC format): the unticked ones included. */
  quantities: Readonly<Record<string, number>>;
  /** The network the line of each UGC format had, by format code. */
  ugcNetworks: Readonly<Record<string, string>>;
};

function keyOf(format: DeliverableFormat, networkCode: string): string {
  return `${format.networkCode === null ? UGC_GROUP_ID : networkCode}/${format.code}`;
}

/** The memory a campaign starts with: what the API stored, its networks ticked. */
export function deliverablesMemoryOf(
  lines: readonly DeliverableDraft[],
  formats: readonly DeliverableFormat[],
): DeliverablesMemory {
  const ticked: string[] = [];
  const quantities: Record<string, number> = {};
  const ugcNetworks: Record<string, string> = {};
  for (const line of lines) {
    const format = formats.find((entry) => entry.code === line.formatCode);
    if (format === undefined || line.networkCode === "") {
      continue;
    }
    if (!ticked.includes(line.networkCode)) {
      ticked.push(line.networkCode);
    }
    quantities[keyOf(format, line.networkCode)] = line.quantity;
    if (format.networkCode === null) {
      ugcNetworks[format.code] = line.networkCode;
    }
  }
  return { ticked, quantities, ugcNetworks };
}

/** The quantity asked of a format of a network (0 for none). */
export function quantityOf(
  memory: DeliverablesMemory,
  groupId: string,
  formatCode: string,
): number {
  return memory.quantities[`${groupId}/${formatCode}`] ?? 0;
}

/** The network the line of a UGC format carries: its own while ticked, else the first one ticked, else its own. */
function networkOfUgc(
  memory: DeliverablesMemory,
  formatCode: string,
  networks: readonly string[],
): string | null {
  const own = memory.ugcNetworks[formatCode];
  if (own !== undefined && memory.ticked.includes(own)) {
    return own;
  }
  const first = networks.find((code) => memory.ticked.includes(code));
  return first ?? own ?? null;
}

/**
 * The lines the API takes (RG36): a format of a network ticked whose quantity is above zero, in the order of the
 * networks then of the formats the API serves, then the UGC formats. A network unticked sends nothing.
 */
export function deliverableLinesOf(
  memory: DeliverablesMemory,
  networks: readonly string[],
  formats: readonly DeliverableFormat[],
): DeliverableDraft[] {
  const lines: DeliverableDraft[] = [];
  for (const network of networks) {
    if (!memory.ticked.includes(network)) {
      continue;
    }
    for (const format of formats) {
      const quantity = quantityOf(memory, network, format.code);
      if (format.networkCode === network && quantity > 0) {
        lines.push({
          networkCode: network,
          formatCode: format.code,
          quantity,
        });
      }
    }
  }
  for (const format of formats) {
    const quantity = quantityOf(memory, UGC_GROUP_ID, format.code);
    if (format.networkCode !== null || quantity <= 0) {
      continue;
    }
    const network = networkOfUgc(memory, format.code, networks);
    if (network !== null) {
      lines.push({ networkCode: network, formatCode: format.code, quantity });
    }
  }
  return lines;
}

/** The memory after the networks ticked change; the quantities stay, the unticked ones included. */
export function withTicked(
  memory: DeliverablesMemory,
  ticked: readonly string[],
): DeliverablesMemory {
  return { ...memory, ticked };
}

/**
 * The memory after the quantity of a format changes, within the bounds of the domain (0 to 20): a UGC format keeps the
 * network of its line, or takes the first one ticked when it had none.
 */
export function withQuantity(
  memory: DeliverablesMemory,
  groupId: string,
  formatCode: string,
  quantity: number,
  networks: readonly string[],
): DeliverablesMemory {
  const bounded = Math.min(
    Math.max(0, Math.trunc(quantity)),
    CAMPAIGN_DELIVERABLE_QUANTITY_MAX,
  );
  const next = {
    ...memory,
    quantities: { ...memory.quantities, [`${groupId}/${formatCode}`]: bounded },
  };
  if (groupId !== UGC_GROUP_ID || bounded === 0) {
    return next;
  }
  const network = networkOfUgc(next, formatCode, networks);
  return network === null
    ? next
    : { ...next, ugcNetworks: { ...next.ugcNetworks, [formatCode]: network } };
}

/** One group of formats as the picker draws it: a network ticked, or the formats with no network. */
export type DeliverableGroup = {
  /** The network code, or `UGC_GROUP_ID`. */
  id: string;
  /** The codes of its formats, in the order the API serves them. */
  formats: string[];
};

/**
 * The groups to draw (E07-Q6): a group per network ticked that has formats, then the UGC group once a network is ticked
 * or a UGC format has a quantity.
 */
export function deliverableGroupsOf(
  memory: DeliverablesMemory,
  networks: readonly string[],
  formats: readonly DeliverableFormat[],
): DeliverableGroup[] {
  const groups: DeliverableGroup[] = networks
    .filter((network) => memory.ticked.includes(network))
    .map((network) => ({
      id: network,
      formats: formats
        .filter((format) => format.networkCode === network)
        .map((format) => format.code),
    }))
    .filter((group) => group.formats.length > 0);
  const ugc = formats
    .filter((format) => format.networkCode === null)
    .map((format) => format.code);
  const ugcChosen = ugc.some(
    (code) => quantityOf(memory, UGC_GROUP_ID, code) > 0,
  );
  if (ugc.length > 0 && (memory.ticked.length > 0 || ugcChosen)) {
    groups.push({ id: UGC_GROUP_ID, formats: ugc });
  }
  return groups;
}
