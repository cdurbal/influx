"use client";

// Queue 7, « Campagnes à valider » (docs/mvp/09 RG5, RG85, RG87, RG95; 15 RG26 to RG28, RG33; 17b §2.7 line 6,
// §3.8; jalons/l3c/modele.md §1; L3C-08; E16.1, jalons/ruj/modele-po.md §2): the columns of the queue on the template
// of the lists. The list shows the title with its alerts beside it, the deadline, the brand, the category and the
// examination (one, or the two of an enhanced review): no brief, no band, no budget (the decision screen holds
// them). An entry opens the decision screen, which takes it in charge; the link here is a plain link, the claim is
// the opening's, journaled by apps/api. The counters ride on the answer of the list, as for queues 2 and 3. The
// queue has no filter of its own: the contract is closed on the common ones (15 RG33).
import type {
  CampaignEntriesSearchBody,
  CampaignEntryRow,
} from "@influx/contracts/campaign-review";
import { messages } from "@/messages/fr";
import { searchCampaignEntries } from "./backoffice-api";
import {
  CAMPAIGN_REVIEW_LIST,
  campaignAlertWords,
  campaignBrandWords,
  campaignCategoryWords,
  campaignReviewWords,
  campaignTitleWords,
} from "./campaign-queue-view";
import { DueText, LockText, NameCell, OwnerText, WrapText } from "./QueueCells";
import { QueueTemplate, type QueueColumn } from "./QueueTemplate";
import { linkLabel, rowNotes } from "./queue-view-model";

const t = messages.campaignQueue;

const COLUMNS: readonly QueueColumn<CampaignEntryRow>[] = [
  {
    key: "title",
    header: t.columns.title,
    cell: (row, asOf) => (
      <NameCell
        name={campaignTitleWords(row)}
        notes={rowNotes(row, asOf, campaignAlertWords(row))}
      />
    ),
  },
  {
    key: "due",
    header: t.columns.due,
    sorted: true,
    cell: (row, asOf) => <DueText row={row} asOf={asOf} />,
  },
  { key: "brand", header: t.columns.brand, cell: campaignBrandWords },
  { key: "category", header: t.columns.category, cell: campaignCategoryWords },
  {
    key: "review",
    header: t.columns.review,
    cell: (row) => <WrapText>{campaignReviewWords(row)}</WrapText>,
  },
  {
    key: "owner",
    header: t.columns.owner,
    cell: (row) => <OwnerText owner={row.owner} />,
  },
  {
    key: "holder",
    header: t.columns.holder,
    cell: (row) => <LockText row={row} />,
  },
];

export function CampaignQueueScreen() {
  return (
    <QueueTemplate<CampaignEntryRow, CampaignEntriesSearchBody>
      title={messages.queue.campaigns}
      lead={t.lead}
      tableLabel={t.tableLabel}
      ownFilters={[]}
      columns={COLUMNS}
      entryOf={(row) => ({
        href: `${CAMPAIGN_REVIEW_LIST}/${row.id}`,
        label: linkLabel(
          t.openEntryOf(campaignTitleWords(row), campaignBrandWords(row)),
          campaignAlertWords(row),
        ),
      })}
      loadEntries={searchCampaignEntries}
    />
  );
}
