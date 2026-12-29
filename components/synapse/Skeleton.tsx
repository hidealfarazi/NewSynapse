/**
 * components/synapse/Skeleton.tsx — placeholder memuat bergaya shimmer.
 */
import type { CSSProperties } from "react";

export function Skeleton({ height = 96, count = 1 }: { height?: number; count?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }} aria-busy="true" aria-label="Memuat">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="sy-skel" style={{ height, ["--i" as string]: i } as CSSProperties} />
      ))}
    </div>
  );
}
