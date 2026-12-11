import { redirect } from "next/navigation";
import {
  requireTeacherClassroom,
  requireTeacherProfile,
} from "@/lib/classroom/auth";
import CreateAssignmentTypePicker from "./CreateAssignmentTypePicker";
import styles from "../../../classrooms.module.css";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function NewAssignmentPage({ params }: PageProps) {
  const { id } = await params;
  const profile = await requireTeacherProfile().catch(() => null);
  if (!profile) {
    redirect("/classrooms");
  }

  try {
    await requireTeacherClassroom(id, profile);
  } catch {
    redirect("/classrooms");
  }

  return (
    <div className={styles.page}>
      <CreateAssignmentTypePicker classroomId={id} />
    </div>
  );
}
