"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";

/**
 * Whether the signed-in person may open a private page. Who may open it is
 * kept only in the database (private_page_access), which the app can't read
 * or change; the page's data is guarded there too, so hiding the link is
 * only a courtesy. null = still checking.
 */
export function usePrivatePage(page: string): boolean | null {
  const { user } = useAuth();
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    if (!user) {
      setOk(null);
      return;
    }
    let live = true;
    supabase.rpc("can_open_page", { p: page }).then(({ data, error }) => {
      if (live) setOk(!error && data === true);
    });
    return () => {
      live = false;
    };
  }, [user, page]);
  return ok;
}
