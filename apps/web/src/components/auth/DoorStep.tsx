"use client";

// The choice of door (docs/mvp/05 RG1, RG3; 17 §3; E11.1): brand or creator, chosen BEFORE screen 1, or
// when "Change" is pressed on screens 1 and 3, or after the code on the sign-in page when the
// address has no account yet. A choice only: nothing is sent, nothing is created (RG5).
// A door is a card that is a BUTTON (RUE-A §1, E11-Q14): choosing changes the step, not the page, and a link
// would remount the journey and lose the invitation read from the address. The audience is the description.
import type { SignupDoor } from "@influx/contracts/auth";
import { CARD_LINK_CLASSES } from "@/components/member/ui/card-classes";
import { MegaphoneIcon, SparklesIcon } from "@/components/ui/icons";
import { cn } from "@/components/ui/class-names";
import { useTranslations } from "next-intl";
import { useId } from "react";
import {
  DOOR_CARD_CLASSES,
  DOOR_ICON_CLASSES,
  DOOR_TITLE_CLASSES,
} from "./auth-classes";
import { StepTitle } from "./AuthScreen";

const DOORS: readonly SignupDoor[] = ["advertiser", "creator"];

const DOOR_ICONS = {
  advertiser: MegaphoneIcon,
  creator: SparklesIcon,
};

function DoorCard({
  door,
  onChoose,
}: {
  door: SignupDoor;
  onChoose: (door: SignupDoor) => void;
}) {
  const t = useTranslations("auth");
  const audienceId = useId();
  const Icon = DOOR_ICONS[door];
  return (
    <article className={DOOR_CARD_CLASSES}>
      <Icon aria-hidden="true" className={DOOR_ICON_CLASSES} />
      <h2 className={DOOR_TITLE_CLASSES}>
        <button
          type="button"
          onClick={() => onChoose(door)}
          aria-describedby={audienceId}
          className={cn(CARD_LINK_CLASSES, "text-start")}
        >
          {t(`door.${door}.action`)}
        </button>
      </h2>
      <p id={audienceId} className="text-sm text-text-secondary">
        {t(`door.${door}.audience`)}
      </p>
    </article>
  );
}

export function DoorStep({
  onChoose,
}: {
  onChoose: (door: SignupDoor) => void;
}) {
  const t = useTranslations("auth");
  return (
    <>
      <StepTitle step={null} lead={t("door.lead")}>
        {t("door.title")}
      </StepTitle>
      <div className="grid gap-4 form:grid-cols-2">
        {DOORS.map((door) => (
          <DoorCard key={door} door={door} onChoose={onChoose} />
        ))}
      </div>
    </>
  );
}
