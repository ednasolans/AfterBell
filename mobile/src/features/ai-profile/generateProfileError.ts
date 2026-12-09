import { tr, translateEnglish, type TranslationKey } from "@/lib/i18n/i18n";

const GENERATE_ERROR_KEYS: Readonly<
  Record<string, TranslationKey | undefined>
> = {
  no_technical_sheet: "saveYourTechnicalSheetBeforeGeneratingYour",
  too_many_requests: "pleaseWaitAFewSecondsBeforeGenerating",
  llm_timeout: "theAiTookTooLongToAnswer",
  llm_unavailable: "theAiIsNotAvailableRightNow",
  invalid_ai_output: "theAiCouldNotWriteYourProfile",
};

export const DEFAULT_GENERATE_ERROR = translateEnglish(
  "profileGenerationFailed",
);

export function generateErrorMessage(code: string | undefined): string {
  return tr(generateErrorKey(code));
}

function generateErrorKey(code: string | undefined): TranslationKey {
  return (code && GENERATE_ERROR_KEYS[code]) || "profileGenerationFailed";
}

export class GenerateProfileError extends Error {
  readonly translationKey: TranslationKey;

  constructor(code: string | undefined) {
    const key = generateErrorKey(code);
    super(translateEnglish(key));
    this.translationKey = key;
  }
}
