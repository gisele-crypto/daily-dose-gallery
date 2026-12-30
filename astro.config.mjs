import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://www.studiodsgnn.com",
  trailingSlash: "always",
  build: { format: "directory" },
  // Load the next page as soon as a visitor hovers or taps a link, so it opens instantly.
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  // Photos from Sanity and the Instagram feed are fetched and resized at build time.
  image: {
    domains: ["cdn.sanity.io"],
    remotePatterns: [
      { protocol: "https", hostname: "**.cdninstagram.com" },
      { protocol: "https", hostname: "**.fbcdn.net" },
    ],
  },
});
