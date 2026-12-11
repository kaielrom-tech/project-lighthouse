import { NextResponse } from "next/server";
import {
  buildCoachAiContext,
  COACH_SYSTEM_PROMPT,
} from "@/lib/coach/context";
import { parseLocalDate } from "@/lib/coach/validation";
import {
  createOpenAIClient,
  logOpenAIApiError,
} from "@/lib/openai/server";
import { AuthError, requireCompletedProfile } from "@/lib/profile/auth";

export const dynamic = "force-dynamic";

type ChatMessage = { role: "user" | "assistant"; content: string };

const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    reply: { type: "string" },
    followUps: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: ["reply", "followUps"],
} as const;

export async function POST(request: Request) {
  try {
    const profile = await requireCompletedProfile();
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Coach is temporarily unavailable." },
        { status: 503 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const record =
      body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const message =
      typeof record.message === "string" ? record.message.trim() : "";
    if (!message || message.length > 4000) {
      return NextResponse.json(
        { error: "Enter a message for your Coach." },
        { status: 400 },
      );
    }

    const dateCheck = parseLocalDate(
      typeof record.date === "string"
        ? record.date
        : new Date().toISOString().slice(0, 10),
    );
    if (!dateCheck.ok) {
      return NextResponse.json({ error: dateCheck.error }, { status: 400 });
    }

    const history = Array.isArray(record.history)
      ? (record.history as unknown[])
          .filter(
            (item): item is ChatMessage =>
              Boolean(item) &&
              typeof item === "object" &&
              ((item as ChatMessage).role === "user" ||
                (item as ChatMessage).role === "assistant") &&
              typeof (item as ChatMessage).content === "string",
          )
          .slice(-8)
          .map((item) => ({
            role: item.role,
            content: item.content.slice(0, 2000),
          }))
      : [];

    const context = await buildCoachAiContext(profile, dateCheck.data);
    const openai = createOpenAIClient(apiKey);

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.5,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "personal_coach_reply",
          strict: true,
          schema: RESPONSE_SCHEMA,
        },
      },
      messages: [
        { role: "system", content: COACH_SYSTEM_PROMPT },
        {
          role: "system",
          content: `Personal Coach context for this user only:\n${context}`,
        },
        ...history,
        { role: "user", content: message },
      ],
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) {
      return NextResponse.json(
        { error: "Coach did not return a response. Please try again." },
        { status: 502 },
      );
    }

    let parsed: { reply: string; followUps: string[] };
    try {
      parsed = JSON.parse(raw) as { reply: string; followUps: string[] };
    } catch {
      return NextResponse.json(
        { error: "Coach response was unreadable. Please try again." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      reply: parsed.reply,
      followUps: Array.isArray(parsed.followUps)
        ? parsed.followUps.slice(0, 4)
        : [],
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    logOpenAIApiError("[coach/chat]", error);
    return NextResponse.json(
      { error: "We couldn't reach Coach right now. Please try again." },
      { status: 500 },
    );
  }
}
