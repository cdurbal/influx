// The breadcrumb of the shell (docs/mvp/17b §1.7; archives/jalons/ruc/modele-archi.md §7): "⟨entry⟩ › ⟨screen⟩",
// then the text of a page that names itself, above the page, drawn from crumbsOf (bo-nav.ts). A plain ordered list, never a second <nav> (D74,
// TN9), and no `aria-current`: the page keeps the one of the rail (E04.1-CA05). Pure: the link
// component comes as a prop, as in BoNav.
import type { ComponentType } from "react";
import { messages } from "@/messages/fr";
import type { BoCrumb } from "./bo-nav";
import type { BoNavLinkProps } from "./BoNav";
import {
  CRUMB_CLASSES,
  CRUMB_ICON_CLASSES,
  CRUMB_LINK_CLASSES,
  CRUMBS_CLASSES,
} from "./shell-classes";
import { ChevronRightIcon } from "./ui/icons";

export function BoCrumbs({
  crumbs,
  LinkComponent,
}: {
  crumbs: readonly BoCrumb[];
  LinkComponent: ComponentType<BoNavLinkProps>;
}) {
  if (crumbs.length === 0) {
    return null;
  }
  return (
    <ol aria-label={messages.shell.breadcrumb} className={CRUMBS_CLASSES}>
      {crumbs.map((crumb, index) => {
        const text = "text" in crumb ? crumb.text : messages.nav[crumb.label];
        return (
          <li
            key={"text" in crumb ? (crumb.href ?? "page") : crumb.label}
            className={CRUMB_CLASSES}
          >
            {index === 0 ? null : (
              <ChevronRightIcon
                aria-hidden="true"
                className={CRUMB_ICON_CLASSES}
              />
            )}
            {crumb.href === null ? (
              text
            ) : (
              <LinkComponent href={crumb.href} className={CRUMB_LINK_CLASSES}>
                {text}
              </LinkComponent>
            )}
          </li>
        );
      })}
    </ol>
  );
}
