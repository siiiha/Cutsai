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
      // AI작성: 사전 목록과 초성별 JSON 요청을 백엔드로 전달한다.
      "/dictionary": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
});
