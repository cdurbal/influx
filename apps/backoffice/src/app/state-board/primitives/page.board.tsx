import type { Metadata } from "next";
import { BoardHeader, boardTitle } from "../board-section.board";
import { PrimitivesBoard } from "../primitives.board";

const INTRO =
  "Ligne 01 de RUC : les jumeaux de la structure, des listes, des états, des actions et des badges.";

export const metadata: Metadata = { title: boardTitle("primitives") };

export default function PrimitivesBoardPage() {
  return (
    <>
      <BoardHeader title={boardTitle("primitives")} intro={INTRO} />
      <PrimitivesBoard />
    </>
  );
}
