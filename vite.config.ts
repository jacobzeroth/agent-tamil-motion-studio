import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      // Runtime data (renders, DB, uploads) is never source. Watching it
      // crashes Vite on Windows (EBUSY) when a render locks an MP4 mid-write.
      ignored: ["**/projects/**", "**/data/**", "**/out/**"],
    },
    proxy: {
      "/api": "http://127.0.0.1:4317",
      // `/projects` is also a studio route. Only proxy asset requests so a
      // refresh on /projects/demo stays inside the SPA instead of hitting the
      // media server.
      "^/projects/[^/]+/(audio|renders)/": {
        target: "http://127.0.0.1:4317",
      },
      "/files": "http://127.0.0.1:4317",
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
