import { Suspense } from "react";
import { PublicItemDetailView } from "@/components/PublicItemDetailView";

async function ItemDetailContent({
  params,
}: {
  params: Promise<{ slug: string; itemId: string }>;
}) {
  const { slug, itemId } = await params;
  return <PublicItemDetailView slug={slug} itemId={itemId} />;
}

export default function PublicItemDetailPage({
  params,
}: {
  params: Promise<{ slug: string; itemId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#f6dd9c]">
          Loading jewellery design...
        </div>
      }
    >
      <ItemDetailContent params={params} />
    </Suspense>
  );
}
