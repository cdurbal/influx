import type { Metadata } from "next";
import { BoardHeader, boardTitle } from "../board-section.board";
import { IdentifiedBoard } from "../identified.board";

const INTRO =
  "Ligne 07 de RUC : la carte identifiée, le dialogue des filtres et son groupe interne, la galerie.";

export const metadata: Metadata = { title: boardTitle("identified") };

export default function IdentifiedBoardPage() {
  return (
    <>
      <BoardHeader title={boardTitle("identified")} intro={INTRO} />
      <IdentifiedBoard />
    </>
  );
}
