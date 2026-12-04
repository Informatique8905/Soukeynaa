import { Skeleton } from "@/components/ui/skeleton";

// Le squelette épouse la nouvelle structure des pages (en-tête façon
// application : ronds retour/recherche/panier, titre, puces, grille) —
// aucun saut de mise en page quand le contenu arrive.
export default function Chargement() {
  return (
    <main className="mx-auto max-w-7xl px-4 pb-6 pt-3">
      <div className="flex items-center gap-2.5 pt-1">
        <Skeleton className="size-11 shrink-0 rounded-full" />
        <Skeleton className="h-11 min-w-0 flex-1 rounded-full" />
        <Skeleton className="size-11 shrink-0 rounded-full" />
      </div>
      <Skeleton className="mt-4 h-8 w-44 rounded-lg" />
      <div className="mt-4 flex gap-2 overflow-hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-24 shrink-0 rounded-full" />
        ))}
      </div>
      <div className="cascade mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="rounded-[1.75rem] bg-white p-2.5 ring-1 ring-black/5">
            <Skeleton className="aspect-[4/4.25] w-full rounded-[1.35rem]" />
            <Skeleton className="mx-1 mt-2.5 h-3 w-1/3" />
            <Skeleton className="mx-1 mt-1.5 h-4 w-3/4" />
            <Skeleton className="mx-1 mb-1 mt-2 h-4 w-1/2" />
          </div>
        ))}
      </div>
    </main>
  );
}
