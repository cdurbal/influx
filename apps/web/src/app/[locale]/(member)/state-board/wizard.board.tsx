"use client";

import { useState } from "react";
import { CodeBox } from "@/components/member/ui/CodeBox";
import { DeliverablesPicker } from "@/components/member/ui/DeliverablesPicker";
import {
  FileUploadList,
  type FileUploadFile,
} from "@/components/member/ui/FileUploadList";
import {
  NetworkList,
  type NetworkListItem,
} from "@/components/member/ui/NetworkList";
import { NetworkIcon } from "@/components/member/ui/NetworkIcon";
import { NumberedSteps } from "@/components/member/ui/NumberedSteps";
import { Notice } from "@/components/member/ui/Notice";
import { OtpField } from "@/components/member/ui/OtpField";
import {
  PortfolioGrid,
  type PortfolioGridItem,
} from "@/components/member/ui/PortfolioGrid";
import { Recap } from "@/components/member/ui/Recap";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { TextField } from "@/components/member/ui/TextField";
import { Wizard } from "@/components/member/ui/Wizard";
import type { SaveState } from "@/components/member/ui/save-status-classes";
import type { WizardStepState } from "@/components/member/ui/wizard-classes";
import {
  BadgeCheckIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  ClockIcon,
  HourglassIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import { BoardSection, BoardState } from "./board-section.board";

// The cells that hold a wizard are named « page-header-… »: a wizard writes the `h1` of its page, and the guard of the
// board counts one `h1` in each of them and exactly one outside (RUB-A §4).
const TEXTS = {
  filesTitle: "Liste de fichiers à déposer",
  filesNote:
    "C64 : une ligne par fichier, icône de 20 px, nom sur son état, puis l'action (« Retirer », 44 px, nommée par le " +
    "fichier) ; filets fins entre les lignes, l'action passe sous le texte sous 480 px. Un échec garde sa ligne et " +
    "n'efface aucune autre. Le nom vient de l'écran, jamais du fichier choisi ; le sélecteur est caché.",
  filesStates: {
    done: "Déposés, ajout possible",
    sending: "En attente, envoi en cours",
    failed: "Refusé, réessayer ou écarter",
    readOnly: "Lecture seule (en examen)",
  },
  filesAdd: "Ajouter d'autres images",
  filesAddHelp:
    "Vous pouvez en choisir plusieurs à la fois : elles partent une par une.",
  filesDeposited: "Déposé",
  filesRemove: "Retirer",
  filesRetry: "Réessayer l'envoi",
  filesDismiss: "Écarter",
  filesError:
    "Ce fichier n'est pas une image PNG, JPEG ou WebP. Les PDF sont refusés : faites une capture d'écran du tableau de bord.",
  codeTitle: "Code à emporter",
  codeNote:
    "C52 : la valeur à emporter (20 px, sélectionnée d'un clic) et « Copier », qui passe à « Code copié » pendant 2 s ; " +
    "la copie et son échec sont annoncés. Un code est sur la surface relevée, un lien sur la page avec un contour fort.",
  codeStates: { code: "Code de vérification", link: "Lien à usage unique" },
  codeValue: "INFLUX-7KQ4M2XP",
  codeLink: "exemple.influx.test/invitation/7KQ4M2XP",
  codeCopy: "Copier",
  codeCopied: "Code copié",
  codeLinkCopied: "Lien copié",
  codeFailed:
    "La copie n'a pas fonctionné : sélectionnez le code et copiez-le à la main.",
  wizardTitle: "Assistant",
  wizardNote:
    "C41 : une boîte de 768 px (une carte dès 768 px, aucune sur téléphone), la tête (titre, compte, segments de 6 px dont " +
    "la zone de toucher atteint 26 px, méta), l'étape et le pied. Chaque segment est un lien d'étape, suivi quel que soit " +
    "son état ; le courant porte aria-current. « Continuer » ne bloque jamais : il demande, l'écran décide. À un " +
    "changement d'étape, le focus va au titre de l'étape, qui n'a pas d'anneau. Sous 768 px le pied est fixé au-dessus de " +
    "la barre du bas et le statut d'enregistrement passe dans la méta ; sous 480 px « Précédent » n'est plus que son " +
    "chevron, son nom gardé pour le lecteur d'écran.",
  wizardStates: {
    start: "Étape en cours, navigation libre",
    gap: "Première étape, étape à compléter, avis de l'écran",
    busy: "Envoi en cours, enregistrement en échec",
  },
  wizardTitleText: "Création de votre profil",
  stepsLabel: "Étapes",
  remaining: "Environ 12 min au total",
  leave: "Enregistrer et reprendre plus tard",
  previous: "Précédent",
  continueTo: (step: string) => `Continuer : ${step}`,
  continueBusy: "Envoi en cours",
  progress: (step: number, count: number) => `Étape ${step} sur ${count}`,
  stepNames: [
    "Vous présenter",
    "Votre ligne éditoriale",
    "Vos réseaux",
    "Votre audience",
    "Votre offre",
  ],
  stepIntro: "Ce que les marques lisent en premier. Environ 3 min.",
  stepStateWords: {
    todo: "à faire",
    current: "en cours",
    done: "faite",
    gap: "à compléter",
  },
  stepLabel: (step: number, count: number, name: string, state: string) =>
    `Étape ${step} sur ${count} : ${name}, ${state}`,
  headlineLabel: "Titre court",
  headlineHelp: "Votre activité en une ligne.",
  headline: "Cuisine végétale de saison, recettes simples",
  conflictTitle: "Une autre version existe.",
  conflictText:
    "Ce profil a été modifié depuis un autre appareil. Rechargez-le pour continuer.",
  saveIdle: "Enregistré automatiquement",
  saveSaving: "Enregistrement…",
  saveSaved: (time: string) => `Enregistré à ${time}`,
  saveFailed: "Non enregistré : vos modifications sont gardées ici",
  saveRetryIn: (seconds: number) => `Nouvel essai dans ${seconds} s`,
  saveRetry: "Réessayer",
  saveTime: "14:07",
  recapTitle: "Récapitulatif",
  recapNote:
    "C42 : une section par étape sous un filet, son titre de niveau 3 et « Modifier » sur une ligne (le nom de la " +
    "section est lu après le lien), les réponses sur une étiquette de 11 rem, ce qui manque en ligne d'alerte avec son " +
    "icône. Rien n'est envoyé ni bloqué ici.",
  recapStates: {
    complete: "Complet",
    missing: "Avec des manques",
  },
  recapEdit: "Modifier",
  recapEmpty: "Non renseigné",
  recapSections: {
    presentation: "1. Vous présenter",
    editorial: "2. Votre ligne éditoriale",
    networks: "3. Vos réseaux et vos chiffres",
  },
  recapItems: {
    headline: "Titre court",
    bio: "Bio",
    themes: "Thématiques",
    network: "Réseau",
    figures: "Chiffres",
  },
  recapValues: {
    headline: "Cuisine végétale de saison",
    bio: "Recettes de saison, testées en famille.",
    themes: "Cuisine, famille",
    network: "Instagram",
  },
  recapMissing: "À compléter : les chiffres de l'audience",
  recapMissingBio: "À compléter : la bio, de 150 à 800 caractères",
  otpTitle: "Champ du code",
  otpNote:
    "C49 : six cases de 5 sur 6 dans 22 rem, mais un seul champ, invisible, par-dessus : le code proposé par le " +
    "système ou collé le remplit d'un coup (les espaces et les tirets sont ôtés), un lecteur d'écran entend un champ. " +
    "La case qui attend le chiffre suivant a son contour de focus ; l'erreur trace les six en rouge, sans bouger " +
    "les cases. La variante en ligne est le champ du code sans cases (compte, backoffice).",
  otpStates: {
    empty: "Vide, à saisir",
    partial: "Partiel",
    complete: "Complet",
    error: "Erreur",
    blocked: "Bloqué : plus d'essais",
    busy: "Vérification en cours",
    line: "Variante en ligne",
  },
  otpLabel: "Code à 6 chiffres",
  otpRequired: "obligatoire",
  otpHelp: "Restez dans cet onglet : le code ne fonctionne qu'ici.",
  otpError: "Ce code est incorrect. Il vous reste 4 essais.",
  otpBlocked: "Trop d'essais. Demandez un nouveau code.",
  otpLine: "Code reçu à l'adresse actuelle",
  stepsTitle: "Étapes numérotées",
  stepsNote:
    "C51 : les étapes d'un court parcours vues d'un coup, jamais un formulaire. Une étape faite montre une coche, " +
    "l'étape en cours est en graisse 600 sur un repère allumé avec un contour que les couleurs forcées dessinent, une " +
    "étape à faire montre son numéro ; l'état est écrit avant le nom pour le lecteur d'écran.",
  stepsStates: {
    process: "Changement d'adresse : une faite, une en cours, une à faire",
    body: "Avec un texte sous le nom",
  },
  stepsLabelText: "Étapes du changement d'adresse",
  stepsStateLabels: {
    todo: "À faire : ",
    current: "En cours : ",
    done: "Faite : ",
  },
  stepsItems: {
    address: "Saisir la nouvelle adresse",
    confirm: "Confirmer que c'est bien vous",
    codes: "Saisir les deux codes reçus",
  },
  stepsBody: "Un code part ensuite à chacune des deux adresses.",
  networksTitle: "Liste des réseaux",
  networksNote:
    "C44 : une ligne par réseau, sous des filets ; la marque du réseau et son nom forment un lien étiré sur toute la " +
    "ligne, qui mène à la page du réseau et ne s'ouvre pas (D100). Sous le nom, le pseudo en texte simple, puis une " +
    "liste écrite et reliée au lien par aria-describedby : l'état de la ligne, puis au plus deux vérifications, chacune " +
    "avec sa forme et ses mots. L'étoile désigne le compte principal, un seul, dit par son nom et aria-pressed, jamais " +
    'par la couleur seule ; c\'est un contrôle à part qui ne change jamais de page. Variante star="mark" (D107, ' +
    "étape 4) : aucun bouton, une étoile pleine aria-hidden sur la ligne principale, « Compte principal » dit en mots.",
  networksStates: {
    default: "Complet et vérifié, lien à corriger, à compléter",
    readOnly: "Lecture seule",
    mark: "Étoile en marque (étape 4)",
  },
  networksNames: ["Instagram", "TikTok", "Facebook"],
  networksCodes: ["instagram", "tiktok", "facebook"],
  networksHandles: ["lea.cuisine.vegetale", "lea.cuisine", ""],
  networksComplete: "Complet",
  networksIncomplete: "À compléter",
  networksWrongLink: "Lien à corriger",
  networksAccountVerified: "Compte vérifié — Instagram, le 3 mars 2026",
  networksAudienceRequested:
    "Vérification de l'audience demandée le 1 décembre 2026",
  networksAccountResume: "Vérification du compte à reprendre",
  networksPrimary: (name: string) => `Compte principal : ${name}`,
  networksPrimaryWords: "Compte principal",
  networksMakePrimary: (name: string) => `Faire de ${name} le compte principal`,
  portfolioTitle: "Grille du portfolio",
  portfolioNote:
    "C45 `edit` : trois colonnes égales à toute largeur, 12 px entre les vignettes 4 / 3 ; chaque vignette est un " +
    "bouton nommé par sa place et son état, l'état écrit dessous (icône et mot). La case en tirets « Déposer un " +
    "visuel » reste tant que moins de 8 ; elle dit « Envoi… » pendant un dépôt. Jamais le nom d'un fichier. " +
    "C45 `stack` : la pile d'une ligne de « Mes sélections », trois vignettes de 56 px en 4 / 3 chevauchées de 24 px, " +
    "contour de la couleur de la page ; décor sans nom ni texte alternatif ; sans visuel, une case en tirets.",
  portfolioStates: {
    empty: "Vide",
    filled: "Trois visuels",
    sending: "Envoi",
    full: "Plein",
    stack: "Pile de trois",
    stackEmpty: "Pile sans visuel",
  },
  portfolioAdd: "Déposer un visuel",
  portfolioSending: "Envoi…",
  portfolioLoading: "Chargement du visuel…",
  formatsTitle: "Formats par réseau",
  formatsNote:
    "C46 `choice` : un groupe par réseau coché, son nom en surtitre (la légende de son fieldset), des cases natives de " +
    "44 px, deux colonnes dès 640 px, un filet fin entre deux groupes ; le groupe entre par rise-in. Un réseau décoché " +
    "masque ses formats sans les décocher. Sans groupe, une phrase dit quoi faire ; au plafond, les cases libres restent " +
    "dans l'ordre de tabulation, aria-disabled, et le plafond est écrit.",
  formatsStates: {
    zero: "Aucun réseau coché",
    chosen: "Deux réseaux, formats choisis",
    unticked: "Réseau décoché : ses formats gardés, masqués",
    cap: "Plafond atteint",
    quantityZero: "Quantité : tout à zéro",
    quantityChosen: "Quantité : formats demandés, un réseau décoché",
    quantityBounds: "Quantité : plafonds (20 par format, 2 lignes au plus)",
  },
  formatsQuantityNote:
    "C46 `quantity` : une ligne par format, son nom puis − , la quantité (output, région vivante implicite, zéro en texte tertiaire) et + ; " +
    "boutons ronds de 36 px, zone de 44 px, aria-disabled à 0, à 20 et, pour un format à zéro, au plafond de lignes.",
  formatsLess: (format: string) => `Diminuer le nombre de ${format}`,
  formatsMore: (format: string) => `Augmenter le nombre de ${format}`,
  formatsQuantityEmpty: "Cochez d'abord un réseau pour choisir les formats.",
  formatsLabel: "Formats attendus",
  formatsRequired: "obligatoire",
  formatsEmpty: "Cochez au moins un réseau pour choisir des formats.",
  formatsLimit: "Maximum atteint : décochez un choix pour en prendre un autre.",
  formatsNetworks: [
    {
      id: "instagram",
      name: "Instagram",
      formats: [
        { code: "instagram_reel", label: "Reel" },
        { code: "instagram_post", label: "Publication" },
        { code: "instagram_story", label: "Story" },
      ],
    },
    {
      id: "tiktok",
      name: "TikTok",
      formats: [
        { code: "tiktok_video", label: "Vidéo" },
        { code: "tiktok_live", label: "Live" },
      ],
    },
    {
      id: "ugc",
      name: "UGC (contenu livré à la marque)",
      formats: [
        { code: "ugc_video", label: "Vidéo UGC" },
        { code: "ugc_photo", label: "Photo UGC" },
      ],
    },
  ],
} as const;

const STEP_COUNT = TEXTS.stepNames.length;

function stepsOf(
  current: number,
  gapAt?: number,
): { id: string; label: string; state: WizardStepState; href: string }[] {
  return TEXTS.stepNames.map((name, index) => {
    const number = index + 1;
    const state: WizardStepState =
      number === current
        ? "current"
        : number < current
          ? "done"
          : number === gapAt
            ? "gap"
            : "todo";
    return {
      id: `step-${number}`,
      href: `#step-${number}`,
      label: TEXTS.stepLabel(
        number,
        STEP_COUNT,
        name,
        TEXTS.stepStateWords[state],
      ),
      state,
    };
  });
}

function saveTexts(state: SaveState) {
  return {
    state,
    savedAt: TEXTS.saveTime,
    retryInSeconds: 5,
    onRetry: () => undefined,
    idleText: TEXTS.saveIdle,
    savingText: TEXTS.saveSaving,
    savedText: TEXTS.saveSaved,
    failedText: TEXTS.saveFailed,
    retryInText: TEXTS.saveRetryIn,
    retryLabel: TEXTS.saveRetry,
  };
}

/** The wizard as a screen drives it: « Continue » and « Previous » change the step, the fields are the screen's. */
function WizardDemo() {
  const [step, setStep] = useState(2);
  const [headline, setHeadline] = useState<string>(TEXTS.headline);
  const name = TEXTS.stepNames[step - 1] ?? "";
  const following = TEXTS.stepNames[step] ?? name;
  return (
    <Wizard
      title={TEXTS.wizardTitleText}
      progress={TEXTS.progress(step, STEP_COUNT)}
      stepsLabel={TEXTS.stepsLabel}
      steps={stepsOf(step, 4)}
      remaining={TEXTS.remaining}
      leave={{ href: "#later", label: TEXTS.leave }}
      save={saveTexts("saved")}
      name={name}
      intro={TEXTS.stepIntro}
      back={
        step > 1
          ? {
              label: TEXTS.previous,
              onClick: () => setStep((value) => Math.max(1, value - 1)),
            }
          : undefined
      }
      next={{
        label: TEXTS.continueTo(following),
        onClick: () => setStep((value) => Math.min(STEP_COUNT, value + 1)),
      }}
    >
      <TextField
        id="board-wizard-headline"
        name="headline"
        label={TEXTS.headlineLabel}
        help={TEXTS.headlineHelp}
        value={headline}
        onChange={setHeadline}
        maxLength={120}
      />
    </Wizard>
  );
}

function WizardStates() {
  return (
    <BoardSection
      component="wizard"
      title={TEXTS.wizardTitle}
      note={TEXTS.wizardNote}
    >
      <BoardState
        state="page-header-wizard-start"
        label={TEXTS.wizardStates.start}
        bare
        className="contain-layout max-md:pb-12"
      >
        <WizardDemo />
      </BoardState>
      <BoardState
        state="page-header-wizard-gap"
        label={TEXTS.wizardStates.gap}
        bare
        className="contain-layout max-md:pb-12"
      >
        <Wizard
          title={TEXTS.wizardTitleText}
          progress={TEXTS.progress(1, STEP_COUNT)}
          stepsLabel={TEXTS.stepsLabel}
          steps={stepsOf(1, 3)}
          leave={{ href: "#later", label: TEXTS.leave }}
          save={saveTexts("idle")}
          name={TEXTS.stepNames[0] ?? ""}
          intro={TEXTS.stepIntro}
          notice={
            <Notice tone="warning" title={TEXTS.conflictTitle}>
              {TEXTS.conflictText}
            </Notice>
          }
          next={{
            label: TEXTS.continueTo(TEXTS.stepNames[1] ?? ""),
            onClick: () => undefined,
          }}
        />
      </BoardState>
      <BoardState
        state="page-header-wizard-busy"
        label={TEXTS.wizardStates.busy}
        bare
        className="contain-layout max-md:pb-12"
      >
        <Wizard
          title={TEXTS.wizardTitleText}
          progress={TEXTS.progress(5, STEP_COUNT)}
          stepsLabel={TEXTS.stepsLabel}
          steps={stepsOf(5)}
          remaining={TEXTS.remaining}
          leave={{ href: "#later", label: TEXTS.leave }}
          save={saveTexts("failed")}
          name={TEXTS.stepNames[4] ?? ""}
          back={{ label: TEXTS.previous, href: "#step-4" }}
          next={{
            label: TEXTS.continueBusy,
            onClick: () => undefined,
            busy: true,
          }}
        />
      </BoardState>
    </BoardSection>
  );
}

function RecapStates() {
  return (
    <BoardSection
      component="recap"
      title={TEXTS.recapTitle}
      note={TEXTS.recapNote}
    >
      <BoardState state="complete" label={TEXTS.recapStates.complete}>
        <Recap
          className="w-full"
          editLabel={TEXTS.recapEdit}
          emptyLabel={TEXTS.recapEmpty}
          sections={[
            {
              id: "complete-presentation",
              title: TEXTS.recapSections.presentation,
              editHref: "#step-1",
              items: [
                {
                  label: TEXTS.recapItems.headline,
                  value: TEXTS.recapValues.headline,
                },
                { label: TEXTS.recapItems.bio, value: TEXTS.recapValues.bio },
              ],
            },
            {
              id: "complete-editorial",
              title: TEXTS.recapSections.editorial,
              editHref: "#step-2",
              items: [
                {
                  label: TEXTS.recapItems.themes,
                  value: TEXTS.recapValues.themes,
                },
              ],
            },
          ]}
        />
      </BoardState>
      <BoardState state="missing" label={TEXTS.recapStates.missing}>
        <Recap
          className="w-full"
          editLabel={TEXTS.recapEdit}
          emptyLabel={TEXTS.recapEmpty}
          sections={[
            {
              id: "missing-presentation",
              title: TEXTS.recapSections.presentation,
              editHref: "#step-1",
              items: [
                {
                  label: TEXTS.recapItems.headline,
                  value: TEXTS.recapValues.headline,
                },
                { label: TEXTS.recapItems.bio, value: "", empty: true },
              ],
              missing: [TEXTS.recapMissingBio],
            },
            {
              id: "missing-networks",
              title: TEXTS.recapSections.networks,
              editHref: "#step-3",
              items: [
                {
                  label: TEXTS.recapItems.network,
                  value: TEXTS.recapValues.network,
                },
                { label: TEXTS.recapItems.figures, value: "", empty: true },
              ],
              missing: [TEXTS.recapMissing],
            },
          ]}
        />
      </BoardState>
    </BoardSection>
  );
}

function TypedCode({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <OtpField
      label={TEXTS.otpLabel}
      requiredLabel={TEXTS.otpRequired}
      help={TEXTS.otpHelp}
      value={value}
      onChange={setValue}
      className="w-full"
    />
  );
}

function OtpStates() {
  return (
    <BoardSection
      component="otp-field"
      title={TEXTS.otpTitle}
      note={TEXTS.otpNote}
    >
      <BoardState state="empty" label={TEXTS.otpStates.empty}>
        <TypedCode />
      </BoardState>
      <BoardState state="partial" label={TEXTS.otpStates.partial}>
        <TypedCode initial="123" />
      </BoardState>
      <BoardState state="complete" label={TEXTS.otpStates.complete}>
        <OtpField
          label={TEXTS.otpLabel}
          value="123456"
          onChange={() => undefined}
          className="w-full"
        />
      </BoardState>
      <BoardState state="error" label={TEXTS.otpStates.error}>
        <OtpField
          label={TEXTS.otpLabel}
          value="123456"
          onChange={() => undefined}
          error={TEXTS.otpError}
          className="w-full"
        />
      </BoardState>
      <BoardState state="blocked" label={TEXTS.otpStates.blocked}>
        <OtpField
          label={TEXTS.otpLabel}
          value="1234"
          onChange={() => undefined}
          disabled
          help={TEXTS.otpBlocked}
          className="w-full"
        />
      </BoardState>
      <BoardState state="busy" label={TEXTS.otpStates.busy}>
        <OtpField
          label={TEXTS.otpLabel}
          value="123456"
          onChange={() => undefined}
          busy
          className="w-full"
        />
      </BoardState>
      <BoardState state="line" label={TEXTS.otpStates.line}>
        <OtpField
          variant="line"
          label={TEXTS.otpLine}
          value="123"
          onChange={() => undefined}
          className="w-full"
        />
      </BoardState>
    </BoardSection>
  );
}

function StepsStates() {
  return (
    <BoardSection
      component="numbered-steps"
      title={TEXTS.stepsTitle}
      note={TEXTS.stepsNote}
    >
      <BoardState state="process" label={TEXTS.stepsStates.process}>
        <NumberedSteps
          label={TEXTS.stepsLabelText}
          stateLabels={TEXTS.stepsStateLabels}
          items={[
            { label: TEXTS.stepsItems.address, state: "done" },
            { label: TEXTS.stepsItems.confirm, state: "current" },
            { label: TEXTS.stepsItems.codes, state: "todo" },
          ]}
        />
      </BoardState>
      <BoardState state="body" label={TEXTS.stepsStates.body}>
        <NumberedSteps
          label={TEXTS.stepsLabelText}
          stateLabels={TEXTS.stepsStateLabels}
          items={[
            { label: TEXTS.stepsItems.address, state: "done" },
            { label: TEXTS.stepsItems.confirm, state: "done" },
            {
              label: TEXTS.stepsItems.codes,
              state: "current",
              body: TEXTS.stepsBody,
            },
          ]}
        />
      </BoardState>
    </BoardSection>
  );
}

function CodeBoxStates() {
  return (
    <BoardSection
      component="code-box"
      title={TEXTS.codeTitle}
      note={TEXTS.codeNote}
    >
      <BoardState state="code" label={TEXTS.codeStates.code}>
        <CodeBox
          variant="code"
          value={TEXTS.codeValue}
          copyLabel={TEXTS.codeCopy}
          copiedLabel={TEXTS.codeCopied}
          failedLabel={TEXTS.codeFailed}
          className="w-full"
        />
      </BoardState>
      <BoardState state="link" label={TEXTS.codeStates.link}>
        <CodeBox
          variant="link"
          once
          value={TEXTS.codeLink}
          copyLabel={TEXTS.codeCopy}
          copiedLabel={TEXTS.codeLinkCopied}
          failedLabel={TEXTS.codeFailed}
          className="w-full"
        />
      </BoardState>
    </BoardSection>
  );
}

const FILE_DONE: readonly FileUploadFile[] = [1, 2].map((number) => ({
  id: `board-piece-${number}`,
  name: `Capture ${number} : 1 080 × 1 920 px, 412 ko`,
  state: "done",
  detail: TEXTS.filesDeposited,
  remove: {
    label: TEXTS.filesRemove,
    accessibleName: `Retirer la capture ${number}`,
  },
}));

const FILE_CELLS: readonly {
  state: string;
  label: string;
  files: readonly FileUploadFile[];
  editable: boolean;
}[] = [
  {
    state: "done",
    label: TEXTS.filesStates.done,
    files: FILE_DONE,
    editable: true,
  },
  {
    state: "sending",
    label: TEXTS.filesStates.sending,
    files: [
      {
        id: "board-attempt-sending",
        name: "Image de 2,4 Mo",
        state: "sending",
        detail: "Envoi en cours",
      },
      {
        id: "board-attempt-waiting",
        name: "Image de 860 ko",
        state: "sending",
        detail: "En attente d'envoi",
      },
    ],
    editable: true,
  },
  {
    state: "failed",
    label: TEXTS.filesStates.failed,
    files: [
      ...FILE_DONE.slice(0, 1),
      {
        id: "board-attempt-failed",
        name: "Image de 1,2 Mo",
        state: "failed",
        detail: "Non déposée",
        error: TEXTS.filesError,
        retry: { label: TEXTS.filesRetry },
        remove: { label: TEXTS.filesDismiss },
      },
    ],
    editable: true,
  },
  {
    state: "read-only",
    label: TEXTS.filesStates.readOnly,
    files: FILE_DONE.map((file) => ({ ...file, remove: undefined })),
    editable: false,
  },
];

function FileUploadStates() {
  return (
    <BoardSection
      component="file-upload-list"
      title={TEXTS.filesTitle}
      note={TEXTS.filesNote}
    >
      {FILE_CELLS.map(({ state, label, files, editable }) => (
        <BoardState key={state} state={state} label={label}>
          {editable ? (
            <FileUploadList
              files={files}
              accept="image/png,image/jpeg,image/webp"
              addLabel={TEXTS.filesAdd}
              addHelp={TEXTS.filesAddHelp}
              onAdd={() => undefined}
              className="w-full"
            />
          ) : (
            <FileUploadList files={files} className="w-full" />
          )}
        </BoardState>
      ))}
    </BoardSection>
  );
}

/** The list as a screen drives it: the rows lead to their page, the star moves the main account. */
function NetworksDemo({
  cell,
  readOnly,
}: {
  cell: string;
  readOnly?: boolean;
}) {
  const [primary, setPrimary] = useState(`board-network-${cell}-0`);
  return (
    <NetworkList
      className="w-full"
      readOnly={readOnly}
      labels={{
        primary: TEXTS.networksPrimary,
        makePrimary: TEXTS.networksMakePrimary,
      }}
      onPrimary={setPrimary}
      networks={networksOf(cell, primary)}
    />
  );
}

/** D107 (step 4): the star a mark of the main row, hidden from the screen reader, « Compte principal » said in words. */
function NetworksMarkDemo() {
  const primary = "board-network-mark-0";
  return (
    <NetworkList
      className="w-full"
      star="mark"
      networks={networksOf("mark", primary).map((network) => ({
        ...network,
        statuses: network.primary
          ? [
              ...(network.statuses ?? []).slice(0, 1),
              {
                id: "primary",
                content: (
                  <StatusBadge tone="neutral" variant="text">
                    {TEXTS.networksPrimaryWords}
                  </StatusBadge>
                ),
              },
            ]
          : (network.statuses ?? []).slice(0, 1),
      }))}
    />
  );
}

/** The rows of the demonstrations, the main one given. */
function networksOf(cell: string, primary: string): NetworkListItem[] {
  return TEXTS.networksNames.map((name, index) => {
    const id = `board-network-${cell}-${index}`;
    return {
      id,
      name,
      href: `#${id}`,
      linkLabel: `Ouvrir la page du réseau ${name}`,
      primary: id === primary,
      handle: TEXTS.networksHandles[index],
      icon: <NetworkIcon code={TEXTS.networksCodes[index]!} />,
      statuses: [
        index === 0
          ? {
              id: "line",
              content: (
                <StatusBadge
                  tone="success"
                  variant="text"
                  icon={CircleCheckIcon}
                >
                  {TEXTS.networksComplete}
                </StatusBadge>
              ),
            }
          : {
              id: "line",
              content: (
                <StatusBadge
                  tone="warning"
                  variant="text"
                  icon={TriangleAlertIcon}
                >
                  {index === 1
                    ? TEXTS.networksWrongLink
                    : TEXTS.networksIncomplete}
                </StatusBadge>
              ),
            },
        index === 0
          ? {
              id: "account",
              content: (
                <StatusBadge
                  tone="verified"
                  variant="text"
                  icon={BadgeCheckIcon}
                >
                  {TEXTS.networksAccountVerified}
                </StatusBadge>
              ),
            }
          : index === 1
            ? {
                id: "audience",
                content: (
                  <StatusBadge tone="info" variant="text" icon={HourglassIcon}>
                    {TEXTS.networksAudienceRequested}
                  </StatusBadge>
                ),
              }
            : {
                id: "account",
                content: (
                  <StatusBadge
                    tone="warning"
                    variant="text"
                    icon={CircleAlertIcon}
                  >
                    {TEXTS.networksAccountResume}
                  </StatusBadge>
                ),
              },
      ],
    };
  });
}

function NetworkStates() {
  return (
    <BoardSection
      component="network-list"
      title={TEXTS.networksTitle}
      note={TEXTS.networksNote}
    >
      <BoardState state="default" label={TEXTS.networksStates.default}>
        <NetworksDemo cell="default" />
      </BoardState>
      <BoardState state="read-only" label={TEXTS.networksStates.readOnly}>
        <NetworksDemo cell="read-only" readOnly />
      </BoardState>
      <BoardState state="mark" label={TEXTS.networksStates.mark}>
        <NetworksMarkDemo />
      </BoardState>
    </BoardSection>
  );
}

const PORTFOLIO_STATES: readonly Omit<PortfolioGridItem, "id" | "label">[] = [
  {
    state: { text: "Approuvé", icon: CircleCheckIcon, tone: "success" },
    caption: "Buddha bowl d'automne",
  },
  { state: { text: "En modération", icon: ClockIcon, tone: "neutral" } },
  { state: { text: "Refusé", icon: CircleAlertIcon, tone: "warning" } },
];

function portfolioItemsOf(cell: string, count: number): PortfolioGridItem[] {
  return Array.from({ length: count }, (_, index) => {
    const shown = PORTFOLIO_STATES[index % PORTFOLIO_STATES.length]!;
    return {
      ...shown,
      id: `board-visual-${cell}-${index}`,
      label: `Visuel ${index + 1}, ${shown.state.text}`,
    };
  });
}

function PortfolioStates() {
  const cells = [
    { state: "empty", count: 0, sending: false },
    { state: "filled", count: 3, sending: false },
    { state: "sending", count: 2, sending: true },
    { state: "full", count: 8, sending: false },
  ] as const;
  return (
    <BoardSection
      component="portfolio-grid"
      title={TEXTS.portfolioTitle}
      note={TEXTS.portfolioNote}
    >
      {cells.map(({ state, count, sending }) => (
        <BoardState
          key={state}
          state={state}
          label={TEXTS.portfolioStates[state]}
        >
          <PortfolioGrid
            variant="edit"
            className="w-full"
            items={portfolioItemsOf(state, count)}
            max={8}
            onOpen={() => undefined}
            loadingLabel={TEXTS.portfolioLoading}
            add={{
              label: TEXTS.portfolioAdd,
              busyLabel: TEXTS.portfolioSending,
              busy: sending,
              onAdd: () => undefined,
            }}
          />
        </BoardState>
      ))}
      <BoardState state="stack" label={TEXTS.portfolioStates.stack}>
        <PortfolioGrid
          variant="stack"
          items={[
            { id: "board-stack-0" },
            { id: "board-stack-1" },
            { id: "board-stack-2" },
          ]}
        />
      </BoardState>
      <BoardState state="stack-empty" label={TEXTS.portfolioStates.stackEmpty}>
        <PortfolioGrid variant="stack" items={[]} />
      </BoardState>
    </BoardSection>
  );
}

/** The formats as a screen drives them: a box ticked or unticked, the formats of a hidden group kept. */
function FormatsDemo({
  shown,
  initial,
  max,
}: {
  shown: readonly string[];
  initial: readonly string[];
  max?: number;
}) {
  const [value, setValue] = useState<string[]>([...initial]);
  return (
    <DeliverablesPicker
      className="w-full"
      label={TEXTS.formatsLabel}
      requiredLabel={TEXTS.formatsRequired}
      mode="choice"
      networks={TEXTS.formatsNetworks.filter((network) =>
        shown.includes(network.id),
      )}
      value={value}
      max={max}
      limitReachedText={TEXTS.formatsLimit}
      emptyText={TEXTS.formatsEmpty}
      onChange={setValue}
    />
  );
}

/** The formats of a campaign as a screen drives them: a quantity per format, the greatest one and the cap bounded. */
function QuantityDemo({
  shown,
  initial,
  max,
  maxQuantity = 20,
}: {
  shown: readonly string[];
  initial: Readonly<Record<string, number>>;
  max?: number;
  maxQuantity?: number;
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>({
    ...initial,
  });
  return (
    <DeliverablesPicker
      className="w-full"
      label={TEXTS.formatsLabel}
      labelHidden
      mode="quantity"
      networks={TEXTS.formatsNetworks
        .filter((network) => shown.includes(network.id))
        .map((network) => ({
          ...network,
          formats: network.formats.map((format) => ({
            ...format,
            quantity: quantities[format.code] ?? 0,
          })),
        }))}
      max={max}
      maxQuantity={maxQuantity}
      limitReachedText={TEXTS.formatsLimit}
      emptyText={TEXTS.formatsQuantityEmpty}
      lessLabel={TEXTS.formatsLess}
      moreLabel={TEXTS.formatsMore}
      onChange={(_, code, quantity) =>
        setQuantities((before) => ({ ...before, [code]: quantity }))
      }
    />
  );
}

function FormatsStates() {
  return (
    <BoardSection
      component="deliverables-picker"
      title={TEXTS.formatsTitle}
      note={`${TEXTS.formatsNote} ${TEXTS.formatsQuantityNote}`}
    >
      <BoardState state="zero" label={TEXTS.formatsStates.zero}>
        <FormatsDemo shown={[]} initial={[]} />
      </BoardState>
      <BoardState state="chosen" label={TEXTS.formatsStates.chosen}>
        <FormatsDemo
          shown={["instagram", "tiktok", "ugc"]}
          initial={["instagram_reel", "tiktok_video"]}
        />
      </BoardState>
      <BoardState state="unticked" label={TEXTS.formatsStates.unticked}>
        <FormatsDemo
          shown={["instagram", "ugc"]}
          initial={["instagram_reel", "tiktok_video"]}
        />
      </BoardState>
      <BoardState state="cap" label={TEXTS.formatsStates.cap}>
        <FormatsDemo
          shown={["instagram", "tiktok", "ugc"]}
          initial={["instagram_reel", "tiktok_video"]}
          max={2}
        />
      </BoardState>
      <BoardState
        state="quantity-zero"
        label={TEXTS.formatsStates.quantityZero}
      >
        <QuantityDemo shown={["instagram", "ugc"]} initial={{}} />
      </BoardState>
      <BoardState
        state="quantity-chosen"
        label={TEXTS.formatsStates.quantityChosen}
      >
        <QuantityDemo
          shown={["instagram", "ugc"]}
          initial={{ instagram_reel: 2, instagram_story: 3, tiktok_video: 1 }}
        />
      </BoardState>
      <BoardState
        state="quantity-bounds"
        label={TEXTS.formatsStates.quantityBounds}
      >
        <QuantityDemo
          shown={["instagram", "tiktok"]}
          initial={{ instagram_reel: 20, tiktok_video: 1 }}
          max={2}
        />
      </BoardState>
    </BoardSection>
  );
}

export function WizardBoard() {
  return (
    <>
      <WizardStates />
      <RecapStates />
      <OtpStates />
      <StepsStates />
      <CodeBoxStates />
      <FileUploadStates />
      <NetworkStates />
      <PortfolioStates />
      <FormatsStates />
    </>
  );
}
