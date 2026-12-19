import { Suspense } from "react";
import { PublicShowroomView } from "@/components/PublicShowroomView";

async function ShowroomContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PublicShowroomView slug={slug} />;
}

export default function PublicShowroomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#f6dd9c]">
          Loading showroom...
        </div>
      }
    >
      <ShowroomContent params={params} />
    </Suspense>
  );
}
