/**
 * components/synapse/ProfileProvider.tsx
 * Memuat profil TKA/SNBT milik akun dan menjadi gerbang onboarding:
 * setelah login dan sebelum masuk aplikasi, akun tanpa profil diarahkan ke /onboarding.
 */
"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { getProfile, saveProfile } from "@/lib/repo";
import type { Profile } from "@/lib/synapse/types";

interface ProfileState {
  profile: Profile | null;
  loaded: boolean;
  save: (profile: Profile) => Promise<void>;
}

const ProfileContext = createContext<ProfileState>({ profile: null, loaded: false, save: async () => {} });

export function useProfile(): ProfileState {
  return useContext(ProfileContext);
}

const OPEN_PATHS = ["/login", "/auth", "/onboarding"];
const cacheKey = (uid: string) => `syn_onboarded_${uid}`;

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkronisasi dengan sistem eksternal (localStorage/browser)
      setProfile(null);
      setLoaded(false);
      return;
    }
    let alive = true;
    getProfile()
      .then((p) => {
        if (!alive) return;
        setProfile(p ?? null);
        setLoaded(true);
        try {
          if (p) localStorage.setItem(cacheKey(user.id), "1");
        } catch {
          /* abaikan */
        }
      })
      .catch(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [ready, user]);

  const isOpen = OPEN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => {
    if (!ready || !user || !loaded || isOpen) return;
    if (!profile) router.replace("/onboarding");
  }, [ready, user, loaded, isOpen, profile, router]);

  const save = useCallback(async (next: Profile) => {
    const saved = await saveProfile(next);
    setProfile(saved);
    setLoaded(true);
    try {
      if (user) localStorage.setItem(cacheKey(user.id), "1");
    } catch {
      /* abaikan */
    }
  }, [user]);

  const value = useMemo(() => ({ profile, loaded, save }), [profile, loaded, save]);

  // Cegah kilatan konten: tahan render sampai status profil diketahui (kecuali halaman terbuka
  // atau akun ini sudah pernah onboarding di perangkat ini).
  let cachedOk = false;
  if (typeof window !== "undefined" && user) {
    try {
      cachedOk = localStorage.getItem(cacheKey(user.id)) === "1";
    } catch {
      cachedOk = false;
    }
  }
  const hold = Boolean(user) && !loaded && !isOpen && !cachedOk;
  const blocked = Boolean(user) && loaded && !profile && !isOpen;

  return (
    <ProfileContext.Provider value={value}>
      {hold || blocked ? <div style={{ minHeight: "100dvh" }} aria-busy="true" /> : children}
    </ProfileContext.Provider>
  );
}
