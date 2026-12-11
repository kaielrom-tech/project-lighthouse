import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/profile/auth";
import CreateClassroomForm from "../CreateClassroomForm";

export const dynamic = "force-dynamic";

export default async function NewClassroomPage() {
  const profile = await requireProfile();
  if (profile.role !== "teacher") {
    redirect("/classrooms");
  }
  return <CreateClassroomForm />;
}
