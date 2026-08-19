import { invokeLLM } from "./_core/llm";
import { z } from "zod";

export const contentPackageSchema = z.object({
  caption: z.string().min(1).max(2_200),
  hook: z.string().min(1).max(220),
  hashtags: z.array(z.string().regex(/^#[A-Za-z0-9_]+$/)).min(1).max(5),
  cta: z.string().min(1).max(220),
});

export type ContentPackage = z.infer<typeof contentPackageSchema>;

export type AiGenerationContext = {
  title?: string | null;
  sourceDescription?: string | null;
  sourcePlatform: "instagram" | "youtube";
  userTopic?: string | null;
  preferences: {
    tone: string;
    captionLength: string;
    language: string;
    emojiUsage: string;
    hashtagStrategy: string;
    audience?: string | null;
    brandVoice?: string | null;
    ctaPreference: string;
    customInstructions?: string | null;
  };
};

function buildPrompt(context: AiGenerationContext) {
  return [
    "Create an editable Instagram Reel publishing package from the supplied, legitimately available metadata only.",
    "Do not claim to have watched, heard, downloaded, or understood the source video. Treat the result as a suggestion.",
    "Use no more than five hashtags and apply the provided profile preferences.",
    "Source context:",
    JSON.stringify(context),
  ].join("\n\n");
}

export class OpenAIService {
  async generateContentPackage(context: AiGenerationContext): Promise<ContentPackage> {
    const response = await invokeLLM({
      model: "gpt-5-mini",
      messages: [
        { role: "system", content: "You are DropReel's careful content assistant. Respond only with valid JSON matching the requested schema." },
        { role: "user", content: buildPrompt(context) },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "instagram_content_package",
          strict: true,
          schema: {
            type: "object",
            properties: {
              caption: { type: "string" },
              hook: { type: "string" },
              hashtags: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 5 },
              cta: { type: "string" },
            },
            required: ["caption", "hook", "hashtags", "cta"],
            additionalProperties: false,
          },
        },
      },
    });

    const raw = response.choices[0]?.message?.content;
    if (typeof raw !== "string") throw new Error("The AI service did not return a readable content package.");
    return contentPackageSchema.parse(JSON.parse(raw));
  }

  async generateCaption(context: AiGenerationContext) {
    return (await this.generateContentPackage(context)).caption;
  }

  async generateHashtags(context: AiGenerationContext) {
    return (await this.generateContentPackage(context)).hashtags;
  }

  async generateHook(context: AiGenerationContext) {
    return (await this.generateContentPackage(context)).hook;
  }

  async improveCaption(caption: string, context: AiGenerationContext) {
    return this.generateContentPackage({ ...context, userTopic: `${context.userTopic ?? ""}\nImprove this existing caption: ${caption}`.trim() });
  }
}

export const openAIService = new OpenAIService();
