"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/ChoiceGroup";
import { DateField } from "@/components/ui/DateField";
import { Dialog } from "@/components/ui/Dialog";
import { Disclosure } from "@/components/ui/Disclosure";
import { Field } from "@/components/ui/Field";
import {
  memberControlClasses,
  memberTextAreaClasses,
} from "@/components/ui/field-classes";
import { useFieldIds } from "@/components/ui/field-ids";
import { FieldMessage } from "@/components/ui/FieldMessage";
import { InternalZone } from "@/components/ui/InternalZone";
import { OtpField } from "@/components/ui/OtpField";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { TagPicker } from "@/components/ui/TagPicker";
import { BoardSection, BoardState } from "./board-section.board";

// The family `forms` of the backoffice board (RUC-02): the fields, the choices, the dialog and the
// disclosure, in the density of the backoffice. Synthetic data, literal French labels, no session.

const TEXT = {
  fields: "Champs et messages",
  choices: "Choix, contrôle segmenté et étiquettes",
  folds: "Divulgation et zone interne",
  dates: "Date et code",
  dialogs: "Dialogue",
  dialogTitle: "Confirmation de démonstration",
  messageWarning: "À vérifier : le texte cite un lien.",
  seen: "Vu par la marque.",
  zone: "Visible de INFLUXX seulement",
  zoneBody: "Commentaire interne de démonstration.",
  panelBody: "Contenu replié.",
  open: "Ouvrir le dialogue",
  dialogBody: "Le dialogue se ferme avec Échap.",
  cancel: "Annuler",
  confirm: "Confirmer",
};

const REASONS = [
  {
    code: "incomplete",
    label: "Présentation incomplète",
    help: "Message envoyé à la marque :\nVotre présentation est incomplète.\nCe que la marque pourra faire : la compléter.",
  },
  { code: "logo", label: "Logo non conforme", help: "" },
  { code: "other", label: "Autre : message rédigé par vous", help: "" },
];

const COUNTRIES = [
  { code: "FR", label: "France" },
  { code: "BE", label: "Belgique" },
  { code: "CA", label: "Canada" },
];

function TextDemo({
  label,
  error,
  area = false,
}: {
  label: string;
  error?: string;
  area?: boolean;
}) {
  const ids = useFieldIds();
  const [value, setValue] = useState("Exemple de démonstration");
  const refused = error !== undefined;
  const describedBy = refused ? ids.error : undefined;
  return (
    <Field ids={ids} kind="single" label={label} error={error}>
      {area ? (
        <textarea
          id={ids.control}
          rows={2}
          value={value}
          aria-invalid={refused || undefined}
          aria-describedby={describedBy}
          onChange={(event) => setValue(event.target.value)}
          className={memberTextAreaClasses(refused)}
        />
      ) : (
        <input
          id={ids.control}
          type="text"
          value={value}
          aria-invalid={refused || undefined}
          aria-describedby={describedBy}
          onChange={(event) => setValue(event.target.value)}
          className={memberControlClasses(refused)}
        />
      )}
    </Field>
  );
}

function ReasonDemo({ name, error }: { name: string; error?: string }) {
  const [value, setValue] = useState<string | null>(
    error === undefined ? "incomplete" : null,
  );
  return (
    <ChoiceGroup
      type="radio"
      name={name}
      label="Motif du refus (liste fermée)"
      value={value}
      error={error}
      options={REASONS}
      onChange={setValue}
    />
  );
}

function ChoiceDemo() {
  const [boxes, setBoxes] = useState<readonly string[]>(["FR"]);
  const [view, setView] = useState("all");
  const [tags, setTags] = useState<readonly string[]>(["FR"]);
  return (
    <>
      <BoardState state="radios" label="Motifs, un message sous le motif">
        <ReasonDemo name="board-reasons" />
      </BoardState>
      <BoardState state="refused" label="Aucun motif choisi">
        <ReasonDemo
          name="board-reasons-refused"
          error="Choisissez un motif avant de refuser."
        />
      </BoardState>
      <BoardState state="boxes" label="Cases">
        <ChoiceGroup
          type="checkbox"
          label="Marchés"
          value={boxes}
          options={COUNTRIES}
          onChange={setBoxes}
        />
      </BoardState>
      <BoardState state="segmented" label="Vues et choix">
        <SegmentedControl
          kind="radio"
          label="Affichage"
          value={view}
          options={[
            { value: "all", label: "Toutes", count: 12 },
            { value: "late", label: "Hors délai", count: 2 },
          ]}
          onChange={setView}
        />
        <SegmentedControl
          kind="views"
          label="Vues de la file"
          value="all"
          options={[
            { value: "all", label: "Toutes", href: "#board-choices" },
            { value: "mine", label: "Les miennes", href: "#board-choices" },
          ]}
        />
      </BoardState>
      <BoardState state="tags" label="Étiquettes">
        <TagPicker
          name="board-tags"
          label="Pays de diffusion"
          options={COUNTRIES}
          value={tags}
          onChange={setTags}
          max={2}
          limitText="2 pays au plus."
          countText={`${tags.length} sur 2`}
          limitReachedText="Plafond atteint."
          addLabel="Ajouter un pays…"
          listLabel="Pays choisis"
          removeLabel={(label) => `Retirer ${label}`}
        />
      </BoardState>
    </>
  );
}

function DateAndCodeDemo() {
  const [date, setDate] = useState<string | null>("2027-03-02");
  const [code, setCode] = useState("123");
  return (
    <>
      <BoardState state="date" label="Date">
        <DateField
          name="board-date"
          label="Début de la période"
          help="jj/mm/aaaa, par exemple 15/01/2027"
          locale="fr"
          value={date}
          onChange={setDate}
          formatError="Écrivez la date sous la forme jj/mm/aaaa."
        />
      </BoardState>
      <BoardState state="code" label="Code en ligne">
        <OtpField
          variant="line"
          label="Code de vérification"
          value={code}
          onChange={setCode}
        />
      </BoardState>
    </>
  );
}

function DialogDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {TEXT.open}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={TEXT.dialogTitle}
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {TEXT.cancel}
            </Button>
            <Button onClick={() => setOpen(false)}>{TEXT.confirm}</Button>
          </>
        }
      >
        <p>{TEXT.dialogBody}</p>
      </Dialog>
    </>
  );
}

export function FormsBoard() {
  return (
    <>
      <BoardSection component="fields" title={TEXT.fields}>
        <BoardState state="rest" label="Au repos">
          <TextDemo label="Commentaire interne" />
          <TextDemo label="Message à la marque" area />
        </BoardState>
        <BoardState state="error" label="Refusé">
          <TextDemo
            label="Message au créateur"
            error="Le message doit compter au moins 20 caractères."
          />
        </BoardState>
        <BoardState state="messages" label="Messages seuls">
          <FieldMessage kind="warning">{TEXT.messageWarning}</FieldMessage>
          <FieldMessage kind="seen">{TEXT.seen}</FieldMessage>
        </BoardState>
      </BoardSection>

      <BoardSection component="choices" title={TEXT.choices}>
        <ChoiceDemo />
      </BoardSection>

      <BoardSection component="folds" title={TEXT.folds}>
        <BoardState state="disclosure" label="Divulgation">
          <Disclosure variant="change" summary="Modifier le motif">
            <p className="text-sm">{TEXT.panelBody}</p>
          </Disclosure>
        </BoardState>
        <BoardState state="zone" label="Zone interne">
          <InternalZone title={TEXT.zone}>
            <p className="text-sm">{TEXT.zoneBody}</p>
          </InternalZone>
        </BoardState>
      </BoardSection>

      <BoardSection component="dates" title={TEXT.dates}>
        <DateAndCodeDemo />
      </BoardSection>

      <BoardSection component="dialogs" title={TEXT.dialogs}>
        <BoardState state="dialog" label="Confirmation">
          <DialogDemo />
        </BoardState>
      </BoardSection>
    </>
  );
}
