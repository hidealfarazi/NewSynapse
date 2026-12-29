/**
 * app/template.tsx — transisi halus antar halaman (hanya opacity).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="sy-route">{children}</div>;
}
