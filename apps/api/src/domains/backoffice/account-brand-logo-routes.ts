// The active logo of a brand account, for the record of a campaign and of an account (RUD-05; jalons/rud/
// modele-archi.md §5 E17-Q02; modele-secu.md S-10; 03 C(39); 18 T14). Backoffice surface; the aal2 guard of
// server.ts runs first, then the handler reads through withBackofficeSession() (agent and admin alike).
//   GET /v1/bo/accounts/:id/brand-logo
// - (a) the member account `:id` is read first: unknown, internal, the caller's own and a creator are one
//   and the same 404 (S-10, T14.3, T14.4);
//   (b) the ACTIVE logo row is read in the same transaction; none is `{ logo: null }`;
//   (c) the object is read from Storage by the key of the row after the COMMIT and relayed as JSON, bytes in
//   base64 like the member route; never the key nor an address of Storage.
// - The active logo is the public object a creator sees on an open campaign: no journal line. A logo in
//   review stays on the journaled route of queue 1 (GET /v1/bo/queues/profiles-advertiser/entries/:id/logo).
// - Every answer is `Cache-Control: no-store` and `nosniff`: it carries a member's image.
import {
  accountBrandLogoResponseSchema,
  accountParamsSchema,
  type AccountBrandLogoResponse,
  type AccountParams,
} from "@influx/contracts/backoffice-accounts";
import type { ApiDatabase } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import type { ObjectStore } from "../../platform/storage.ts";
import { withBackofficeSession } from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { BRAND_LOGO_BUCKET, brandLogoOf } from "../profiles/brand-logo.ts";
import { memberAccountTargetOf } from "./account-record/repository.ts";
import {
  readActiveBrandLogo,
  type ActiveBrandLogoObject,
} from "./account-brand/repository.ts";

export type BackofficeAccountBrandLogoDependencies = {
  database: ApiDatabase;
  store: ObjectStore;
};

export function registerBackofficeAccountBrandLogoRoutes(
  app: IdentityApp,
  dependencies: BackofficeAccountBrandLogoDependencies,
): void {
  const { database, store } = dependencies;

  app.get(
    "/v1/bo/accounts/:id/brand-logo",
    {
      schema: {
        params: accountParamsSchema,
        response: { 200: accountBrandLogoResponseSchema },
      },
    },
    async (request, reply): Promise<AccountBrandLogoResponse> => {
      void reply.header("cache-control", "no-store");
      void reply.header("x-content-type-options", "nosniff");
      const accountId = (request.params as AccountParams).id.toLowerCase();
      const object: ActiveBrandLogoObject | null = await withBackofficeSession(
        database,
        request,
        reply,
        async (tx) => {
          const target = await memberAccountTargetOf(tx, accountId);
          // S-10: unknown, internal, the caller's own and a creator answer alike
          if (target === null || target.role !== "advertiser") {
            throw new ApiError("not_found");
          }
          return readActiveBrandLogo(tx, accountId);
        },
      );
      if (object === null) {
        return { logo: null };
      }
      // (c) the object, by the key of the database: never named by the client (T9.3)
      const read = await store.read(BRAND_LOGO_BUCKET, object.objectKey);
      if (!read.ok) {
        request.log.error(
          {
            reason: read.reason,
            status: read.status,
            errorCode: read.errorCode,
          },
          "backoffice.brand_logo.read_failed",
        );
        throw new ApiError("service_unavailable");
      }
      if (read.value === null) {
        // a row without its object: a person looks (D60 error line); the record shows no logo
        request.log.error({}, "backoffice.brand_logo.object_missing");
        return { logo: null };
      }
      return { logo: brandLogoOf(read.value, object) };
    },
  );
}
