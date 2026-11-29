import type { Metadata } from "next";
import { BoardHeader, boardTitle } from "../board-section.board";
import { FormsBoard } from "../forms.board";

const INTRO =
  "Ligne 02 de RUC : les jumeaux des champs, des choix, du dialogue et de la divulgation.";

export const metadata: Metadata = { title: boardTitle("forms") };

export default function FormsBoardPage() {
  return (
    <>
      <BoardHeader title={boardTitle("forms")} intro={INTRO} />
      <FormsBoard />
    </>
  );
}
