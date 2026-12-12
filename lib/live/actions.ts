import "server-only";

import {
  AuthError,
  ClassroomAuthError,
  requireClassroomAccess,
  requireStudentProfile,
  requireTeacherClassroom,
  requireTeacherProfile,
} from "@/lib/classroom/auth";
import { generateJoinCode } from "@/lib/classroom/joinCode";
import { requireCompletedProfile } from "@/lib/profile/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { createOpenAIClient } from "@/lib/openai/server";

export type LiveResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

type LiveQuestion = {
  prompt: string;
  choices: string[];
  correctAnswer: string;
};

function fail(error: string, status = 500): LiveResult<never> {
  return { ok: false, error, status };
}

async function uniqueSessionCode(): Promise<string> {
  const supabase = getSupabaseAdmin();
  for (let i = 0; i < 20; i += 1) {
    const code = generateJoinCode();
    const { data } = await supabase
      .from("live_sessions")
      .select("id")
      .eq("session_code", code)
      .maybeSingle();
    if (!data) return code;
  }
  throw new Error("Unable to generate a session code.");
}

async function buildQuestions(topic: string, difficulty: string): Promise<LiveQuestion[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey && topic.trim()) {
    try {
      const client = createOpenAIClient(apiKey);
      const completion = await client.chat.completions.create({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        max_tokens: 900,
        messages: [
          {
            role: "system",
            content:
              "Return JSON {questions:[{prompt, choices, correctAnswer}]}. Create 5 multiple-choice questions. No code or HTML.",
          },
          { role: "user", content: `Difficulty: ${difficulty}\nTopic: ${topic}` },
        ],
      });
      const parsed = JSON.parse(completion.choices[0]?.message?.content ?? "{}") as {
        questions?: LiveQuestion[];
      };
      if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
        return parsed.questions.slice(0, 8).map((question) => ({
          prompt: String(question.prompt ?? "").slice(0, 240),
          choices: Array.isArray(question.choices)
            ? question.choices.map((choice) => String(choice).slice(0, 120)).slice(0, 4)
            : [],
          correctAnswer: String(question.correctAnswer ?? "").slice(0, 120),
        }));
      }
    } catch {
      // Fall through to a simple review set.
    }
  }
  return [
    {
      prompt: `What is one important idea from ${topic || "today's lesson"}?`,
      choices: ["A key concept from class", "An unrelated fact", "A random number", "None of these"],
      correctAnswer: "A key concept from class",
    },
  ];
}

export async function listLiveSessions(classroomId: string): Promise<LiveResult<unknown[]>> {
  try {
    const profile = await requireCompletedProfile();
    await requireClassroomAccess(classroomId, profile);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("live_sessions")
      .select(
        "id, title, session_code, status, difficulty, mode, show_rankings, current_index, created_at",
      )
      .eq("classroom_id", classroomId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) return fail("Could not load live sessions. Apply the live sessions migration if needed.", 503);
    return { ok: true, data: data ?? [] };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not load live sessions.");
  }
}

export async function createLiveSession(
  classroomId: string,
  body: unknown,
): Promise<LiveResult<unknown>> {
  try {
    const teacher = await requireTeacherProfile();
    await requireTeacherClassroom(classroomId, teacher);
    const input = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const title =
      typeof input.title === "string" && input.title.trim()
        ? input.title.trim().slice(0, 80)
        : "Live session";
    const difficulty =
      input.difficulty === "easy" || input.difficulty === "hard" ? input.difficulty : "medium";
    const mode = input.mode === "collaborative" ? "collaborative" : "individual";
    const topic = typeof input.topic === "string" ? input.topic : title;
    const questions = await buildQuestions(topic, difficulty);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("live_sessions")
      .insert({
        classroom_id: classroomId,
        teacher_profile_id: teacher.id,
        title,
        session_code: await uniqueSessionCode(),
        status: "lobby",
        difficulty,
        mode,
        show_rankings: input.showRankings === true,
        questions,
      })
      .select(
        "id, title, session_code, status, difficulty, mode, show_rankings, current_index, created_at",
      )
      .single();
    if (error || !data) return fail("Could not create the live session.", 503);
    return { ok: true, data };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not create the live session.");
  }
}

async function loadSession(sessionId: string) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("live_sessions")
    .select(
      "id, classroom_id, teacher_profile_id, title, session_code, status, difficulty, mode, show_rankings, questions, current_index, created_at, updated_at",
    )
    .eq("id", sessionId)
    .maybeSingle();
  return data;
}

export async function getLiveSessionState(sessionId: string): Promise<LiveResult<unknown>> {
  try {
    const profile = await requireCompletedProfile();
    const session = await loadSession(sessionId);
    if (!session) return fail("Session not found.", 404);
    const access = await requireClassroomAccess(session.classroom_id, profile);
    const supabase = getSupabaseAdmin();
    const { data: participants } = await supabase
      .from("live_session_participants")
      .select("student_profile_id, display_name, score, connected, last_seen_at")
      .eq("session_id", sessionId);
    const { data: answers } = await supabase
      .from("live_session_answers")
      .select("student_profile_id, question_index, answer, correct")
      .eq("session_id", sessionId);

    const questions = Array.isArray(session.questions) ? session.questions : [];
    const visibleQuestions = questions.map((question: LiveQuestion, index: number) => {
      const answered = (answers ?? []).some(
        (row: { student_profile_id: string; question_index: number }) =>
          row.student_profile_id === profile.id && row.question_index === index,
      );
      if (access.role === "teacher" || session.status === "ended" || answered) {
        return question;
      }
      return { prompt: question.prompt, choices: question.choices };
    });

    const rankings =
      session.show_rankings || access.role === "teacher"
        ? [...(participants ?? [])].sort(
            (a: { score: number }, b: { score: number }) => b.score - a.score,
          )
        : [];

    const missed =
      session.status === "ended"
        ? questions.map((question: LiveQuestion, index: number) => ({
            prompt: question.prompt,
            misses: (answers ?? []).filter(
              (row: { question_index: number; correct: boolean }) =>
                row.question_index === index && !row.correct,
            ).length,
          }))
        : [];

    return {
      ok: true,
      data: {
        id: session.id,
        classroomId: session.classroom_id,
        title: session.title,
        sessionCode: session.session_code,
        status: session.status,
        difficulty: session.difficulty,
        mode: session.mode,
        showRankings: session.show_rankings,
        currentIndex: session.current_index,
        questions: visibleQuestions,
        participants: participants ?? [],
        answers: access.role === "teacher" ? answers ?? [] : (answers ?? []).filter(
          (row: { student_profile_id: string }) => row.student_profile_id === profile.id,
        ),
        rankings,
        report: missed,
        role: access.role,
      },
    };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not load the live session.");
  }
}

export async function updateLiveSession(
  sessionId: string,
  body: unknown,
): Promise<LiveResult<unknown>> {
  try {
    const teacher = await requireTeacherProfile();
    const session = await loadSession(sessionId);
    if (!session) return fail("Session not found.", 404);
    await requireTeacherClassroom(session.classroom_id, teacher);
    const input = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (
      input.status === "lobby" ||
      input.status === "live" ||
      input.status === "paused" ||
      input.status === "ended"
    ) {
      patch.status = input.status;
    }
    if (typeof input.currentIndex === "number") {
      patch.current_index = Math.max(0, Math.round(input.currentIndex));
    }
    if (typeof input.showRankings === "boolean") {
      patch.show_rankings = input.showRankings;
    }
    const supabase = getSupabaseAdmin();
    await supabase.from("live_sessions").update(patch).eq("id", sessionId);
    return getLiveSessionState(sessionId);
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not update the live session.");
  }
}

export async function joinLiveSession(body: unknown): Promise<LiveResult<unknown>> {
  try {
    const student = await requireStudentProfile();
    const input = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const code =
      typeof input.sessionCode === "string"
        ? input.sessionCode.trim().toUpperCase()
        : "";
    const sessionId = typeof input.sessionId === "string" ? input.sessionId : "";
    const supabase = getSupabaseAdmin();
    const query = supabase
      .from("live_sessions")
      .select("id, classroom_id, status, session_code");
    const { data: session } = sessionId
      ? await query.eq("id", sessionId).maybeSingle()
      : await query.eq("session_code", code).maybeSingle();
    if (!session) return fail("Session not found.", 404);
    await requireClassroomAccess(session.classroom_id, student);
    if (session.status === "ended") return fail("This session has ended.", 400);
    await supabase.from("live_session_participants").upsert(
      {
        session_id: session.id,
        student_profile_id: student.id,
        display_name: student.displayName,
        connected: true,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: "session_id,student_profile_id" },
    );
    return { ok: true, data: { sessionId: session.id, classroomId: session.classroom_id } };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not join the live session.");
  }
}

export async function answerLiveQuestion(
  sessionId: string,
  body: unknown,
): Promise<LiveResult<unknown>> {
  try {
    const student = await requireStudentProfile();
    const session = await loadSession(sessionId);
    if (!session) return fail("Session not found.", 404);
    await requireClassroomAccess(session.classroom_id, student);
    if (session.status !== "live") return fail("This session is not accepting answers.", 400);
    const input = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const questionIndex =
      typeof input.questionIndex === "number" ? input.questionIndex : session.current_index;
    const answer = typeof input.answer === "string" ? input.answer.trim().slice(0, 200) : "";
    const questions = Array.isArray(session.questions) ? (session.questions as LiveQuestion[]) : [];
    const question = questions[questionIndex];
    if (!question) return fail("That question is not available.", 400);
    const correct =
      answer.trim().toLowerCase() === String(question.correctAnswer).trim().toLowerCase();
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("live_session_answers").upsert(
      {
        session_id: sessionId,
        student_profile_id: student.id,
        question_index: questionIndex,
        answer,
        correct,
      },
      { onConflict: "session_id,student_profile_id,question_index" },
    );
    if (error) return fail("Could not save that answer.");
    if (correct) {
      const { data: participant } = await supabase
        .from("live_session_participants")
        .select("score")
        .eq("session_id", sessionId)
        .eq("student_profile_id", student.id)
        .maybeSingle();
      await supabase
        .from("live_session_participants")
        .update({
          score: (participant?.score ?? 0) + 1,
          last_seen_at: new Date().toISOString(),
          connected: true,
        })
        .eq("session_id", sessionId)
        .eq("student_profile_id", student.id);
    }
    return { ok: true, data: { correct, correctAnswer: question.correctAnswer } };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not save that answer.");
  }
}

export async function heartbeatLiveSession(sessionId: string): Promise<LiveResult<{ ok: true }>> {
  try {
    const student = await requireStudentProfile();
    const supabase = getSupabaseAdmin();
    await supabase
      .from("live_session_participants")
      .update({ last_seen_at: new Date().toISOString(), connected: true })
      .eq("session_id", sessionId)
      .eq("student_profile_id", student.id);
    return { ok: true, data: { ok: true } };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not update connection.");
  }
}
