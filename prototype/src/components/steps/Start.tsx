"use client";
import { useEffect } from "react";
import { LinkButton } from "@/components/ui";
import { readSaved, useStore } from "@/store";

const CHOICES = [
  { id: "kitchen", src: "/start/kitchen.png", title: "Kitchen", text: "Worktops, islands and upstands", ready: true },
  { id: "single", src: "/start/single.jpg", title: "Just one worktop", text: "Choose it, size it, add cut-outs", ready: true },
  { id: "bathroom", src: "/start/bathroom.jpg", title: "Bathroom", text: "Vanity tops for any basin", ready: false },
  { id: "desk", src: "/start/desk.jpg", title: "Desk", text: "Home office and study tops", ready: false },
  { id: "other", src: "/start/other.jpg", title: "Something else", text: "Shelves, tables, bars and more", ready: false },
];

export function Start() {
  const startNew = useStore((s) => s.startNew);
  const startSingle = useStore((s) => s.startSingle);
  const load = useStore((s) => s.load);
  const hasSaved = useStore((s) => s.hasSaved);
  const checkSaved = useStore((s) => s.checkSaved);
  useEffect(() => checkSaved(), [checkSaved]);
  return (
    <main className="flex-1 overflow-y-auto px-4 py-7 md:grid md:place-items-center md:px-12">
      <div className="mx-auto w-full max-w-[1344px]">
        <h1 className="text-2xl leading-snug font-semibold md:text-center md:text-[32px]">What are you building?</h1>
        <p className="mt-2 text-ink-2 md:text-center md:text-base">Design it in 3D, see the price as you go, and we cut it to fit.</p>
        <div className="mt-6 grid grid-cols-2 gap-3 md:mt-10 md:gap-5 lg:grid-cols-5">
          {CHOICES.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={!c.ready}
              onClick={() => (c.id === "single" ? startSingle() : startNew())}
              className="flex flex-col overflow-hidden rounded-lg border border-line bg-white text-left transition-shadow enabled:hover:border-leaf enabled:hover:shadow-float"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.src} alt="" className={`aspect-[318/300] w-full bg-room object-cover ${c.ready ? "" : "opacity-60"}`} />
              <span className="block p-3 md:p-5">
                <span className="block text-base font-semibold md:text-lg">{c.title}</span>
                <span className="block text-ink-2">{c.ready ? c.text : "Not in this prototype yet"}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-col gap-x-8 gap-y-3 md:mt-10 md:flex-row md:items-center md:justify-center">
          {hasSaved && (
            <LinkButton
              onClick={() => {
                const d = readSaved();
                if (d) load(d);
              }}
            >
              Open your saved design
            </LinkButton>
          )}
          <p>
            Need a hand? Call{" "}
            <a href="tel:01727260688" className="underline">
              01727 260688
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
