import { notFound, redirect } from "next/navigation";
import {
  requireTeacherClassroom,
  requireTeacherProfile,
} from "@/lib/classroom/auth";
import { isAssignmentType } from "@/lib/assignment/validation";
import AssignmentBuilder from "./AssignmentBuilder";
import styles from "../../../../classrooms.module.css";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string; type: string }>;
};

export default async function NewAssignmentTypePage({ params }: PageProps) {
  const { id, type } = await params;
  if (!isAssignmentType(type)) {
    notFound();
  }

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
      <AssignmentBuilder classroomId={id} assignmentType={type} />
    </div>
  );
}
