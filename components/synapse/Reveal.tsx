/**
 * components/synapse/Reveal.tsx — muncul saat masuk viewport (sekali). Hanya transform + opacity.
 */
"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  index?: number; // untuk stagger (70ms per langkah)
  className?: string;
  style?: CSSProperties;
}

export function Reveal({ children, index = 0, className = "", style }: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkronisasi dengan sistem eksternal (localStorage/browser)
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`sy-reveal ${className}`.trim()}
      data-in={shown}
      style={{ ["--i" as string]: index, ...style } as CSSProperties}
    >
      {children}
    </div>
  );
}
