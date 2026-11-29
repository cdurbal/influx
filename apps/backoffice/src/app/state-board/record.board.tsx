import { ActionLink } from "@/components/ui/ActionLink";
import { Button } from "@/components/ui/Button";
import { IdentifiedMark, IdentifiedView } from "@/components/ui/IdentifiedView";
import {
  CheckIcon,
  FlagIcon,
  GlobeIcon,
  InboxIcon,
} from "@/components/ui/icons";
import { KeyFigures } from "@/components/ui/KeyFigures";
import { LogoPlate } from "@/components/ui/LogoPlate";
import { PreviewFrame } from "@/components/ui/PreviewFrame";
import { PropertyList } from "@/components/ui/PropertyList";
import { ReadingLayout } from "@/components/ui/ReadingLayout";
import { ReasonList } from "@/components/ui/ReasonList";
import { RecordLayout } from "@/components/ui/RecordLayout";
import { RoleBadge, type MemberRole } from "@/components/ui/RoleBadge";
import { Section } from "@/components/ui/Section";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Timeline } from "@/components/ui/Timeline";
import { BoardSection, BoardState } from "./board-section.board";

// The family `record` of the backoffice board (RUC-06): the layout of a record and its column of properties (C61),
// its history (C53), the identified view in its three forms (C62), and the twins of the reading (C35, C36, C40,
// C66). Synthetic data, literal French labels, no session, no amount.

const TEXT = {
  layout: "Fiche",
  timeline: "Historique",
  identified: "Vue identifiée",
  figures: "Chiffres clés",
  reasons: "Raisons",
  reading: "Lecture",
  preview: "Aperçu",
  name: "Atelier Démonstration",
  sideLabel: "Propriétés du compte",
  logged: "Consultation enregistrée à votre nom, à 09 h 52.",
  identifiedLabel: "Vue identifiée",
  hat: "VUE IDENTIFIÉE",
  lead: "— vous voyez les noms, pseudos, liens et chiffres exacts.",
  warning:
    "La marque ne voit rien de tout cela. Vos recherches et consultations sont journalisées.",
  blockLabel: "Le créateur, vue identifiée",
  blockHat: "Vue identifiée · chiffres exacts, jamais une tranche",
  markLabel: "(lecture enregistrée)",
  account: "Compte",
  profile: "Profil",
  role: "Marque",
  active: "Compte actif",
  verify: "Lancer la vérification",
  correct: "Corriger un champ",
  sections: "Les sections de la fiche, dans leur ordre.",
  sidePlain: "Propriétés du compte (sans action)",
  identity: "Camille Exemple · @camille.exemple · 48 210 abonnés",
  openRecord: "Ouvrir la fiche",
  readingMain:
    "Le contenu d’une lecture, dans son ordre, borné à la mesure du texte.",
  readingAside: "L’encadré, à côté du contenu dès 1 024 px.",
  previewBody: "Ce que l’autre partie verra.",
};

const ADVERTISER: MemberRole = "advertiser";

function Properties() {
  return (
    <Section title={TEXT.account} variant="bo" divider={false}>
      <PropertyList
        size="xs"
        labelWidth="compact"
        emptyLabel="Non renseigné"
        items={[
          { label: "Pays", value: "Belgique" },
          { label: "Langue", value: "français" },
          { label: "Site", value: null, empty: true },
        ]}
      />
    </Section>
  );
}

function RecordDemo({ actions }: { actions: boolean }) {
  return (
    <RecordLayout
      header={{
        logo: <LogoPlate name={TEXT.name} size={56} shape="plate" />,
        title: (
          <>
            {TEXT.name} <RoleBadge role={ADVERTISER} label={TEXT.role} />{" "}
            <StatusBadge tone="success">{TEXT.active}</StatusBadge>
          </>
        ),
        meta: "Belgique · compte en français · inscrite le 18/11/2026 · responsable : Julien",
        actions: actions ? (
          <>
            <Button size="sm">{TEXT.verify}</Button>
            <Button variant="secondary" size="sm">
              {TEXT.correct}
            </Button>
          </>
        ) : undefined,
        logged: TEXT.logged,
      }}
      main={
        <Section title={TEXT.profile} variant="bo" divider={false}>
          <p className="text-sm text-text-primary">{TEXT.sections}</p>
        </Section>
      }
      side={<Properties />}
      sideLabel={actions ? TEXT.sideLabel : TEXT.sidePlain}
    />
  );
}

export function RecordBoard() {
  return (
    <>
      <BoardSection component="record-layout" title={TEXT.layout}>
        <BoardState state="actions" label="Avec actions">
          <div className="w-full">
            <RecordDemo actions />
          </div>
        </BoardState>
        <BoardState state="plain" label="Sans action">
          <div className="w-full">
            <RecordDemo actions={false} />
          </div>
        </BoardState>
      </BoardSection>

      <BoardSection component="timeline" title={TEXT.timeline}>
        <BoardState state="days" label="Par jour, consultations repliées">
          <Timeline
            className="w-full"
            groups={[
              {
                day: "Aujourd’hui",
                items: [
                  {
                    time: "09 h 41",
                    actor: "Camille D.",
                    text: "a pris en charge la modification du profil.",
                  },
                ],
              },
              {
                day: "22 novembre",
                items: [
                  {
                    time: "00 h 53",
                    actor: "La marque",
                    text: "a modifié sa présentation, puis a soumis son profil.",
                  },
                  {
                    time: "00 h 54",
                    text: "Contact mis à jour dans Brevo.",
                  },
                ],
              },
            ]}
            reads={{
              summary:
                "Consultations de la fiche : 12 cette semaine, par 3 agents",
              items: [
                { time: "Aujourd’hui", text: "Vous (2), Julien (1)" },
                { time: "23 novembre", text: "Julien (4), Sami R. (2)" },
              ],
            }}
          />
        </BoardState>
        <BoardState state="empty" label="Vide">
          <Timeline groups={[]} emptyLabel="Aucune activité enregistrée." />
        </BoardState>
      </BoardSection>

      <BoardSection component="identified-view" title={TEXT.identified}>
        <BoardState state="zone" label="Zone (recherche identifiée)">
          <div className="w-full">
            <IdentifiedView
              variant="zone"
              label={TEXT.identifiedLabel}
              hat={TEXT.hat}
              lead={TEXT.lead}
              note={TEXT.warning}
            >
              <p className="text-sm text-text-primary">{TEXT.identity}</p>
            </IdentifiedView>
          </div>
        </BoardState>
        <BoardState state="block" label="Bloc (fiche, décision)">
          <div className="w-full">
            <IdentifiedView
              variant="block"
              label={TEXT.blockLabel}
              hat={TEXT.blockHat}
            >
              <PropertyList
                size="xs"
                labelWidth="compact"
                emptyLabel="Non renseigné"
                items={[
                  { label: "Nom légal", value: "Camille Exemple" },
                  { label: "Instagram", value: "48 210 abonnés" },
                ]}
              />
            </IdentifiedView>
          </div>
        </BoardState>
        <BoardState state="mark" label="Marque d’un lien journalisé">
          <ActionLink href="#board-identified-view">
            {TEXT.openRecord}
            <IdentifiedMark label={TEXT.markLabel} />
          </ActionLink>
        </BoardState>
      </BoardSection>

      <BoardSection component="key-figures" title={TEXT.figures}>
        <BoardState state="figures" label="Chiffres">
          <KeyFigures
            variant="figures"
            className="w-full"
            items={[
              { label: "Communauté", value: "10 k – 50 k" },
              { label: "Publications", value: "3 par semaine" },
              {
                label: "Commentaires",
                value: "40 – 80",
                sub: "par publication",
              },
              {
                label: "Audience vérifiée",
                value: "Instagram",
                verified: true,
              },
            ]}
          />
        </BoardState>
        <BoardState state="essentials" label="Essentiels">
          <KeyFigures
            variant="essentials"
            className="w-full"
            items={[
              { label: "Pays", value: "Belgique", icon: GlobeIcon },
              { label: "Thème", value: "Cuisine", icon: InboxIcon },
              { label: "Langue", value: "français" },
              { label: "Site", value: "Non renseigné" },
            ]}
          />
        </BoardState>
        <BoardState state="network" label="Réseau">
          <KeyFigures
            variant="network"
            className="w-full"
            items={[
              { label: "Communauté", value: "10 k – 50 k" },
              { label: "Rythme", value: "3 par semaine" },
              { label: "Commentaires", value: "40 – 80" },
            ]}
          />
        </BoardState>
      </BoardSection>

      <BoardSection component="reason-list" title={TEXT.reasons}>
        <BoardState state="lg" label="Écart de 24 px">
          <ReasonList
            items={[
              {
                icon: CheckIcon,
                title: "Thème recherché",
                body: "Le profil publie sur la cuisine, thème du brief.",
              },
              {
                icon: FlagIcon,
                title: "Pays de l’audience",
                body: "La plus grande part de l’audience est en Belgique.",
              },
            ]}
          />
        </BoardState>
        <BoardState state="md" label="Écart de 16 px">
          <ReasonList
            gap="md"
            items={[
              {
                icon: CheckIcon,
                title: "Langue",
                body: "Le profil publie en français.",
              },
              {
                icon: FlagIcon,
                title: "Rythme",
                body: "Trois publications par semaine.",
              },
            ]}
          />
        </BoardState>
      </BoardSection>

      <BoardSection component="reading-layout" title={TEXT.reading}>
        <BoardState state="two-columns" label="Contenu et encadré">
          <ReadingLayout
            className="w-full"
            asideLabel="Encadré de lecture"
            main={
              <p className="text-sm text-text-primary">{TEXT.readingMain}</p>
            }
            aside={
              <p className="text-sm text-text-secondary">{TEXT.readingAside}</p>
            }
          />
        </BoardState>
      </BoardSection>

      <BoardSection component="preview-frame" title={TEXT.preview}>
        <BoardState state="zone" label="Zone">
          <PreviewFrame variant="zone" label="Aperçu" className="w-full">
            <p className="text-sm text-text-primary">{TEXT.previewBody}</p>
          </PreviewFrame>
        </BoardState>
        <BoardState state="strip" label="Bandeau">
          <PreviewFrame
            variant="strip"
            label="Version soumise, en attente de décision."
            className="w-full"
          >
            <p className="text-sm text-text-primary">{TEXT.previewBody}</p>
          </PreviewFrame>
        </BoardState>
      </BoardSection>
    </>
  );
}
