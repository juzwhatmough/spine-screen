"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { findTmdbId, getAuProviders } from "@/lib/shows/searchShows";
import type { ListItemRow } from "@/types/database";

// Outcome of re-checking one show:
//  - updated:   found an Australian streaming service and saved it
//  - none:      TMDB knows the show but lists no subscription/free service
//               in Australia (rent/buy only, or not available)
//  - not-found: TMDB has no confident title match
//  - error:     lookup couldn't run (no TMDB key, network down) — retry later
export type StreamingCheck = {
  id: string;
  status: "updated" | "none" | "not-found" | "error";
  platform?: string;
};

// Re-checks where shows stream in Australia using TMDB watch-provider data
// (JustWatch) — real data, not a model's guess. Only ever *adds* knowledge:
// it never blanks a platform out when nothing is found.
// Callers pass a small batch of ids; ownership is enforced by user_id.
export async function refreshShowStreaming(itemIds: string[]): Promise<StreamingCheck[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");

  const ids = itemIds.slice(0, 15);
  const { data, error } = await supabase
    .from("list_items")
    .select("id, title, creator, meta")
    .eq("user_id", user.id)
    .eq("media_type", "show")
    .in("id", ids);
  if (error) throw new Error(error.message);

  const rows = (data ?? []) as Pick<ListItemRow, "id" | "title" | "creator" | "meta">[];

  const results = await Promise.all(
    rows.map(async (row): Promise<StreamingCheck> => {
      const found = await findTmdbId(row.title);
      if (found.status === "error") return { id: row.id, status: "error" };
      if (found.status === "none") return { id: row.id, status: "not-found" };

      const providers = await getAuProviders(found.id, found.mediaType);
      if (providers.length === 0) return { id: row.id, status: "none" };

      // Keep the current service if it's still valid, otherwise take the first.
      const platform =
        row.creator && providers.includes(row.creator) ? row.creator : providers[0];

      const { error: updateError } = await supabase
        .from("list_items")
        .update({
          creator: platform,
          meta: {
            ...row.meta,
            currentlyStreaming: true,
            unconfirmed: false,
            platformVerifiedAt: new Date().toISOString(),
          },
        })
        .eq("id", row.id)
        .eq("user_id", user.id);
      if (updateError) return { id: row.id, status: "error" };
      return { id: row.id, status: "updated", platform };
    })
  );

  revalidatePath("/shows");
  return results;
}
