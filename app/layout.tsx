import type { Metadata } from "next";
import { Space_Grotesk, Geist_Mono, Geist } from "next/font/google";
import "./globals.css";
import "./synapse.css";
import { BottomNav } from "@/components/BottomNav";
import { AuthProvider } from "@/components/AuthProvider";
import { RainLayer } from "@/components/RainLayer";
import { ProfileProvider } from "@/components/synapse/ProfileProvider";
import { ReminderEngine } from "@/components/synapse/ReminderEngine";
import { Interactions } from "@/components/synapse/Interactions";
import { Tour } from "@/components/synapse/Tour";
import { GooeySegments } from "@/components/synapse/GooeySegments";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-display",
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-body",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Synapse",
  description: "Pendamping belajar harian untuk TKA dan SNBT",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${spaceGrotesk.variable} ${geist.variable} ${geistMono.variable}`}>
      <body style={{ position: "relative", minHeight: "100vh", background: "var(--rn-bg)", color: "var(--rn-text)" }}>
        <AuthProvider>
          <RainLayer />
          <ProfileProvider>
            <div style={{ position: "relative", zIndex: 1, paddingBottom: "0" }}>
              {children}
            </div>
            <BottomNav />
            <ReminderEngine />
            <Interactions />
            <Tour />
            <GooeySegments />
          </ProfileProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
