import { Suspense } from "react";
import { requireProfile } from "@/lib/profile/auth";
import ClassroomDetail from "../ClassroomDetail";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function ClassroomDetailPage({ params }: PageProps) {
  await requireProfile();
  const { id } = await params;
  return (
    <Suspense fallback={<p>Loading classroom…</p>}>
      <ClassroomDetail classroomId={id} />
    </Suspense>
  );
}
