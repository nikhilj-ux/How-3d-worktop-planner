"use client";
import { Choice, Group, Heading, Note, Problem } from "@/components/ui";
import { CHECKED_ON } from "@/lib/catalogue";
import { issues } from "@/lib/rules";
import { useStore } from "@/store";

const WOODS = [
  { id: "prime-oak", name: "Prime Oak", ready: true },
  { id: "oak", name: "Oak", ready: false },
  { id: "walnut", name: "Walnut", ready: false },
  { id: "ash", name: "Ash", ready: false },
  { id: "iroko", name: "Iroko", ready: false },
  { id: "prime-beech", name: "Prime Beech", ready: false },
];

export function MaterialStep() {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const wrong = issues(d).filter((i) => i.step === "measure");
  return (
    <>
      <Heading title="Choose your material" text="Your kitchen updates as you pick. Zoom in to check the grain." />
      <Choice
        label="Material type"
        value="wood"
        onChange={() => {}}
        options={[
          { value: "wood", label: "Solid wood" },
          { value: "compact", label: "Compact", off: "Not in this prototype yet" },
          { value: "laminate", label: "Laminate", off: "Not in this prototype yet" },
          { value: "surface", label: "Solid surface", off: "Not in this prototype yet" },
        ]}
      />
      <ul className="grid grid-cols-3 gap-x-3 gap-y-4">
        {WOODS.map((w) => (
          <li key={w.id} aria-current={w.ready || undefined} className={w.ready ? "" : "opacity-45"}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/swatches/${w.id}.jpg`} alt="" className={`aspect-[4/3] w-full rounded-md object-cover ${w.ready ? "outline-[3px] -outline-offset-[3px] outline-leaf" : ""}`} />
            <p className="mt-1.5 font-semibold">{w.name}</p>
            <p className="text-xs text-ink-2">{w.ready ? "from £130.00" : "Coming next"}</p>
          </li>
        ))}
      </ul>
      <Group title="Thickness">
        <Choice
          label="Thickness"
          value={d.thickness}
          onChange={(thickness) => set((x) => ({ ...x, thickness, joinOk: [] }))}
          options={[
            { value: 20, label: "20 mm" },
            { value: 27, label: "27 mm" },
            { value: 40, label: "40 mm" },
          ]}
        />
      </Group>
      {wrong.map((i) => (
        <Problem key={i.top + i.title} issue={i} />
      ))}
      <Note>
        Prices and stock are a copy taken on {CHECKED_ON}.
      </Note>
    </>
  );
}
