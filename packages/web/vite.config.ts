import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const { PORT = "3000" } = loadEnv(mode, "../../", "PORT");
  return {
    envDir: "../../",
    plugins: [
      tanstackRouter({
        target: "react",
        autoCodeSplitting: true,
        codeSplittingOptions: {
          splitBehavior: ({ routeId }) =>
            routeId.startsWith("/workspace")
              ? [["component", "loader", "pendingComponent", "errorComponent", "notFoundComponent"]]
              : undefined,
        },
      }),
      react(),
      tailwindcss(),
      paraglideVitePlugin({ project: "./project.inlang" }),
    ],
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: { "/api": `http://127.0.0.1:${PORT}` },
    },
  };
});
