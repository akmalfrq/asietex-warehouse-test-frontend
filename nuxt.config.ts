// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  ssr: false,

  app: {
    baseURL: "/app/", // harus sama dengan nama folder di public Laravel
  },

  modules: ["@nuxt/eslint", "@nuxt/ui", "@pinia/nuxt"],

  devtools: {
    enabled: true,
  },

  css: ["~/assets/css/main.css"],

  ui: {
    eslint: {
      rules: {
        "no-unknown-classes": "error",
        "no-conflicting-classes": "error",
        "no-palette-colors": "error",
      },
    },
  },

  routeRules: {
    "/": { prerender: true },
  },

  compatibilityDate: "2026-06-30",

  eslint: {
    config: {
      stylistic: {
        commaDangle: "never",
        braceStyle: "1tbs",
      },
    },
  },

  pinia: {
    storesDirs: ["./app/stores/**"],
  },

  runtimeConfig: {
    public: { apiBase: "http://localhost:8000/api" },
  },
});
