import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { groupItems } from "@/lib/books/groupItems";
import { seedJuzLibrary } from "@/lib/actions/seedJuz";
import { BooksShelvesView } from "@/components/books/BooksShelvesView";
import { CoverBackfill } from "@/components/books/CoverBackfill";
import type { StatusView } from "@/lib/hooks/useStatusTransitions";
import type { ListItemRow } from "@/types/database";

export default async function BooksPage({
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
      .eq("media_type", "book")
      .order("created_at", { ascending: true });

  const { data: initialItems, error } = await query();
  if (error) throw new Error(error.message);

  const isJuz = !!process.env.JUZ_EMAIL && user.email === process.env.JUZ_EMAIL;
  let items = initialItems;

  if ((items ?? []).length === 0) {
    if (isJuz) {
      // Silent one-time seed — no onboarding UI for her, see lib/actions/seedJuz.ts
      await seedJuzLibrary();
      const refetch = await query();
      if (refetch.error) throw new Error(refetch.error.message);
      items = refetch.data;
    } else {
      redirect("/onboarding");
    }
  }

  const rows = (items ?? []) as ListItemRow[];
  const shelves = groupItems(rows);

  const needCovers = rows.filter((r) => !r.meta?.coverId && !r.meta?.coverCheckedAt).length;

  return (
    <>
      <CoverBackfill pending={needCovers} />
      <BooksShelvesView shelves={shelves} userEmail={user.email ?? ""} initialView={initialView} />
    </>
  );
}
