-- Photo de catégorie ({publicId, url, alt, ordre}) — affichée sur
-- l'accueil dès que la catégorie est publiée, avant le 1er produit.
ALTER TABLE "categories" ADD COLUMN "image" JSONB;
