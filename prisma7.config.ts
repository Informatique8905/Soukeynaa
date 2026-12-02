// Alias de compatibilité — la pre-deploy command configurée manuellement
// dans le dashboard Railway référence encore ce nom (--config prisma7.config.ts).
// La configuration réelle est dans prisma.config.ts (nom standard).
export { default } from "./prisma.config";
