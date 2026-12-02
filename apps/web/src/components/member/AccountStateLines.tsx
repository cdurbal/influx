// The block of state of the account as both roles draw it in the aside of the shell (docs/mvp/17
// §2.3 "Bloc d'état du compte"; E01.0-S11 to S13, CA04): words and one link with a chevron (C11
// `go`), no pill nor gauge. What it says is decided by the block of each role. The link is the C11
// `ActionLink`, its address the prefixed path of the page: the delegated listener of the group
// (ClientLinks, RUE-A §1) leaves the page unreloaded.
import {
  ACCOUNT_STATE_CLASSES,
  ACCOUNT_STATE_MISSING_CLASSES,
  ACCOUNT_STATE_TITLE_CLASSES,
} from "@/components/member/shell-classes";
import { ActionLink } from "@/components/member/ui/ActionLink";

export type AccountStateLinesProps = {
  /** "Profile: <state>", already translated. */
  state: string;
  /** What is missing, or null when there is nothing to say. */
  missing: string | null;
  /** The way to the profile (`href` with its language prefix), or null once there is none to offer. */
  way: { href: string; label: string } | null;
};

export function AccountStateLines({
  state,
  missing,
  way,
}: AccountStateLinesProps) {
  return (
    <div className={ACCOUNT_STATE_CLASSES}>
      <p className={ACCOUNT_STATE_TITLE_CLASSES}>{state}</p>
      {missing === null ? null : (
        <p className={ACCOUNT_STATE_MISSING_CLASSES}>{missing}</p>
      )}
      {way === null ? null : (
        <ActionLink variant="go" dense href={way.href}>
          {way.label}
        </ActionLink>
      )}
    </div>
  );
}
