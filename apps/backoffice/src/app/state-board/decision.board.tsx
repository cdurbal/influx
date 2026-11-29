import { Button } from "@/components/ui/Button";
import { DecisionLayout, DecisionPanel } from "@/components/ui/DecisionLayout";
import { Notice } from "@/components/ui/Notice";
import { ReviewChecks } from "@/components/ui/ReviewChecks";
import { BoardSection, BoardState } from "./board-section.board";

// The family `decision` of the backoffice board (RUC-05): the single decision frame and its column (C59),
// the checks of a decision (C60). Synthetic data, literal French labels, no session.

const TEXT = {
  layout: "Cadre de décision",
  checks: "Points à contrôler",
  title: "Atelier Démonstration",
  mark: "▮",
  markLabel: "(consultation enregistrée)",
  subtitle: "Première soumission · reçue le 19/09 à 08 h 12",
  separator: " · ",
  logged: "Consultation enregistrée : Camille, 19/09 09 h 42.",
  back: "Retour à la file",
  release: "Je rends la main",
  lift: "Lever le verrou",
  mine: "Vous avez pris cette entrée en charge à 09 h 42.",
  other: "En cours — Marie, depuis 09 h 42.",
  readOnly: "Vous pouvez lire, vous ne pouvez pas décider.",
  overdue: "Hors délai depuis 3 h 12. Une décision reste possible.",
  keys: "‹v› valider · ‹r› refuser avec motif · ‹l› rendre la main · ‹?› raccourcis",
  dossier: "Le dossier de l’écran, dans son ordre actuel.",
  issues: "Valider",
  refuse: "Refuser avec motif",
  skip: "Aller à la décision",
};

function Dossier() {
  return <p className="text-sm text-text-primary">{TEXT.dossier}</p>;
}

function Keys() {
  return <p className="text-sm text-text-secondary">{TEXT.keys}</p>;
}

function LayoutDemo({ state }: { state: "mine" | "other" | "issues" }) {
  return (
    <DecisionLayout
      panelId={`decision-panel-${state}`}
      title={TEXT.title}
      mark={TEXT.mark}
      markLabel={TEXT.markLabel}
      subtitle={TEXT.subtitle}
      due={
        state === "other"
          ? {
              text: "HORS DÉLAI depuis 3 h 12",
              at: "échéance le 19/09 à 08 h 12",
              overdue: true,
            }
          : {
              text: "dans 6 h 40",
              at: "échéance le 19/09 à 16 h 22",
              overdue: false,
            }
      }
      separator={TEXT.separator}
      logged={TEXT.logged}
      actions={
        <>
          <Button variant="secondary" size="sm">
            {TEXT.back}
          </Button>
          {state === "other" ? (
            <Button variant="secondary" size="sm">
              {TEXT.lift}
            </Button>
          ) : (
            <Button variant="secondary" size="sm">
              {TEXT.release}
            </Button>
          )}
        </>
      }
      panel={
        <DecisionPanel
          state={
            state === "other" ? (
              <>
                <Notice tone="info">
                  {TEXT.other} {TEXT.readOnly}
                </Notice>
                <Notice tone="warning">{TEXT.overdue}</Notice>
              </>
            ) : (
              <Notice tone="info">{TEXT.mine}</Notice>
            )
          }
          actions={
            state === "issues" ? (
              <div className="flex flex-wrap gap-3">
                <Button size="sm">{TEXT.issues}</Button>
                <Button variant="secondary" size="sm">
                  {TEXT.refuse}
                </Button>
              </div>
            ) : null
          }
          shortcuts={<Keys />}
        />
      }
      dossier={<Dossier />}
      skipLabel={state === "issues" ? TEXT.skip : undefined}
    />
  );
}

export function DecisionBoard() {
  return (
    <>
      <BoardSection component="decision-layout" title={TEXT.layout}>
        <BoardState state="mine" label="Pris par moi">
          <div className="w-full">
            <LayoutDemo state="mine" />
          </div>
        </BoardState>
        <BoardState state="other" label="Pris par un autre, hors délai">
          <div className="w-full">
            <LayoutDemo state="other" />
          </div>
        </BoardState>
        <BoardState
          state="issues"
          label="Issues dans la colonne (après migration)"
        >
          <div className="w-full">
            <LayoutDemo state="issues" />
          </div>
        </BoardState>
      </BoardSection>
      <BoardSection component="review-checks" title={TEXT.checks}>
        <BoardState state="unchanged" label="Inchangé">
          <ReviewChecks
            items={[
              {
                label: "Nom commercial",
                value: "Atelier Démonstration",
                reasons: ["Le nom imite-t-il une marque connue ?"],
              },
              {
                label: "Présentation",
                value: "Nous fabriquons des sacs en toile recyclée.",
                meta: "43 caractères · langue du compte : français",
                reasons: [
                  "Un créateur comprend-il l’activité ?",
                  "Une coordonnée y figure-t-elle ?",
                ],
                near: "À rapprocher : thèmes recherchés « mode durable » et la présentation ci-dessus.",
              },
            ]}
            labels={{
              changed: "Modifié",
              before: "Avant :",
              reasons: "Motifs possibles",
            }}
          />
        </BoardState>
        <BoardState state="changed" label="Modifié">
          <ReviewChecks
            items={[
              {
                label: "Nom commercial",
                value: "Atelier Démonstration Paris",
                changed: { before: "Atelier Démonstration" },
                reasons: ["Le nom imite-t-il une marque connue ?"],
              },
            ]}
            labels={{
              changed: "Modifié",
              before: "Avant :",
              reasons: "Motifs possibles",
            }}
          />
        </BoardState>
      </BoardSection>
    </>
  );
}
