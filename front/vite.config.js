import { defineConfig } from "vite";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
      "/dictionary.json": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
});
