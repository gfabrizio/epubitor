import { defineConfig } from "vite";
import { installReview } from "./server/review.js";

export default defineConfig({
  plugins: [
    {
      name: "local-review",
      configureServer: installReview,
      configurePreviewServer: installReview,
    },
  ],
});
