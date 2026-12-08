-- Idempotence du checkout : une double-soumission retrouve la commande
-- existante au lieu d'en créer une seconde (P2002 = déjà créée).
ALTER TABLE "orders" ADD COLUMN "cleIdempotence" TEXT;
CREATE UNIQUE INDEX "orders_cleIdempotence_key" ON "orders"("cleIdempotence");

-- Jetons « mot de passe oublié » : haché SHA-256, usage unique, durée
-- de vie courte.
CREATE TABLE "password_reset_tokens" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "utiliseLe" TIMESTAMP(3),
    "expireLe" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "password_reset_tokens_tokenHash_key" ON "password_reset_tokens"("tokenHash");
CREATE INDEX "password_reset_tokens_userId_idx" ON "password_reset_tokens"("userId");
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
