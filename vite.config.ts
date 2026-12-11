import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/ – settings for Tauri: fixed port, Rust errors stay visible, src-tauri not watched
export default defineConfig(() => ({
  plugins: [react()],
  clearScreen: false,
  // A desktop app loads from disk; one bundle is fine
  build: { chunkSizeWarningLimit: 2000 },
  server: {
    port: 1450,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**", "**/crates/**", "**/.scratch/**"] },
  },
}));
