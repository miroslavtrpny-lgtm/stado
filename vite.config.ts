import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  base: "./", // GitHub Pages (relatívne cesty)
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  server: { port: 5180 },
  build: {
    rolldownOptions: {
      output: {
        // knihovny zvlášť → prohlížeč si je zapamatuje i po aktualizaci aplikace
        advancedChunks: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            { name: "supabase", test: /node_modules[\\/]@supabase[\\/]/ },
            { name: "grafy", test: /node_modules[\\/](recharts|d3-|victory|es-toolkit|immer|redux|@reduxjs|reselect|decimal\.js)/ },
          ],
        },
      },
    },
  },
});
