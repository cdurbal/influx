"use client";

// What the campaign search of a creator draws its choices from (docs/mvp/11 RG27, RG31; D129 (3)), read once at the
// mount: the creator's own profile, for the active codes of the reference lists it serves (`references`: topics,
// formats and their networks; the labels are the front's, 04 R8) and for his declared topics, and his network lines,
// for the pill « Mes réseaux ». Neither read ever blocks the search: a list that does not load leaves the dialog
// saying so, a pill without its values is not drawn. Nothing is decided here (feed* helpers of open-campaigns-view.ts).
import { useCallback, useEffect, useState } from "react";
import {
  readCreatorNetworks,
  readCreatorProfile,
} from "@/components/creator-profile/creator-profile-api";
import type { SourceState } from "@/components/creator-search/use-search-sources";
import {
  feedOwnValuesOf,
  feedReferencesOf,
  type FeedOwnValues,
  type FeedReferences,
} from "./open-campaigns-view";

type FeedSources = { references: FeedReferences; own: FeedOwnValues };

async function readFeedSources(): Promise<FeedSources | null> {
  const [profile, networks] = await Promise.all([
    readCreatorProfile(),
    readCreatorNetworks(),
  ]);
  if (profile.kind !== "ok") {
    return null;
  }
  return {
    references: feedReferencesOf(profile.data.references),
    // the lines unread: no pill « Mes réseaux », the topics still offered
    own: feedOwnValuesOf(
      profile.data,
      networks.kind === "ok" ? networks.data.lines : [],
    ),
  };
}

export function useFeedSources(): {
  references: SourceState<FeedReferences>;
  own: FeedOwnValues | null;
  reload: () => void;
} {
  const [state, setState] = useState<SourceState<FeedSources>>({
    phase: "loading",
  });
  const load = useCallback(async () => {
    const value = await readFeedSources();
    setState(value === null ? { phase: "failed" } : { phase: "ready", value });
  }, []);
  useEffect(() => {
    // The read starts once, at the mount; its answer is the state of the choices.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  const reload = useCallback(() => {
    setState({ phase: "loading" });
    void load();
  }, [load]);
  return {
    references:
      state.phase === "ready"
        ? { phase: "ready", value: state.value.references }
        : state,
    own: state.phase === "ready" ? state.value.own : null,
    reload,
  };
}
