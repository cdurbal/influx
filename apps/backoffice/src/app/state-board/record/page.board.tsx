import type { Metadata } from "next";
import { BoardHeader, boardTitle } from "../board-section.board";
import { RecordBoard } from "../record.board";

const INTRO =
  "Ligne 06 de RUC : la fiche et sa colonne de propriétés, l’historique, la vue identifiée, les chiffres clés, les raisons, la lecture et l’aperçu.";

export const metadata: Metadata = { title: boardTitle("record") };

export default function RecordBoardPage() {
  return (
    <>
      <BoardHeader title={boardTitle("record")} intro={INTRO} />
      <RecordBoard />
    </>
  );
}
