import { NextResponse } from "next/server";
import { getGradebook } from "@/lib/assignment/student";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await getGradebook(id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  const { students, assignments, cells } = result.data;
  const header = ["Student", ...assignments.map((item) => item.title)];
  const lines = [header.map(csvEscape).join(",")];
  for (const student of students) {
    const row = [
      student.name,
      ...assignments.map((assignment) => {
        const cell = cells.find(
          (item) =>
            item.studentProfileId === student.id && item.assignmentId === assignment.id,
        );
        if (!cell) return "";
        if (cell.score == null) return cell.status;
        return `${cell.score}/${cell.maxScore ?? ""}`;
      }),
    ];
    lines.push(row.map((value) => csvEscape(String(value))).join(","));
  }
  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="gradebook.csv"`,
    },
  });
}
