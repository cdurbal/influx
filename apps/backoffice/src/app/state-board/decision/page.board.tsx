import type { Metadata } from "next";
import { BoardHeader, boardTitle } from "../board-section.board";
import { DecisionBoard } from "../decision.board";

const INTRO =
  "Ligne 05 de RUC : le cadre unique de décision, sa colonne et les points à contrôler.";

export const metadata: Metadata = { title: boardTitle("decision") };

export default function DecisionBoardPage() {
  return (
    <>
      <BoardHeader title={boardTitle("decision")} intro={INTRO} />
      <DecisionBoard />
    </>
  );
}
