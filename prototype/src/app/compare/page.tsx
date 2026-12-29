"use client";
// For checking the 3D worktops against the shop's photos. Nothing in the builder links here.
// /compare?p=walnut-worktop&view=corner shows one, and &bare hides everything but the picture.
import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import type { SampleView } from "@/components/scene/Sample";
import { isProduct, PRODUCTS } from "@/lib/catalogue";

const Sample = dynamic(() => import("@/components/scene/Sample"), { ssr: false });
const VIEWS: SampleView[] = ["corner", "end", "top", "slab"];
const watch = (go: () => void) => {
  window.addEventListener("popstate", go);
  return () => window.removeEventListener("popstate", go);
};

export default function Compare() {
  const search = useSyncExternalStore(watch, () => location.search, () => "");
  const q = new URLSearchParams(search);
  const asked = q.get("p");
  const product = isProduct(asked) ? asked : PRODUCTS[0].id;
  const view = VIEWS.find((v) => v === q.get("view")) ?? "corner";
  const go = (p: string, v: string) => {
    history.replaceState(null, "", `?p=${p}&view=${v}`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };
  if (q.has("bare")) return <div className="h-dvh w-dvw"><Sample product={product} view={view} /></div>;
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Compare with the shop</h1>
      <div className="flex gap-3">
        <select aria-label="Worktop" value={product} onChange={(e) => go(e.target.value, view)} className="h-11 rounded-lg border border-line-2 px-3">
          {PRODUCTS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select aria-label="View" value={view} onChange={(e) => go(product, e.target.value)} className="h-11 rounded-lg border border-line-2 px-3">
          {VIEWS.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-lg">
          <Sample product={product} view={view} />
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/swatches/${product}.webp`} alt="The shop's photo" className="w-full rounded-lg" />
      </div>
    </main>
  );
}
