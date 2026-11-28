import type { Metadata } from "next";
import { ActionLink } from "@/components/ui/ActionLink";
import {
  BOARD_FAMILIES,
  BoardHeader,
  boardTitle,
  type BoardFamily,
} from "./board-section.board";

// The index of the backoffice component state board (RUC-01, D88): not a page of the product. Each
// family has its page, `state-board/<family>`.

const INTRO =
  "Outil interne, absent des constructions de staging et de production. Données synthétiques.";

export const metadata: Metadata = { title: boardTitle() };

export default function StateBoardPage() {
  return (
    <>
      <BoardHeader title={boardTitle()} intro={INTRO} />
      <ul className="flex flex-col gap-3">
        {(Object.keys(BOARD_FAMILIES) as BoardFamily[]).map((family) => (
          <li key={family}>
            <ActionLink variant="go" href={`/state-board/${family}`}>
              {BOARD_FAMILIES[family]}
            </ActionLink>
          </li>
        ))}
      </ul>
    </>
  );
}
