import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Relative base: the build works from any folder it is uploaded to.
export default defineConfig({ base: "./", plugins: [react()] });
