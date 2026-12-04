import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { groupShowItems } from "@/lib/shows/groupItems";
import { seedJuzShows } from "@/lib/actions/seedJuzShows";
import { ShowsShelvesView } from "@/components/shows/ShowsShelvesView";
import { PosterBackfill } from "@/components/shows/PosterBackfill";
import type { StatusView } from "@/lib/hooks/useStatusTransitions";
import type { ListItemRow } from "@/types/database";

// No onboarding for Shows — the original static feature never had genre
// preferences either, so there's nothing to ask new users. They land
// straight here with an empty shelf and the "Add a show" button in the
// bottom nav (see components/shared/AddSheet.tsx) as their only way in. Only Juz gets
// anything pre-populated, silently, same pattern as her book seed.
export default async function ShowsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const initialView: StatusView = view === "finished" ? "finished" : "shelf";

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const claims = authData?.claims;
  if (!claims) redirect("/login");
  const user = { id: claims.sub, email: claims.email };

  const query = () =>
    supabase
      .from("list_items")
      .select("*")
      .eq("user_id", user.id)
      .eq("media_type", "show")
      .order("created_at", { ascending: true });

  const { data: initialItems, error } = await query();
  if (error) throw new Error(error.message);

  const isJuz = !!process.env.JUZ_EMAIL && user.email === process.env.JUZ_EMAIL;
  let items = initialItems;

  if (isJuz && (items ?? []).length === 0) {
    await seedJuzShows();
    const refetch = await query();
    if (refetch.error) throw new Error(refetch.error.message);
    items = refetch.data;
  }

  const rows = (items ?? []) as ListItemRow[];
  const shelves = groupShowItems(rows);

  const needPosters = rows.filter((r) => !r.meta?.posterPath && !r.meta?.posterCheckedAt).length;

  return (
    <>
      <PosterBackfill pending={needPosters} />
      <ShowsShelvesView shelves={shelves} userEmail={user.email ?? ""} initialView={initialView} />
    </>
  );
}
