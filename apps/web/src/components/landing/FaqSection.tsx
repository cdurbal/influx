import { getTranslations } from "next-intl/server";
import { mutedTitleTags } from "@/components/ui/rich-text";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { LANDING_SECTION_ANCHORS } from "./landing-sections";
import { StudioAccordion, type StudioAccordionItem } from "./StudioAccordion";

// Order fixed by 02 §3.16.
const QUESTION_IDS = [
  "signupCost",
  "commission",
  "payment",
  "currency",
  "openCountries",
  "hiddenHandles",
  "messaging",
  "eligibility",
] as const;

/**
 * Section 9 (Concept 2 — Studio): sticky editorial intro column beside eight Studio-boxed
 * FAQ accordion items, all closed on load.
 */
export async function FaqSection() {
  const t = await getTranslations("landing.faq");
  const items: StudioAccordionItem[] = QUESTION_IDS.map((id) => ({
    id,
    title: t(`items.${id}.question`),
    content: <p>{t(`items.${id}.answer`)}</p>,
  }));

  return (
    <section
      id={LANDING_SECTION_ANCHORS.faq}
      aria-labelledby="faq-title"
      data-studio-section="faq"
      className="border-b-(length:--border-width-thin) border-border-subtle bg-surface-page"
    >
      <div className="mx-auto grid max-w-(--container-max) grid-cols-1 gap-section-header px-page-gutter py-section-block lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-4">
          <div className="flex flex-col gap-6 lg:sticky lg:top-(--sticky-top-offset)">
            <SectionHeader
              titleId="faq-title"
              overline={t("overline")}
              title={t.rich("title", mutedTitleTags)}
              lead={t("lead")}
              alignStart
            />
          </div>
        </div>
        <div className="lg:col-span-8">
          <StudioAccordion idPrefix="faq" items={items} />
        </div>
      </div>
    </section>
  );
}
