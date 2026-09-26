import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { data } = await supabase.from("profiles").select("*").eq("id", u.user!.id).maybeSingle();
      if (data) return { ...data, email: u.user!.email, protection: (data.protection ?? {}) as Record<string, boolean> };
      const { data: created } = await supabase.from("profiles").insert({ id: u.user!.id }).select("*").single();
      return { ...created!, email: u.user!.email, protection: {} as Record<string, boolean> };
    },
  });
}
