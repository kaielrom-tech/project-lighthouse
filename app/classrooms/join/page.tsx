import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/profile/auth";
import JoinClassroomForm from "../JoinClassroomForm";

export const dynamic = "force-dynamic";

export default async function JoinClassroomPage() {
  const profile = await requireProfile();
  if (profile.role !== "student") {
    redirect("/classrooms");
  }
  return <JoinClassroomForm />;
}
