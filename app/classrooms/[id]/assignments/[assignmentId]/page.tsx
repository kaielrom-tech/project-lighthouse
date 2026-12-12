import { requireProfile } from "@/lib/profile/auth";
import StudentAssignmentView from "./StudentAssignmentView";
import styles from "../../../classrooms.module.css";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string; assignmentId: string }> };

export default async function AssignmentPage({ params }: PageProps) {
  await requireProfile();
  const { id, assignmentId } = await params;
  return (
    <div className={styles.page}>
      <StudentAssignmentView classroomId={id} assignmentId={assignmentId} />
    </div>
  );
}
