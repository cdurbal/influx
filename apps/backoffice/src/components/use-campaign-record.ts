"use client";

// What the record of a campaign holds (E17.1; jalons/ruk/modele-archi.md §4, modele-secu.md S3): one logged read
// of the campaign at the opening and after an act, the active logo of its brand, and the photos the agent opened,
// kept for the creator view (E17-Q03). The previous reading stays on screen while the record is read again.
import type { CampaignRecordResponse } from "@influx/contracts/campaign-review";
import type { AccountBrandLogoResponse } from "@influx/contracts/backoffice-accounts";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { messages } from "@/messages/fr";
import { readAccountBrandLogo, readCampaignRecord } from "./backoffice-api";
import { bytesOf } from "./use-review-logo";

const t = messages.campaignRecord;

export type CampaignRecordLoad =
  | { kind: "loading" }
  | { kind: "ok"; record: CampaignRecordResponse }
  | { kind: "error"; message: string };

export function useCampaignRecord(id: string) {
  const router = useRouter();
  const [load, setLoad] = useState<CampaignRecordLoad>({ kind: "loading" });
  const [round, setRound] = useState(0);
  const [logo, setLogo] = useState<{ url: string; blob: Blob } | null>(null);
  const photos = useRef(new Map<string, Blob>());

  useEffect(() => {
    let active = true;
    void readCampaignRecord(id).then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setLoad({ kind: "ok", record: result.data });
      } else if (result.kind === "unauthenticated") {
        router.replace("/");
      } else {
        setLoad({
          kind: "error",
          message: result.code === "not_found" ? t.notFound : t.unavailable,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [id, round, router]);

  const accountId = load.kind === "ok" ? load.record.brand.accountId : null;

  useEffect(() => {
    if (accountId === null) {
      return;
    }
    let active = true;
    let url: string | null = null;
    void readAccountBrandLogo(accountId).then(
      (result: RelayResult<AccountBrandLogoResponse>) => {
        if (!active || result.kind !== "ok" || result.data.logo === null) {
          return;
        }
        try {
          const blob = new Blob([bytesOf(result.data.logo.data)], {
            type: result.data.logo.contentType,
          });
          url = URL.createObjectURL(blob);
          setLogo({ url, blob });
        } catch {
          // a base64 that does not decode: the initials stand for the logo
        }
      },
    );
    return () => {
      active = false;
      if (url !== null) {
        URL.revokeObjectURL(url);
      }
    };
  }, [accountId]);

  const reload = useCallback(() => {
    setLoad((current) =>
      current.kind === "error" ? { kind: "loading" } : current,
    );
    setRound((count) => count + 1);
  }, []);
  const holdPhoto = useCallback((photoId: string, image: Blob) => {
    photos.current.set(photoId, image);
  }, []);
  const photoOf = useCallback(
    (photoId: string) => photos.current.get(photoId) ?? null,
    [],
  );

  return { load, reload, logo, holdPhoto, photoOf };
}
