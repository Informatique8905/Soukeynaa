// Configuration Prisma 7 — Boutique SOUKEYNA
// Charge .env.local en priorité (convention Next.js), puis .env
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: [".env.local", ".env"] });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
    // Shadow DB dédiée (créée avec TEMPLATE template0) — la template1
    // de `prisma dev` contient le schéma de l'app, un clonage implicite
    // y rejouerait les migrations sur des objets déjà existants.
    shadowDatabaseUrl: process.env["SHADOW_DATABASE_URL"],
  },
});
