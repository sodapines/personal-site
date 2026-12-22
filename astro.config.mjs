import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://sdp.moe",
  // 39charts shares a page with VOCALOIDLE now, so old links still work
  redirects: {
    "/projects/39charts": "/projects/vocaloidle/",
  },
});
