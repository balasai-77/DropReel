import { DEFAULT_AI_PROFILE } from "./aiProfileDefaults";

export type DefaultAiProfileValues = typeof DEFAULT_AI_PROFILE & { userId: number };

export async function ensureDefaultAiProfile<T>(
  userId: number,
  repository: {
    findDefault: () => Promise<T | undefined>;
    createDefault: (values: DefaultAiProfileValues) => Promise<T>;
  },
) {
  const existing = await repository.findDefault();
  if (existing) return existing;
  return repository.createDefault({ userId, ...DEFAULT_AI_PROFILE });
}
