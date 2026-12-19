import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  base: "/pretfacture-demo/",
  plugins: [react()],
  resolve: {
    alias: {
      "@/app/actions/dossiers": path.resolve(process.cwd(), "src/stubs/dossiers.ts"),
      "@/app/actions/auth": path.resolve(process.cwd(), "src/stubs/auth.ts"),
      "@": path.resolve(process.cwd(), "src"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});