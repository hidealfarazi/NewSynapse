/**
 * components/PageHead.tsx
 * Header halaman seragam: label mono kecil, judul raksasa yang muncul kata demi kata
 * (masker naik, terinspirasi SplitText), subjudul. Prop `counter` dipertahankan agar
 * pemanggil lama tidak rusak, tetapi tidak ditampilkan.
 */
interface PageHeadProps {
  counter?: string;
  section: string;
  title: string;
  sub: string;
  accentColor?: string;
}

export function PageHead({ section, title, sub, accentColor = "var(--rn-accent)" }: PageHeadProps) {
  const words = title.split(" ");
  return (
    <header className="sy-enter" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <span className="sy-eyebrow" style={{ color: accentColor, fontWeight: 700 }}>
        {section}
      </span>
      <h1 className="sy-title" aria-label={title}>
        {words.map((w, i) => (
          <span key={`${w}-${i}`} aria-hidden="true">
            <span className="sy-w">
              <span style={{ ["--i" as string]: i } as React.CSSProperties}>{w}</span>
            </span>
            {i < words.length - 1 ? " " : ""}
          </span>
        ))}
      </h1>
      <p className="sy-lead">{sub}</p>
    </header>
  );
}
