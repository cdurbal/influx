import type { Metadata } from "next";
import { BoardHeader, boardTitle } from "../board-section.board";
import { TableBoard } from "../table.board";

const INTRO =
  "Ligne 03 de RUC : le tableau dense, les filtres, le pied de liste et la barre d’action.";

export const metadata: Metadata = { title: boardTitle("table") };

export default function TableBoardPage() {
  return (
    <>
      <BoardHeader title={boardTitle("table")} intro={INTRO} />
      <TableBoard />
    </>
  );
}
