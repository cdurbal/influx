"use client";

// The official connection on the page of a network of step 3 of the profile (D100; archives/jalons/sae, line 04): its own read,
// the block drawn as a group of the page, and the return of the consent screen brought back to this very page.
import { useLocale } from "next-intl";
import { memberStepNetworkHref } from "@/lib/member-paths";
import type { AppLocale } from "@/i18n/routing";
import { SocialConnectionBlock } from "./SocialConnectionBlock";
import { useSocialConnections } from "./use-social-connections";

/** The step of the audiences, which the notice of a connection leads to (D107). */
const AUDIENCE_STEP = 4;

export function SocialConnectionZone({
  lineId,
  networkCode,
  networkParam,
}: {
  lineId: string;
  networkCode: string;
  /** The code of the network as the address names it (`youtube`, `youtube-2`). */
  networkParam: string;
}) {
  const locale = useLocale() as AppLocale;
  const state = useSocialConnections({ enabled: true });
  return (
    <SocialConnectionBlock
      state={state}
      lineId={lineId}
      networkCode={networkCode}
      returnContext="profile_step3_network"
      shareHref={memberStepNetworkHref(
        "accountProfile",
        locale,
        AUDIENCE_STEP,
        networkParam,
      )}
      titleAs="h4"
      showNotice
    />
  );
}
