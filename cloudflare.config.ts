import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "tradeos",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-17",
    compatibilityFlags: ["nodejs_compat"],
    // Run next to the database (Neon, AWS Singapore): pages make several queries each.
    placement: { region: "aws:ap-southeast-1" },
    observability: { enabled: true },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      GROQ_MODEL: bindings.text("llama-3.3-70b-versatile"),
      DATABASE_URL: bindings.secret(),
      TOKEN_ENCRYPTION_KEY: bindings.secret(),
      CRON_SECRET: bindings.secret(),
    },
  }),
});
