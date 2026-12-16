"use client";

// The photos of a campaign, on the decision screen of queue 7 and on the record of the campaign (D99 (b), founder
// 2026-12-08: « même contrôle que les visuels des créateurs »; docs/mvp/09 RG5, RG45; jalons/rug/fix-10.md). The
// human control is the examination of the campaign itself: the agent sees the photos before he decides, and refuses
// one that carries a contact, a code to scan or an amount by the reasons that already exist. Nothing is read by the
// opening of the screen: each photo is a button, the read is the agent's gesture, journaled one line per photo by
// apps/api, and a failed read is a sentence that blocks nothing (`CreatorVisual`, the model of the visuals). Only
// the holder of the live claim reads on the entry; the record reads for any agent. No file name, no key, no amount.
import type { CampaignPhoto } from "@influx/contracts/campaign";
import type { CampaignPhotoReadContext } from "@influx/contracts/campaign-review";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import type { CampaignAgentPhotoResponse } from "@influx/contracts/campaign-review";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { readCampaignPhoto } from "./backoffice-api";
import { SECTION_CLASSES, SECTION_TITLE } from "./bo-classes";
import { CreatorVisual } from "./CreatorVisual";
import { Section } from "./ui/Section";

const t = messages.campaignReview.photos;

/** How the reader reads: by the gesture in a context of the register, or (a sentence instead of a button) not at all. */
export type PhotosReading =
  | { kind: "read"; context: CampaignPhotoReadContext }
  | { kind: "holder-only" }
  | { kind: "closed" };

/** The photo comes as the image itself; `CreatorVisual` reads `{ image }`, as the visuals of a profile come. */
async function readAsImage(
  read: Promise<RelayResult<CampaignAgentPhotoResponse>>,
): Promise<RelayResult<{ image: CampaignAgentPhotoResponse }>> {
  const result = await read;
  return result.kind === "ok"
    ? { kind: "ok", data: { image: result.data } }
    : result;
}

export function CampaignPhotosBlock({
  campaignId,
  photos,
  reading,
  nested = false,
}: {
  campaignId: string;
  photos: readonly CampaignPhoto[];
  reading: PhotosReading;
  /** A part of the « Campagne » section of the decision screen (RUJ-07), not a card of its own (the record). */
  nested?: boolean;
}) {
  const reviewing =
    reading.kind === "holder-only" ||
    (reading.kind === "read" && reading.context === "review_entry");
  const content = (
    <>
      {photos.length === 0 ? (
        <p className="text-sm text-text-primary">{t.none}</p>
      ) : (
        <>
          <p className={HELP_CLASSES}>
            {t.lead}
            {reviewing ? ` ${t.reviewLead}` : ""}
          </p>
          {reading.kind === "read" ? null : (
            <p className="text-sm text-text-primary">
              {reading.kind === "closed" ? t.closed : t.holderOnly}
            </p>
          )}
          <ul className="flex flex-col gap-4">
            {photos.map((photo) => {
              const position = t.order(photo.position);
              return (
                <li
                  key={photo.id}
                  data-photo={photo.id}
                  className="flex flex-col gap-2"
                >
                  <p className="text-sm font-semibold text-text-primary">
                    {position}
                  </p>
                  {reading.kind === "read" ? (
                    <CreatorVisual
                      read={() =>
                        readAsImage(
                          readCampaignPhoto(
                            campaignId,
                            photo.id,
                            reading.context,
                          ),
                        )
                      }
                      position={position}
                      alt={t.alt(position)}
                      texts={t}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
  return nested ? (
    <Section variant="bo" as="h3" title={t.title(photos.length)}>
      {content}
    </Section>
  ) : (
    <section aria-labelledby="campaign-photos" className={SECTION_CLASSES}>
      <h2 id="campaign-photos" className={SECTION_TITLE}>
        {t.title(photos.length)}
      </h2>
      {content}
    </section>
  );
}
