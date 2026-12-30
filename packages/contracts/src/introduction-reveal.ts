// Contract of the revealed reads of an introduction (docs/mvp/13 RG76, RG77; 11 CA47; 10 RG79; 03 C(9);
// D46; archives/jalons/l4d/modele.md §3, §7). Shared by apps/api and apps/web. One route, a member session, the
// door matching.read_revealed_party() (0427) behind, served only once the identities are revealed:
// - GET /v1/me/introductions/:id/revealed  the brand reads the creator's network lines, layer I by
//   design (handle, pseudonym, profile URL, exact figures, their source and date; 07 RG41 to RG47); the
//   creator reads the first name of the brand's contact, nothing else (03 C(9)).
// A module of its own so that the layer I it declares stays out of every other contract a brand reads
// (TM11.1, apps/api/tests/tm11-identifying-fields.test.ts). Never an e-mail, a phone, a contact URL nor
// a legal identity of either party (D46); no amount, rate nor net estimate (D48, D78).
import { CREATOR_FIGURES_SOURCES } from "./creator-profile.ts";
import { z } from "./zod.ts";

/**
 * A network line of the revealed creator, as the brand reads it (layer I, after the reveal only). Its exact
 * figures are those of creator_social_accounts (0427), so their source is the line's own, never an official one
 * (`CREATOR_FIGURES_SOURCES`); the official audience of a line is matching.read_revealed_audience() (0458).
 */
export const revealedNetworkSchema = z.strictObject({
  networkCode: z.string(),
  isPrimary: z.boolean(),
  handle: z.string().nullable(),
  pseudonym: z.string().nullable(),
  profileUrl: z.string().nullable(),
  followersCount: z.number().int().nonnegative().nullable(),
  postsLast30Days: z.number().int().nonnegative().nullable(),
  avgCommentsPerPost: z.number().int().nonnegative().nullable(),
  avgReachPerPost: z.number().int().nonnegative().nullable(),
  engagementRateBp: z.number().int().nonnegative().nullable(),
  figuresSource: z.enum(CREATOR_FIGURES_SOURCES),
  figuresMeasuredAt: z.iso.datetime().nullable(),
});
export type RevealedNetwork = z.infer<typeof revealedNetworkSchema>;

/**
 * The other party once revealed: on the brand's side the creator's lines (primary first) and no first
 * name; on the creator's side the first name of the brand's contact (null once erased) and no line.
 */
export const revealedPartySchema = z.strictObject({
  introductionId: z.uuid(),
  side: z.enum(["advertiser", "creator"]),
  interlocutorFirstName: z.string().nullable(),
  networks: z.array(revealedNetworkSchema),
});
export type RevealedParty = z.infer<typeof revealedPartySchema>;

/** GET /v1/me/introductions/:id/revealed, 200. */
export const revealedPartyResponseSchema = z.strictObject({
  revealed: revealedPartySchema,
});
export type RevealedPartyResponse = z.infer<typeof revealedPartyResponseSchema>;
