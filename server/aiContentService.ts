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
    "Create a concise, editable Instagram Reel publishing package using only the supplied topic and metadata.",
    "Write direct, audience-ready social copy that follows the selected tone, length, language, emoji, hashtag, brand voice, and CTA preferences.",
    "Never include caveats, safety notices, provenance notes, ownership language, disclaimers, capability statements, or phrases such as 'suggestion only'. Rights guidance is displayed elsewhere in the product.",
    "When the topic is sparse, write a neutral but useful angle without claiming you watched or know the video content. Use no more than five hashtags.",
    "Source context:",
    JSON.stringify(context),
  ].join("\n\n");
}

const disclaimerPattern = /suggestion only|i (have not|haven't) (watched|downloaded|accessed)|source attribution|ownership marks|watermark|protected content|bypass sign-?in|dropreel does not|rights (must|are)|original instagram video/i;

function topicFromContext(context: AiGenerationContext) {
  const value = context.userTopic?.trim() || context.title?.trim() || context.sourceDescription?.trim() || "a creator-worthy idea";
  return value.replace(/public instagram reel|public youtube video/gi, "").replace(/\s+/g, " ").trim() || "a creator-worthy idea";
}

function hashtagsFromContext(context: AiGenerationContext) {
  const words = topicFromContext(context).match(/[A-Za-z]{4,}/g) ?? [];
  const unique = Array.from(new Set(words.map((word) => `#${word.replace(/[^A-Za-z0-9]/g, "")}`).filter((tag) => tag.length > 4)));
  return [...unique, "#CreatorTips", "#ContentIdeas", "#InstagramReels"].slice(0, 5);
}

function ctaFromPreference(preference: string) {
  const normalized = preference.toLowerCase();
  if (normalized.includes("comment")) return "Which part would you try first?";
  if (normalized.includes("save")) return "Save this for your next content session.";
  if (normalized.includes("share")) return "Share this with someone building their next post.";
  if (normalized.includes("website")) return "Tap through to learn more.";
  if (normalized.includes("follow")) return "Follow for more creator-ready ideas.";
  return "What would you add to this?";
}

export function createUsefulFallbackPackage(context: AiGenerationContext): ContentPackage {
  const topic = topicFromContext(context);
  const emoji = context.preferences.emojiUsage.toLowerCase() === "none" ? "" : " ✨";
  return {
    caption: `${topic}${emoji}\n\nA clean idea to shape in your own voice. Keep the useful part, add your perspective, and make it yours.`,
    hook: `${topic} — a simple angle worth saving.`,
    hashtags: hashtagsFromContext(context),
    cta: ctaFromPreference(context.preferences.ctaPreference),
  };
}

export function hasDisclaimerContent(content: ContentPackage) {
  return [content.caption, content.hook, content.cta].some((value) => disclaimerPattern.test(value));
}

export function normalizeContentPackage(content: ContentPackage, context: AiGenerationContext) {
  return hasDisclaimerContent(content) ? createUsefulFallbackPackage(context) : content;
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
    if (typeof raw !== "string") return createUsefulFallbackPackage(context);
    try {
      return normalizeContentPackage(contentPackageSchema.parse(JSON.parse(raw)), context);
    } catch {
      return createUsefulFallbackPackage(context);
    }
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
