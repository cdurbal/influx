// SAH-T4 (docs/mvp/jalons/sah/modele.md §1, §2): how a served score is drawn. The five statuses give their shape, a
// score without a value is never a 0 (D120), confidence and period are joined to a note (D117), and the codes keep the
// order the API served. Pure module, no browser.
import { describe, expect, it } from "vitest";
import {
  SCORE_EXPLANATION_CODES,
  SCORE_STATUSES,
  type ScoreStatus,
} from "@influx/contracts/scoring";
import {
  explanationKeysOf,
  scoreDisplayViewOf,
  scoreTextsOf,
  type ScoreTranslate,
  type ServedScore,
} from "@/components/member/ui/score-display-view";

const PERIOD = { periodStart: "2026-05-01", periodEnd: "2026-05-31" };

const served = (
  status: ScoreStatus,
  value: number | null,
  confidence: ServedScore["confidence"] = "high",
): ServedScore => ({ status, value, confidence, ...PERIOD });

/** A translation that writes its key and its values: the keys are what the view decides. */
const translate: ScoreTranslate = (key, values) =>
  values === undefined ? key : `${key}|${JSON.stringify(values)}`;
const day = (iso: string) => `day:${iso}`;

describe("SAH-T4: the shape of each status", () => {
  const SHAPES: readonly [ScoreStatus, string, string, string | null][] = [
    ["computed", "success", "circle-check", "calculated"],
    ["partial", "info", "circle-dashed", "calculated"],
    ["stale", "warning", "clock", "to_refresh"],
  ];
  it.each(SHAPES)(
    "%s has a value, a %s tone, the %s icon and a %s band",
    (status, tone, icon, band) => {
      const view = scoreDisplayViewOf(served(status, 82));
      expect(view).toMatchObject({ status, tone, icon, band, value: 82 });
      expect(view.statusNoteKey).toBeNull();
    },
  );

  it("draws insufficient_data with a neutral hourglass, no value, no band and its sentence", () => {
    const view = scoreDisplayViewOf(served("insufficient_data", null, "none"));
    expect(view).toMatchObject({
      tone: "neutral",
      icon: "hourglass",
      value: null,
      band: null,
      statusNoteKey: "scores.statusNote.insufficient_data",
      confidence: null,
    });
  });

  it("draws unverified as neutral, never an error, with no value, no band and its sentence", () => {
    const view = scoreDisplayViewOf(served("unverified", null, "none"));
    expect(view).toMatchObject({
      tone: "neutral",
      icon: "circle-dashed",
      value: null,
      band: null,
      statusNoteKey: "scores.statusNote.unverified",
    });
    expect(view.tone).not.toBe("error");
  });

  it("gives each of the five statuses a tone, an icon and a word of its own key", () => {
    expect(new Set(SCORE_STATUSES).size).toBe(5);
    for (const status of SCORE_STATUSES) {
      const view = scoreDisplayViewOf(
        served(
          status,
          status === "unverified" || status === "insufficient_data" ? null : 50,
        ),
      );
      expect(view.status).toBe(status);
      const texts = scoreTextsOf(
        served(status, view.value),
        "trust",
        translate,
        day,
      );
      expect(texts.status).toBe(`scores.status.${status}`);
    }
  });
});

describe("SAH-T4: no value is never a zero (D120)", () => {
  it("keeps a served 0 as a value of a calculated score, and a null as no value", () => {
    expect(scoreDisplayViewOf(served("computed", 0)).value).toBe(0);
    expect(scoreDisplayViewOf(served("partial", null)).value).toBeNull();
    expect(scoreDisplayViewOf(served("partial", null)).band).toBeNull();
  });

  it("shows no number for a status without value, whatever the payload holds", () => {
    expect(scoreDisplayViewOf(served("unverified", 0)).value).toBeNull();
    expect(
      scoreDisplayViewOf(served("insufficient_data", 40)).value,
    ).toBeNull();
    expect(scoreDisplayViewOf(served("insufficient_data", 40)).band).toBeNull();
  });

  it("writes the value sentence of a score with a value alone", () => {
    const valued = scoreTextsOf(
      served("computed", 82),
      "trust",
      translate,
      day,
    );
    expect(valued.value).toBe('scores.value|{"value":82}');
    const valueless = scoreTextsOf(
      served("unverified", null, "none"),
      "trust",
      translate,
      day,
    );
    expect(valueless.value).toBeNull();
    expect(valueless.statusNote).toBe("scores.statusNote.unverified");
  });
});

describe("SAH-T4: confidence and period are joined to the note (D117)", () => {
  it("joins the confidence word and its sentence as the tip, and the period as a line of its own", () => {
    const texts = scoreTextsOf(
      served("computed", 82, "medium"),
      "performance",
      translate,
      day,
    );
    expect(texts.confidence).toBe("scores.confidence.medium");
    expect(texts.period).toBe(
      'scores.period|{"start":"day:2026-05-01","end":"day:2026-05-31"}',
    );
    expect(texts.tip).toEqual(["scores.confidence.hint.medium"]);
  });

  it("keeps the sentence of a tip distinct for every level, the period staying out of it", () => {
    const sentences = (["low", "medium", "high"] as const).map((level) => {
      const { tip } = scoreTextsOf(
        served("stale", 60, level),
        "trust",
        translate,
        day,
      );
      expect(tip).toHaveLength(1);
      return tip[0];
    });
    expect(new Set(sentences).size).toBe(3);
  });

  it("gives a period to every note joined to a confidence, and none to a format, a null value or the confidence none", () => {
    for (const level of ["low", "medium", "high"] as const) {
      const { period } = scoreTextsOf(
        served("computed", 70, level),
        "trust",
        translate,
        day,
      );
      expect(period).toContain("scores.period|");
    }
    expect(
      scoreTextsOf({ status: "computed", value: 64 }, "format", translate, day)
        .period,
    ).toBeNull();
    expect(
      scoreTextsOf(
        served("insufficient_data", null, "low"),
        "trust",
        translate,
        day,
      ).period,
    ).toBeNull();
    expect(
      scoreTextsOf(served("computed", 70, "none"), "trust", translate, day)
        .period,
    ).toBeNull();
  });

  it("joins none without a value, and never the confidence none", () => {
    const none = scoreTextsOf(
      served("computed", 70, "none"),
      "trust",
      translate,
      day,
    );
    expect(none.confidence).toBeNull();
    expect(none.tip).toEqual([]);
    expect(none.period).toBeNull();
    const valueless = scoreTextsOf(
      served("insufficient_data", null, "low"),
      "performance",
      translate,
      day,
    );
    expect(valueless.confidence).toBeNull();
    expect(valueless.tip).toEqual([]);
  });

  it("draws a format score, which serves neither a confidence nor a period, without a tip", () => {
    const view = scoreDisplayViewOf({ status: "computed", value: 64 });
    expect(view.confidence).toBeNull();
    expect(view.value).toBe(64);
    const texts = scoreTextsOf(
      { status: "computed", value: 64 },
      "format",
      translate,
      day,
    );
    expect(texts.kind).toBe("scores.kind.format");
    expect(texts.tip).toEqual([]);
    expect(texts.period).toBeNull();
  });

  it("names the label of each kind", () => {
    for (const kind of ["trust", "performance", "format"] as const) {
      expect(
        scoreTextsOf(served("computed", 1), kind, translate, day).kind,
      ).toBe(`scores.kind.${kind}`);
    }
  });

  it("gives the overall score no label, its card title names it", () => {
    expect(
      scoreTextsOf(served("computed", 1), "global", translate, day).kind,
    ).toBeNull();
  });
});

describe("SAH-T4: the matrix of the five statuses and the four confidences", () => {
  const CONFIDENCES = ["none", "low", "medium", "high"] as const;
  const VALUELESS: readonly ScoreStatus[] = ["insufficient_data", "unverified"];

  it("draws a number, a band and a tip only for a score with a value, and the tip only from a confidence that is not none", () => {
    for (const status of SCORE_STATUSES) {
      for (const confidence of CONFIDENCES) {
        // the payload holds 0 for a score with no value: it is never drawn (D120)
        const value = VALUELESS.includes(status) ? 0 : 55;
        const view = scoreDisplayViewOf(served(status, value, confidence));
        const texts = scoreTextsOf(
          served(status, value, confidence),
          "trust",
          translate,
          day,
        );
        const label = `${status}/${confidence}`;
        if (VALUELESS.includes(status)) {
          expect(view.value, label).toBeNull();
          expect(view.band, label).toBeNull();
          expect(texts.value, label).toBeNull();
          expect(texts.confidence, label).toBeNull();
          expect(texts.tip, label).toEqual([]);
          expect(texts.statusNote, label).toBe(`scores.statusNote.${status}`);
        } else {
          expect(view.value, label).toBe(55);
          expect(view.band, label).not.toBeNull();
          expect(texts.statusNote, label).toBeNull();
          expect(texts.tip, label).toHaveLength(confidence === "none" ? 0 : 1);
        }
      }
    }
  });

  it("writes a word of its own for each status and a band of its own for a score to refresh, none shared with a calculated one", () => {
    const words = SCORE_STATUSES.map(
      (status) =>
        scoreTextsOf(
          served(status, VALUELESS.includes(status) ? null : 40),
          "performance",
          translate,
          day,
        ).status,
    );
    expect(new Set(words).size).toBe(SCORE_STATUSES.length);
    expect(scoreDisplayViewOf(served("stale", 40)).band).toBe("to_refresh");
    expect(scoreDisplayViewOf(served("partial", 40)).band).toBe("calculated");
    expect(scoreDisplayViewOf(served("computed", 40)).band).toBe("calculated");
    // two neutral statuses are told apart by their word and their sentence, not by the tone alone
    const [hourglass, dashed] = VALUELESS.map((status) =>
      scoreDisplayViewOf(served(status, null, "none")),
    );
    expect(hourglass?.tone).toBe(dashed?.tone);
    expect(hourglass?.icon).not.toBe(dashed?.icon);
    expect(hourglass?.statusNoteKey).not.toBe(dashed?.statusNoteKey);
  });
});

describe("SAH-T4: the codes keep the order the API served", () => {
  it("keeps the served order, whatever it is", () => {
    const served = [
      "trust.integrity.steady",
      "trust.ownership.official",
      "trust.data.api_full",
    ] as const;
    expect(explanationKeysOf(served)).toEqual([
      "scores.code.trust.integrity.steady",
      "scores.code.trust.ownership.official",
      "scores.code.trust.data.api_full",
    ]);
    expect(explanationKeysOf([...served].reverse())).toEqual(
      explanationKeysOf(served).reverse(),
    );
  });

  it("turns every code of the contract into a nested key of its own", () => {
    const keys = explanationKeysOf(SCORE_EXPLANATION_CODES);
    expect(new Set(keys).size).toBe(SCORE_EXPLANATION_CODES.length);
    expect(keys.every((key) => key.startsWith("scores.code."))).toBe(true);
  });
});
