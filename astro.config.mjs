import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://www.studiodsgnn.com",
  trailingSlash: "always",
  build: { format: "directory" },
  // Photos from Sanity and the Instagram feed are fetched and resized at build time.
  image: {
    domains: ["cdn.sanity.io"],
    remotePatterns: [
      { protocol: "https", hostname: "**.cdninstagram.com" },
      { protocol: "https", hostname: "**.fbcdn.net" },
    ],
  },
});
