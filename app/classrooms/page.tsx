import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/profile/auth";
import StudentClassroomsHome from "./StudentClassroomsHome";
import TeacherClassroomsHome from "./TeacherClassroomsHome";

export const dynamic = "force-dynamic";

export default async function ClassroomsPage() {
  const profile = await requireProfile();

  if (profile.role === "teacher") {
    return <TeacherClassroomsHome />;
  }

  if (profile.role === "student") {
    return <StudentClassroomsHome />;
  }

  redirect("/");
}
