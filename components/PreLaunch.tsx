"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { COLORWAYS, type BeltView, type Side } from "@/lib/colorways";
import { BeltControls } from "./BeltControls";
import { BeltStage, type BeltStageHandle } from "./BeltStage";
import { ColorwayPicker } from "./ColorwayPicker";
import { Signup } from "./Signup";

export function PreLaunch() {
  const [ci, setCi] = useState(0);
  const [side, setSide] = useState<Side>("a");
  // the side facing front: switches at the flip's edge-on midpoint, which drives the labels
  const [front, setFront] = useState<Side>("a");
  const [view, setView] = useState<BeltView>("closed");
  const busy = useRef(false);
  const stage = useRef<BeltStageHandle>(null);

  const cw = COLORWAYS[ci];
  const face = front === "a" ? cw.a : cw.b;

  const flip = useCallback(() => {
    // ignore clicks mid-flip; the short lock covers the moment before the 3D scene starts turning
    if (busy.current || stage.current?.busy()) return;
    busy.current = true;
    window.setTimeout(() => (busy.current = false), 100);
    const next = side === "a" ? "b" : "a";
    setSide(next);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // 350 ms = edge-on midpoint of the turn (FLIP_TURN / 2 in belt3d/scene.ts)
    window.setTimeout(() => setFront(next), reduce ? 0 : 350);
  }, [side]);

  function flash() {
    stage.current?.flash();
  }

  return (
    <>
      {/* Mouse clicks don't focus buttons, so no focus box after a click; Tab still focuses them. */}
      <main onMouseDown={(e) => (e.target as HTMLElement).closest("button") && e.preventDefault()}>
        <button type="button" className="name" onClick={flash} aria-label="Flash. Take a flash photo of the buckle">
          FLASH
        </button>

        <BeltStage
          ref={stage}
          colorway={cw}
          side={side}
          view={view}
          onFlip={flip}
          label={`${cw.id} ${cw.name}, ${face.n} side showing. Flip the belt`}
        />

        <ColorwayPicker
          index={ci}
          onChange={(i) => {
            if (stage.current?.busy()) return;
            setCi(i);
            setSide("a");
            setFront("a");
          }}
        />
        <BeltControls view={view} faceName={face.n} onView={setView} onFlip={flip} />

        <div className="drop">
          <b>DROP 001</b> / TBA
        </div>

        <Signup colorway={cw} />

        <footer>
          <span>KWL STUDIO</span>
          <span>CHICAGO</span>
          <a href="https://instagram.com/kwlstudio" target="_blank" rel="noopener noreferrer">
            @KWLSTUDIO
          </a>
          <Link href="/contact">CONTACT</Link>
        </footer>
      </main>
    </>
  );
}
