"use client";

import { useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { definirPhotoCategorie } from "./actions";

export interface PhotoCat {
  publicId: string;
  url: string;
  alt: string;
  ordre: number;
}

// Photo illustrant la catégorie sur l'accueil — upload signé Cloudinary
// (dossier soukeyna/categories) puis enregistrement via action serveur.
export function PhotoCategorie({
  id,
  image,
}: {
  id: number;
  image: PhotoCat | null;
}) {
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");

  async function envoyer(fichiers: FileList | null) {
    const fichier = fichiers?.[0];
    if (!fichier) return;
    setErreur("");
    setChargement(true);
    try {
      const sig = await fetch("/api/admin/upload-signature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder: "soukeyna/categories" }),
      });
      if (!sig.ok) {
        const d = await sig.json().catch(() => ({}));
        throw new Error(d.erreur ?? "Signature impossible");
      }
      const { cloudName, apiKey, timestamp, signature, folder } =
        await sig.json();
      const fd = new FormData();
      fd.append("file", fichier);
      fd.append("api_key", apiKey);
      fd.append("timestamp", String(timestamp));
      fd.append("signature", signature);
      fd.append("folder", folder);
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        { method: "POST", body: fd }
      );
      if (!res.ok) throw new Error("Échec de l'envoi vers Cloudinary");
      const data = await res.json();
      await definirPhotoCategorie(id, {
        publicId: data.public_id,
        url: data.secure_url,
        alt: fichier.name,
        ordre: 0,
      });
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Erreur d'envoi");
    } finally {
      setChargement(false);
    }
  }

  async function retirer() {
    setErreur("");
    setChargement(true);
    try {
      await definirPhotoCategorie(id, null);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Erreur");
    } finally {
      setChargement(false);
    }
  }

  if (image) {
    return (
      <div>
        <div className="group relative w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.url}
            alt={image.alt}
            className="size-10 rounded-lg border border-border object-cover"
          />
          <button
            type="button"
            onClick={retirer}
            disabled={chargement}
            aria-label="Retirer la photo"
            className="absolute -right-1.5 -top-1.5 grid size-5 cursor-pointer place-items-center rounded-full bg-white text-foreground shadow ring-1 ring-border transition-colors hover:text-destructive"
          >
            <X className="size-3" />
          </button>
        </div>
        {erreur && <p className="mt-1 text-xs text-destructive">{erreur}</p>}
      </div>
    );
  }

  return (
    <div>
      <label
        className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-input px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-vert hover:text-vert ${chargement ? "pointer-events-none opacity-60" : ""}`}
      >
        <ImagePlus className="size-3.5" />
        {chargement ? "Envoi…" : "Photo"}
        <input
          type="file"
          accept="image/*"
          disabled={chargement}
          onChange={(e) => envoyer(e.target.files)}
          className="sr-only"
        />
      </label>
      {erreur && <p className="mt-1 text-xs text-destructive">{erreur}</p>}
    </div>
  );
}
