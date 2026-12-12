import { NextResponse } from "next/server";
import { createOpenAIClient, logOpenAIApiError } from "@/lib/openai/server";
import { isGameType, type GameDifficulty, type GameType } from "@/lib/games/types";
import { gameFromStudyMaterial, validateGameDefinition } from "@/lib/games/validate";
import { validateUploadFiles, type UploadedAttachment } from "@/lib/uploads/validate";

export const dynamic = "force-dynamic";

function fallbackPairs(source: string) {
  const lines = source
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 3)
    .slice(0, 12);
  if (lines.length === 0) {
    return [
      {
        prompt: "What is the main idea of this topic?",
        answer: source.slice(0, 80) || "Review the material",
      },
    ];
  }
  return lines.map((line, index) => {
    const parts = line.split(/[:\-–]/);
    if (parts.length >= 2 && parts[0].trim() && parts.slice(1).join(" ").trim()) {
      return { prompt: parts[0].trim(), answer: parts.slice(1).join(" ").trim() };
    }
    return { prompt: `Key idea ${index + 1}`, answer: line.slice(0, 120) };
  });
}

function asDifficulty(value: unknown): GameDifficulty {
  return value === "easy" || value === "hard" ? value : "medium";
}

async function readRequest(request: Request): Promise<
  | {
      ok: true;
      type: GameType;
      difficulty: GameDifficulty;
      title: string;
      source: string;
      instructions: string;
      fileNote: string;
      attachments: UploadedAttachment[];
    }
  | { ok: false; response: NextResponse }
> {
  const contentType = request.headers.get("content-type") ?? "";
  let typeValue: unknown = "trivia";
  let difficultyValue: unknown = "medium";
  let titleValue: unknown = "Study Game";
  let sourceValue: unknown = "";
  let instructionsValue: unknown = "";
  let fileNote = "";
  let attachments: UploadedAttachment[] = [];

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    typeValue = form.get("type");
    difficultyValue = form.get("difficulty");
    titleValue = form.get("title");
    sourceValue = form.get("source");
    instructionsValue = form.get("instructions");
    const files = form
      .getAll("attachment")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    const validated = await validateUploadFiles(files);
    if (validated.ok) attachments = validated.attachments;
    if (!validated.ok) {
      return {
        ok: false,
        response: NextResponse.json({ error: validated.error, stage: "upload" }, { status: validated.status }),
      };
    }
    const pieces: string[] = [];
    for (const file of validated.attachments) {
      if (file.textContent) {
        pieces.push(`${file.filename}:\n${file.textContent}`);
      } else {
        pieces.push(
          `${file.filename} was uploaded. Use the topic, notes, and instructions together with this file name as study context.`,
        );
      }
    }
    fileNote = pieces.join("\n\n");
  } else {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return {
        ok: false,
        response: NextResponse.json({ error: "The game request could not be read.", stage: "request" }, { status: 400 }),
      };
    }
    typeValue = body.type;
    difficultyValue = body.difficulty;
    titleValue = body.title;
    sourceValue = body.source;
    instructionsValue = body.instructions;
  }

  const requestedType = typeof typeValue === "string" ? typeValue : "trivia";
  const type: GameType = isGameType(requestedType) ? requestedType : "custom";
  const source = typeof sourceValue === "string" ? sourceValue.trim().slice(0, 8000) : "";
  const instructions =
    typeof instructionsValue === "string" ? instructionsValue.trim().slice(0, 800) : "";
  const title =
    typeof titleValue === "string" && titleValue.trim() ? titleValue.trim().slice(0, 80) : "Study Game";

  if (!source && !instructions && !fileNote) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Add a topic, notes, study set, file, or custom instructions before creating a game.",
          stage: "input",
        },
        { status: 400 },
      ),
    };
  }

  return {
    ok: true,
    type,
    difficulty: asDifficulty(difficultyValue),
    title,
    source,
    instructions,
    fileNote,
    attachments,
  };
}

export async function POST(request: Request) {
  const parsed = await readRequest(request);
  if (!parsed.ok) return parsed.response;

  const { difficulty, title, instructions } = parsed;
  const playType: GameType =
    parsed.type === "custom"
      ? instructions.toLowerCase().includes("castle") || instructions.toLowerCase().includes("adventure")
        ? "adventure"
        : instructions.toLowerCase().includes("treasure")
          ? "treasure"
          : "trivia"
      : parsed.type;
  let extracted = "";
  const binaryFiles = parsed.attachments.filter((file) => !file.textContent);
  if (binaryFiles.length > 0 && process.env.OPENAI_API_KEY) {
    try {
      const client = createOpenAIClient(process.env.OPENAI_API_KEY);
      const content: Array<Record<string, unknown>> = [
        {
          type: "input_text",
          text: "Extract the study content from these files as plain notes. Include terms, facts, and questions. Do not invent material that is not in the files.",
        },
      ];
      for (const file of binaryFiles) {
        const dataUri = `data:${file.mimeType};base64,${file.buffer.toString("base64")}`;
        if (file.mimeType === "application/pdf") {
          content.push({
            type: "input_file",
            filename: file.filename,
            file_data: dataUri,
          });
        } else {
          content.push({
            type: "input_image",
            image_url: dataUri,
          });
        }
      }
      const response = await client.responses.create({
        model: "gpt-4o-mini",
        input: [{ role: "user", content: content as never }],
        max_output_tokens: 900,
      });
      extracted = (response.output_text ?? "").trim().slice(0, 8000);
    } catch (error) {
      logOpenAIApiError("Game file reading failed", error);
      if (!parsed.source && !instructions) {
        return NextResponse.json(
          {
            error: "The uploaded PDF or image could not be read. Add notes or try the file again.",
            stage: "upload",
          },
          { status: 422 },
        );
      }
    }
  }

  const source = [parsed.source, parsed.fileNote, extracted].filter(Boolean).join("\n\n");
  const material = source || instructions;

  const apiKey = process.env.OPENAI_API_KEY;
  let generationError: string | null = null;

  if (!apiKey) {
    generationError = "The game service is missing its AI key, so a study-based game was built instead.";
  } else {
    try {
      const client = createOpenAIClient(apiKey);
      const completion = await client.chat.completions.create({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        max_tokens: 1600,
        messages: [
          {
            role: "system",
            content:
              "Create an educational game definition as JSON only. Never include code, HTML, or scripts. Schema: {type, title, instructions, difficulty, items:[{id, prompt, answer, choices, category, pair}]}. Use 6 to 10 items. For matching, vocabulary, and memory, put the term in prompt and the matching meaning in answer and pair. For trivia and timed games, include the correct answer in choices. For category_sort, set category to the correct group and answer to that group name. For fill_blank, make prompt a sentence with ____. For word_puzzle, make answer a single key term. Keep language grade-appropriate and accurate.",
          },
          {
            role: "user",
            content: `Type: ${playType}\nDifficulty: ${difficulty}\nTitle: ${title}\nInstructions: ${instructions}\nSource material:\n${material}`,
          },
        ],
      });
      const raw = completion.choices[0]?.message?.content ?? "{}";
      let parsedJson: unknown = {};
      try {
        parsedJson = JSON.parse(raw) as unknown;
      } catch {
        generationError = "The AI response was not valid game data.";
      }
      const definition = validateGameDefinition({
        ...(parsedJson && typeof parsedJson === "object" ? parsedJson : {}),
        type: playType,
        title,
        difficulty,
      });
      if (definition) {
        return NextResponse.json({
          definition: {
            ...definition,
            mechanicNote:
              parsed.type === "custom"
                ? "This custom game uses trusted Lighthouse mechanics. Arbitrary code is not used."
                : definition.mechanicNote,
          },
        });
      }
      generationError = generationError ?? "The AI game data did not include usable questions.";
    } catch (error) {
      logOpenAIApiError("Game generation failed", error);
      generationError = "The AI game request failed. A study-based game was built from your material instead.";
    }
  }

  const definition = gameFromStudyMaterial({
    title,
    type: playType,
    difficulty,
    pairs: fallbackPairs(material),
  });
  if (!definition) {
    return NextResponse.json(
      {
        error: generationError ?? "A game could not be built from that material.",
        stage: "validation",
      },
      { status: 422 },
    );
  }
  return NextResponse.json({
    definition,
    fallback: true,
    warning: generationError,
  });
}
