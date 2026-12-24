import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/ – settings for Tauri: fixed port, Rust errors stay visible, src-tauri not watched
export default defineConfig(() => ({
  plugins: [react()],
  clearScreen: false,
  // Some tests go through whole recorded talks; on a busy or slow computer that takes more than the usual 5 s
  test: { testTimeout: 30_000 },
  // A desktop app loads from disk; one bundle is fine
  build: { chunkSizeWarningLimit: 2000 },
  server: {
    port: 1460,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**", "**/crates/**", "**/.scratch/**"] },
  },
}));
