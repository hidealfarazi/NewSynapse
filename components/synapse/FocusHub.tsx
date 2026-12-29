/**
 * components/synapse/FocusHub.tsx — halaman /fokus: tab Timer (Pomodoro) dan Soal (sprint / per soal).
 */
"use client";

import { useState } from "react";
import { PageHead } from "@/components/PageHead";
import { FocusClient } from "@/components/synapse/FocusClient";
import { SprintSetup } from "@/components/synapse/SprintSetup";

export function FocusHub() {
  const [tab, setTab] = useState<"timer" | "soal">("soal");
  const [version, setVersion] = useState(0);

  return (
    <div className="sy-page">
      <PageHead
        section="Fokus"
        title={tab === "soal" ? "Berapa soal, dalam berapa menit?" : "Satu hal, sepenuhnya."}
        sub={tab === "soal" ? "Latihan bertimer dari bank soal. Hasilnya tercatat ke statistik dan streak." : "Timer berbasis waktu nyata. Menit belajarmu tercatat otomatis ke statistik dan streak."}
      />
      <div className="sy-seg" role="tablist" aria-label="Mode fokus" style={{ alignSelf: "flex-start" }}>
        <button type="button" role="tab" aria-selected={tab === "soal"} onClick={() => setTab("soal")} data-tour="fokus-soal">Soal</button>
        <button type="button" role="tab" aria-selected={tab === "timer"} onClick={() => setTab("timer")}>Timer</button>
      </div>
      {tab === "soal" ? <SprintSetup onLogged={() => setVersion((v) => v + 1)} /> : <FocusClient key={version} />}
    </div>
  );
}
