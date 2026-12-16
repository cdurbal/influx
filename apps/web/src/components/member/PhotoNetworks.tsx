// The networks laid bottom right of the photo of a card of a search: those a creator declares (the photo card C31 of
// the brand's search) and those a campaign asks for (the card C48 of the creator's feed). A chip per network, its glyph
// decorative and its name written for a screen reader (NetworkIcon: never a glyph alone), the list named by the
// screen. Inert: never a link, never a control.
import { NetworkIcon } from "@/components/member/ui/NetworkIcon";
import {
  PHOTO_NETWORK_CLASSES,
  PHOTO_NETWORK_ICON_CLASSES,
  PHOTO_NETWORKS_CLASSES,
} from "@/components/member/ui/photo-card-classes";

/** One network: its code (`reference.networks`) and its name, already written. */
export type PhotoNetwork = { code: string; name: string };

/** The networks, each once, in the order given; nothing without any. */
export function PhotoNetworks({
  networks,
  label,
}: {
  networks: readonly PhotoNetwork[];
  /** The name of the list for a screen reader: « Réseaux sociaux ». */
  label: string;
}) {
  if (networks.length === 0) {
    return null;
  }
  return (
    <ul
      aria-label={label}
      data-photo-networks=""
      className={PHOTO_NETWORKS_CLASSES}
    >
      {networks.map((network) => (
        <li
          key={network.code}
          data-network={network.code}
          className={PHOTO_NETWORK_CLASSES}
        >
          <NetworkIcon
            code={network.code}
            className={PHOTO_NETWORK_ICON_CLASSES}
          />
          <span className="sr-only">{network.name}</span>
        </li>
      ))}
    </ul>
  );
}

/** The codes of a list, each once, in the order of their first appearance. */
export function distinctCodes(codes: readonly string[]): string[] {
  return [...new Set(codes)];
}
