// The rules of the photos of a campaign that are not apps/api's (docs/mvp/09 RG45; D99; jalons/rug, fix-11): which
// message a failed deposit calls for, what the browser stops before sending, the places in the order of deposit, and
// the texts (every failure has its message in French and in English, none carries a file name, a contact or a price).
// Pure functions, no browser.
import {
  CAMPAIGN_PHOTO_CONFLICT_ISSUES,
  CAMPAIGN_PHOTO_MAX_UPLOAD_BYTES,
  CAMPAIGN_PHOTO_UPLOAD_REJECTIONS,
} from "@influx/contracts/campaign";
import { describe, expect, it } from "vitest";
import {
  campaignPhotoFailureOf,
  campaignPhotoFileProblem,
  focusAfterRemovalOf,
  photosInOrderOf,
  photosKeyOf,
} from "@/components/campaign/campaign-photos-view";
import enCampaign from "@/locales/en/campaign.json" with { type: "json" };
import frCampaign from "@/locales/fr/campaign.json" with { type: "json" };

const A = "0d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10";
const B = "1d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10";
const C = "2d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10";

describe("RUG-fix-11: what the browser stops before sending a photo", () => {
  it("stops an empty file and a file over 8 MiB only; every other size is the API's to judge", () => {
    expect(campaignPhotoFileProblem(0)).toBe("empty");
    expect(campaignPhotoFileProblem(1)).toBeNull();
    expect(
      campaignPhotoFileProblem(CAMPAIGN_PHOTO_MAX_UPLOAD_BYTES),
    ).toBeNull();
    expect(campaignPhotoFileProblem(CAMPAIGN_PHOTO_MAX_UPLOAD_BYTES + 1)).toBe(
      "tooLarge",
    );
  });
});

describe("RUG-fix-11: the failure an answer of the relay stands for", () => {
  it("names the typed reason of a refused image, an unknown one reading as an image that cannot be read", () => {
    for (const reason of CAMPAIGN_PHOTO_UPLOAD_REJECTIONS) {
      expect(
        campaignPhotoFailureOf({ code: "image_rejected", issues: [reason] }),
      ).toBe(reason);
    }
    expect(
      campaignPhotoFailureOf({ code: "image_rejected", issues: ["other"] }),
    ).toBe("undecodable");
    expect(campaignPhotoFailureOf({ code: "image_rejected" })).toBe(
      "undecodable",
    );
  });

  it("names the issue of a 409, the size, the quota, and reads anything else as the service not answering", () => {
    for (const issue of CAMPAIGN_PHOTO_CONFLICT_ISSUES) {
      expect(
        campaignPhotoFailureOf({ code: "conflict", issues: [issue] }),
      ).toBe(issue);
    }
    expect(campaignPhotoFailureOf({ code: "conflict", issues: ["x"] })).toBe(
      "conflict",
    );
    expect(campaignPhotoFailureOf({ code: "conflict" })).toBe("conflict");
    expect(campaignPhotoFailureOf({ code: "payload_too_large" })).toBe(
      "tooLarge",
    );
    expect(campaignPhotoFailureOf({ code: "upload_quota_exceeded" })).toBe(
      "quota",
    );
    for (const code of [undefined, "service_unavailable", "not_found"]) {
      expect(campaignPhotoFailureOf({ code })).toBe("unavailable");
    }
  });

  it("has a message in both languages for every failure, none naming a file, a contact or a price", () => {
    const keys = [
      ...CAMPAIGN_PHOTO_UPLOAD_REJECTIONS,
      ...CAMPAIGN_PHOTO_CONFLICT_ISSUES,
      "tooLarge",
      "quota",
      "conflict",
      "unavailable",
    ];
    for (const copy of [frCampaign, enCampaign]) {
      const errors = copy.photos.errors as Record<string, string>;
      expect(Object.keys(errors).sort()).toEqual([...keys].sort());
      for (const key of keys) {
        expect(errors[key], key).toMatch(/\S/);
        expect(errors[key], key).not.toMatch(/€|\$|\.(?:jpe?g|png|webp)\b/i);
      }
    }
  });
});

describe("RUG-fix-11: the places in the order of deposit (no reordering, D99)", () => {
  const photos = [
    { id: C, position: 3 },
    { id: A, position: 1 },
    { id: B, position: 2 },
  ];

  it("lists the photos by place and keeps the list it was given", () => {
    expect(photosInOrderOf(photos).map((photo) => photo.id)).toEqual([A, B, C]);
    expect(photos[0]?.id).toBe(C);
  });

  it("tells another list from the one held by the places and the identifiers", () => {
    expect(photosKeyOf(photos)).toBe(photosKeyOf(photosInOrderOf(photos)));
    expect(photosKeyOf(photos)).not.toBe(photosKeyOf(photos.slice(1)));
    expect(photosKeyOf([])).toBe("");
  });

  it("sends the focus to the photo now at the place of the one removed, else the one before, else nobody", () => {
    expect(focusAfterRemovalOf([A, B, C], [A, C], B)).toBe(C);
    expect(focusAfterRemovalOf([A, B, C], [A, B], C)).toBe(B);
    expect(focusAfterRemovalOf([A], [], A)).toBeNull();
  });
});
