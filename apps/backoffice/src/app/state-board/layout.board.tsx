import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AnnouncerProvider } from "@/components/ui/Announcer";

// The frame of every page of the backoffice component state board (RUC-01, D88;
// archives/jalons/ruc/modele-archi.md §8): outside (app), so no shell and no session. The KEO charter comes
// from the root layout alone. Next.js serves it only when the `board.tsx` page extension is on
// (src/config/state-board.ts): a deployed build holds none of it. It carries the mark the build test
// looks for and the region of the announcer.

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function StateBoardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <main
      data-state-board=""
      className="mx-auto flex w-full max-w-(--container-max) flex-col gap-8 px-page-gutter py-section-header"
    >
      <AnnouncerProvider>{children}</AnnouncerProvider>
    </main>
  );
}
