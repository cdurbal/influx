"use client";

// The flow of the button of « Publier » and of the switch « visible dans la recherche » (docs/mvp/17 §5.2;
// 07 RG4, RG5, RG8, RG10, RG90; jalons/l2g, commit 13; jalons/ruh, line 12: the one click that sends the
// profile and the verification requests prepared on step 3, G1 to G7), outside the components (CLAUDE.md
// §5). One click, one call: a second click while the first runs sends nothing (G7). The API answers what
// is still missing and the refusal of each request, and then nothing was written (all or nothing, G6), or
// submits everything; the screen shows which and where to correct. Nothing is decided here: the list, the
// refusals, the status and the switch are the API's answer.
import type { SubmitCreatorProfileResponse } from "@influx/contracts/creator-profile";
import type { SentView } from "./network-check-view";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  saveCreatorVisibility,
  submitCreatorProfile,
} from "./creator-profile-api";

/** What the last click on the button left: nothing, the list of what is missing, a submission, a failure. */
export type SubmitActivity =
  | { kind: "idle" }
  | { kind: "submitting" }
  /**
   * Nothing was sent (G6): the API named what the profile still misses (the live list of the profile is shown, with
   * its links) or the requests it refused, each with its code.
   */
  | {
      kind: "refused";
      missing: SubmitCreatorProfileResponse["missing"];
      refusals: SubmitCreatorProfileResponse["refusals"];
    }
  | { kind: "submitted"; view: SentView }
  | { kind: "failed" };

export type VisibilityActivity =
  | { kind: "idle" }
  /** The value being saved: the switch shows it at once, the API's answer confirms it. */
  | { kind: "saving"; value: boolean }
  /** The API answered: the live region of the switch says so (L2GU-6). */
  | { kind: "saved" }
  | { kind: "failed" };

export type CreatorPublicationState = {
  submit: SubmitActivity;
  visibility: VisibilityActivity;
  /** Sends the profile with the requests named; `view` is what the confirmation will say once it is sent. */
  publish: (requestIds: readonly string[], view: SentView) => void;
  setSearchable: (value: boolean) => void;
};

export function useCreatorPublication(options: {
  /** The session ended: the shell shows "signed out". */
  onSignedOut: () => void;
  /** The profile changed under a gesture (its state, the list of what is missing): read it again. */
  onChanged: () => Promise<void>;
  /** The switch is the API's answer: the profile the screen holds takes it. */
  onSearchable: (value: boolean) => void;
  /** The button found something missing: go to the first field (the screen knows the anchors). */
  onMissing: (missing: SubmitCreatorProfileResponse["missing"]) => void;
}): CreatorPublicationState {
  const [submit, setSubmit] = useState<SubmitActivity>({ kind: "idle" });
  const [visibility, setVisibility] = useState<VisibilityActivity>({
    kind: "idle",
  });
  const busy = useRef(false);
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);

  const publish = useCallback(
    async (requestIds: readonly string[], view: SentView): Promise<void> => {
      if (busy.current) {
        return;
      }
      busy.current = true;
      setSubmit({ kind: "submitting" });
      const result = await submitCreatorProfile(requestIds);
      if (result.kind === "ok") {
        await callbacks.current.onChanged();
        const { missing, refusals } = result.data;
        if (missing.length > 0 || refusals.length > 0) {
          setSubmit({ kind: "refused", missing, refusals });
          if (missing.length > 0) {
            callbacks.current.onMissing(missing);
          }
        } else {
          setSubmit({ kind: "submitted", view });
        }
      } else if (result.kind === "unauthenticated") {
        callbacks.current.onSignedOut();
      } else {
        // A 409 says the profile is no longer open to a submission (a decision came meanwhile).
        if (result.code === "conflict") {
          await callbacks.current.onChanged();
        }
        setSubmit({ kind: "failed" });
      }
      busy.current = false;
    },
    [],
  );

  const setSearchable = useCallback(async (value: boolean): Promise<void> => {
    setVisibility({ kind: "saving", value });
    const result = await saveCreatorVisibility(value);
    if (result.kind === "ok") {
      callbacks.current.onSearchable(result.data.isSearchable);
      setVisibility({ kind: "saved" });
    } else if (result.kind === "unauthenticated") {
      callbacks.current.onSignedOut();
    } else {
      setVisibility({ kind: "failed" });
    }
  }, []);

  return {
    submit,
    visibility,
    publish: (requestIds, view) => void publish(requestIds, view),
    setSearchable: (value) => void setSearchable(value),
  };
}
