"use client";
// "See how it works", one for each tool. They cover the same points as the live builder's guides.
import { useEffect, useRef, type ReactNode } from "react";
import { Icon, LinkButton, Tip } from "@/components/ui";
import { FEES, pounds } from "@/lib/catalogue";
import type { FeatureId } from "@/lib/design";
import { FIT_NAME, TOOL } from "@/lib/features";
import { CUTOUT_MIN, EDGE_GAP, ELLIPSE_MIN, END_GAP, HOLE_EDGE, HOLE_MAX, HOLE_MIN, IRREGULAR_MIN, SINK_RADIUS_MIN, topOf } from "@/lib/rules";
import { useStore, workOn, workTop } from "@/store";
import { AngleDrawing, BarDrawing, CutDrawing, CutoutDrawing, EllipseDrawing, HoleDrawing, IrregularDrawing, JointDrawing, RadiusDrawing, SidesDrawing } from "./GuideDrawings";

const H = ({ children }: { children: ReactNode }) => <h2 className="-mb-2 text-base font-semibold">{children}</h2>;
const Points = ({ children }: { children: ReactNode }) => <ul className="space-y-2">{children}</ul>;
const Point = ({ children }: { children: ReactNode }) => (
  <li className="flex gap-2.5">
    <Icon name="check" size={18} className="mt-0.5 text-leaf" />
    <span>{children}</span>
  </li>
);

/** The price of one long side on the customer's own worktop. */
function FaceExample() {
  const d = useStore(workOn);
  const top = useStore(workTop);
  const t = topOf(d, top)!;
  return (
    <p>
      The Face of this worktop is {t.length / 1000}m long, so profiling it costs {pounds(Math.round((t.length / 1000) * FEES.edgePerMetre))}.
    </p>
  );
}

const yes = <Icon name="check" size={18} className="mx-auto text-leaf" />;
const no = <Icon name="close" size={18} className="mx-auto text-ink-3" />;
const OIL: [string, ReactNode, ReactNode, boolean?][] = [
  ["Number of coats applied", "3", "5"],
  ["Further oiling required", "Not required", "Not required"],
  ["Ready to use", yes, yes, true],
  ["Money back if it fails the water test*", yes, yes, true],
  ["Stain proof", no, yes, true],
  ["18-month warranty against maintenance", no, yes, true],
];

export const GUIDES: Record<FeatureId, { link: string; title: string; body: ReactNode }> = {
  cut: {
    link: "See how cut to size works",
    title: "Understanding Cut Pricing",
    body: (
      <>
        <CutDrawing />
        <H>First Cut: {pounds(FEES.firstCut)}</H>
        <p>This takes a stock board down to one of your sizes. A worktop that only needs shortening has just this cut.</p>
        <H>Additional Cuts: {pounds(FEES.nextCut)} each</H>
        <p>You pay this for every cut after the first on the same worktop. Trimming the width as well as the length is one more cut. So is cutting an offcut to a custom size.</p>
        <Tip>Match a stock size exactly and there is nothing to pay for cutting.</Tip>
      </>
    ),
  },
  edge: {
    link: "See how edge profile works",
    title: "Understanding Edge Profiling",
    body: (
      <>
        <p>An edge profile shapes the edges people see and touch. It can be softly rounded or cut at an angle.</p>
        <SidesDrawing />
        <p>Back is the side against the wall. Face is the side you stand at. Most kitchens only need the Face, and any end that is on show.</p>
        <H>What it costs</H>
        <p>{pounds(FEES.edgePerMetre)} for each metre of every side you choose. All six profiles cost the same.</p>
        <FaceExample />
      </>
    ),
  },
  bevel: {
    link: "See how bevel edge works",
    title: "Understanding bevelled edges",
    body: (
      <>
        <p>A bevel takes the sharp corner off the top and bottom edges, then we polish it. Both faces can then be used.</p>
        <SidesDrawing />
        <p>Back is the side against the wall. Face is the side you stand at.</p>
        <H>What it costs</H>
        <p>{pounds(FEES.bevelPerMetre)} for each metre of every side you choose.</p>
      </>
    ),
  },
  oil: {
    link: "See how oiling works",
    title: "Why we recommend SmoothGuard 5X Oiling System",
    body: (
      <>
        <p>SmoothGuard 5X is built up in 12 steps. We sand with different grits between coats, and change how much oil goes on each time. That gives a smoother surface and a more even sheen.</p>
        <p>It comes with an 18-month warranty against maintenance. After that, do the water test, and oil the worktop if it needs it.</p>
        <H>3-Coat vs SmoothGuard 5X</H>
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-line-2">
              <td />
              <th scope="col" className="px-2 py-2.5 font-semibold">
                3-Coat Oiling
              </th>
              <th scope="col" className="px-2 py-2.5 font-semibold">
                SmoothGuard 5X
              </th>
            </tr>
          </thead>
          <tbody>
            {OIL.map(([name, three, five, ticks]) => (
              <tr key={name} className="border-b border-line">
                <th scope="row" className="w-[42%] py-2.5 pr-2 text-left font-normal">
                  {name}
                </th>
                {[three, five].map((v, i) => (
                  <td key={i} className="px-2 py-2.5 text-center">
                    {v}
                    {ticks && <span className="sr-only">{v === yes ? "Yes" : "No"}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <Tip>*The water test: put a drop of water the size of a 5p coin on the worktop. If it sits on top in a bead, the oil is fine. If it sinks in, the wood needs oiling again.</Tip>
      </>
    ),
  },
  bar: {
    link: "See how steel reinforcement works",
    title: "What is Steel Reinforcement and why does your worktop need it?",
    body: (
      <>
        <p>Wood moves as the air gets drier or damper. Steel bars set into the underside hold the worktop flat, and you cannot see them from above.</p>
        <BarDrawing />
        <H>What the bars do</H>
        <Points>
          <Point>Stop the worktop bowing and cupping</Point>
          <Point>Stop it changing shape over the years</Point>
          <Point>Allow larger overhangs</Point>
          <Point>Support areas with nothing underneath</Point>
          <Point>Make the whole worktop steadier</Point>
        </Points>
        <H>Recommended for</H>
        <p>Kitchen islands, office desks and dining tables.</p>
      </>
    ),
  },
  ellipse: {
    link: "See how ellipse end works",
    title: "Understanding ellipse ends",
    body: (
      <>
        <p>A standard worktop has straight, square ends. An ellipse end is one smooth curve from the back to the front.</p>
        <EllipseDrawing />
        <p>The depth is how far the curve reaches, from its tip to where the straight edges start. A bigger depth makes a longer, more pointed curve.</p>
        <p>It can be from {ELLIPSE_MIN}mm to half the width of the worktop.</p>
      </>
    ),
  },
  radius: {
    link: "See how radius corner works",
    title: "How to measure a radius corner?",
    body: (
      <>
        <RadiusDrawing />
        <p>Put a ruler along the edge with 0 at the square corner. The radius is the distance to the point where you want the curve to start.</p>
        <p>A small radius takes the sharpness off a corner. A large one gives a wide, sweeping curve.</p>
        <Tip>We contact you after you order to check your measurements. We do not make the worktop until you confirm them.</Tip>
      </>
    ),
  },
  hob: {
    link: "See how hob cutout works",
    title: "How to measure a hob cut?",
    body: (
      <>
        <CutoutDrawing what="hob" kind="hob" />
        <Points>
          <Point>Use the cut-out size in your hob&apos;s instructions, not the size of the glass. The glass is bigger, so it covers the hole.</Point>
          <Point>Length runs along the worktop. Width runs from front to back.</Point>
          <Point>Measure both positions to the edge of the cut-out.</Point>
          <Point>
            Leave at least {END_GAP}mm at each end, and {EDGE_GAP}mm at the front and back.
          </Point>
        </Points>
      </>
    ),
  },
  sink: {
    link: "See how sink cutout works",
    title: "How to measure a sink cut?",
    body: (
      <>
        <p>Choose a sink from our collection and we fill in its size. For your own sink, use the cut-out size from the maker&apos;s template.</p>
        {(["under", "over", "belfast"] as const).map((k) => (
          <section key={k} className="space-y-2.5">
            <h2 className="text-base font-semibold">{FIT_NAME[k]} sink</h2>
            <CutoutDrawing what="sink" kind={k} />
            <p>
              {k === "under" && `The sink is fixed under the worktop, so the cut edge is on show. Its inside corners need a radius of ${SINK_RADIUS_MIN}mm or more.`}
              {k === "over" && "The sink's rim sits on top of the worktop and hides the cut edge, so there is no corner radius to enter."}
              {k === "belfast" && "The front of the worktop is open. There is no position from the back to enter, because it comes from the sink's width."}
            </p>
          </section>
        ))}
        <p>
          Leave at least {END_GAP}mm at each end and {EDGE_GAP}mm at the back. The smallest cut-out is {CUTOUT_MIN} × {CUTOUT_MIN}mm.
        </p>
      </>
    ),
  },
  holes: {
    link: "See how tap or cable hole works",
    title: "How to measure a tap hole / cable hole?",
    body: (
      <>
        <HoleDrawing />
        <Points>
          <Point>Measure to the centre of the hole, not its edge.</Point>
          <Point>The centre must be at least {HOLE_EDGE}mm from the edge of the worktop, with the whole hole inside it.</Point>
          <Point>
            Holes can be {HOLE_MIN}mm to {HOLE_MAX}mm across. Most taps need 35mm, but check yours.
          </Point>
        </Points>
      </>
    ),
  },
  joints: {
    link: "See how butt joint works",
    title: "Understanding Butt Joints",
    body: (
      <>
        <p>A butt joint is where two worktops meet edge to edge, as in an L-shaped or U-shaped kitchen. All the cutting is on the underside, so nothing shows on top.</p>
        <JointDrawing />
        <H>Choose a joint type</H>
        <Points>
          <Point>
            <strong className="font-semibold">Butt joint:</strong> slots for bolts that pull the two worktops tightly together.
          </Point>
          <Point>
            <strong className="font-semibold">Cookie dowels:</strong> small hidden dowels that keep both surfaces level.
          </Point>
          <Point>
            <strong className="font-semibold">Both:</strong> the strongest and most even join.
          </Point>
        </Points>
        <H>Select the sides</H>
        <p>Green shows where this worktop meets the next one. We pick that place for you, and you can tap others to change it. Then add the matching joint to the other worktop.</p>
        <H>What it costs</H>
        <p>
          You pay for each side, and a joint has two. A butt joint is {pounds(FEES.joint.standard)} a side, so {pounds(FEES.joint.standard * 2)} for the pair.
        </p>
      </>
    ),
  },
  irregular: {
    link: "See how irregular cut works",
    title: "How to measure an irregular cut?",
    body: (
      <>
        <p>Use this to fit a worktop around something, such as a pipe, a pillar or a boxed-in corner.</p>
        <H>Rectangle</H>
        <IrregularDrawing shape="rectangle" />
        <p>Measure to the nearest edges of the cut. Enter 0 for a position when the cut starts at the edge of the worktop.</p>
        <H>Circle</H>
        <IrregularDrawing shape="circle" />
        <p>Measure to the centre of the circle. The radius is half its full width.</p>
        <p>The smallest length, width or radius is {IRREGULAR_MIN}mm.</p>
      </>
    ),
  },
  angled: {
    link: "See how angled cut works",
    title: "How to measure an angle cut?",
    body: (
      <>
        <p>Use this when a wall is not square to the worktop, or to take one end off at a slant.</p>
        <AngleDrawing />
        <Points>
          <Point>Choose the worktop edge that needs cutting.</Point>
          <Point>Choose the fixed corner. Nothing is cut away there.</Point>
          <Point>The depth is how much comes off at the other end of that edge.</Point>
        </Points>
        <p>To measure a wall, hold something straight and square against it at the fixed corner. The gap at the far end is the depth.</p>
      </>
    ),
  },
};

export function GuideLink({ id }: { id: FeatureId }) {
  const show = useStore((s) => s.showGuide);
  const seen = useStore((s) => s.guideSeen);
  const ref = useRef<HTMLButtonElement>(null);
  // Coming back from the guide, start again from the link that opened it.
  useEffect(() => {
    if (seen) ref.current?.focus({ preventScroll: true });
  }, [seen]);
  return (
    <button ref={ref} type="button" onClick={() => show(true)} className="-my-2 inline-flex min-h-11 items-center gap-1.5 self-end text-sm text-[#0b7285] underline hover:no-underline">
      {GUIDES[id].link}
      <Icon name="next" size={16} />
    </button>
  );
}

export function Guide({ id }: { id: FeatureId }) {
  const show = useStore((s) => s.showGuide);
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") show(false);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [show]);
  return (
    <>
      <div>
        <LinkButton onClick={() => show(false)} className="mb-2">
          <Icon name="back" size={18} /> Back to {TOOL[id].name}
        </LinkButton>
        <h1 ref={ref} tabIndex={-1} className="text-lg leading-snug font-semibold outline-none">
          {GUIDES[id].title}
        </h1>
      </div>
      {GUIDES[id].body}
    </>
  );
}
