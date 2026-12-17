import { artist } from "./artist";
import { artwork } from "./artwork";
import { contactPage, homePage, privacyPage, settings, studioPage, termsPage } from "./pages";
import { interiorProject, order, product, studioService } from "./shop";

export const schemaTypes = [
  artwork,
  artist,
  product,
  interiorProject,
  studioService,
  order,
  homePage,
  studioPage,
  contactPage,
  privacyPage,
  termsPage,
  settings,
];

/** One-of-a-kind documents with a fixed id. */
export const singletons = [
  { type: "homePage", id: "homePage", title: "Homepage" },
  { type: "studioPage", id: "studioPage", title: "Studio" },
  { type: "contactPage", id: "contactPage", title: "Contact" },
  { type: "privacyPage", id: "privacyPage", title: "Privacyverklaring" },
  { type: "termsPage", id: "termsPage", title: "Algemene voorwaarden" },
  { type: "settings", id: "settings", title: "Studiogegevens" },
];
