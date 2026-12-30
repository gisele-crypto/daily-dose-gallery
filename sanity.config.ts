import { createElement, Fragment } from "react";
import { defineConfig, type LayoutProps } from "sanity";
import { structureTool } from "sanity/structure";
import { nlNLLocale } from "@sanity/locale-nl-nl";
import { schemaTypes, singletons } from "./studio/schemas";
import { translateAction } from "./studio/actions/translate";

const singletonTypes = new Set(singletons.map((s) => s.type));

/**
 * Keeps a free strip at the bottom of the screen, so the Netlify badge
 * (bottom right, on the free plan) never covers the Publish button.
 */
const BOTTOM_STRIP = `
  html, body { background: #f2f2f2; }
  #sanity { height: calc(100vh - 64px) !important; height: calc(100dvh - 64px) !important; }
`;
function Layout(props: LayoutProps) {
  return createElement(Fragment, null, createElement("style", null, BOTTOM_STRIP), props.renderDefault(props));
}

export default defineConfig({
  name: "studio-dsgnn",
  title: "Studio DSGNN",
  basePath: "/cms",
  projectId: process.env.SANITY_STUDIO_PROJECT_ID ?? "missing-project-id",
  dataset: process.env.SANITY_STUDIO_DATASET ?? "production",
  studio: { components: { layout: Layout } },
  // Keep the login token in the browser, so the translate button can show the
  // website that the person is logged in to the CMS.
  auth: { loginMethod: "token" },
  plugins: [
    nlNLLocale(),
    structureTool({
      title: "Inhoud",
      structure: (S) =>
        S.list()
          .title("Inhoud")
          .items([
            S.listItem()
              .title("Bestellingen")
              .id("orders")
              .child(
                S.documentList()
                  .title("Bestellingen")
                  .schemaType("order")
                  .filter('_type == "order"')
                  .defaultOrdering([{ field: "createdAt", direction: "desc" }]),
              ),
            S.divider(),
            S.documentTypeListItem("artwork").title("Kunstwerken"),
            S.documentTypeListItem("artist").title("Kunstenaars"),
            S.documentTypeListItem("product").title("Designproducten"),
            S.documentTypeListItem("interiorProject").title("Interieurprojecten"),
            S.documentTypeListItem("studioService").title("Studiodiensten"),
            S.divider(),
            ...singletons.map((s) =>
              S.listItem()
                .title(s.title)
                .id(s.id)
                .child(S.document().schemaType(s.type).documentId(s.id).title(s.title)),
            ),
          ]),
    }),
  ],
  schema: {
    types: schemaTypes,
    // Pages and settings exist once, orders come from the checkout:
    // no "new" button for them.
    templates: (templates) =>
      templates.filter((t) => !singletonTypes.has(t.schemaType) && t.schemaType !== "order"),
  },
  document: {
    actions: (actions, { schemaType }) => {
      if (schemaType === "order") return actions.filter((a) => a.action !== "duplicate");
      const list = singletonTypes.has(schemaType)
        ? actions.filter((a) => !["duplicate", "delete", "unpublish"].includes(a.action ?? ""))
        : actions;
      // "Vertaal naar Engels" right after Publish.
      return [list[0], translateAction, ...list.slice(1)].filter(Boolean);
    },
  },
});
