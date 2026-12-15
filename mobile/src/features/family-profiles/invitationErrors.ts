import { tr, type TranslationKey } from "@/lib/i18n/i18n";

// Messages returned by accept_family_invitation
const KNOWN_ERROR_KEYS = new Map<string, TranslationKey>([
  ["Invitation not found", "thisInvitationLinkIsNotValid"],
  ["This invitation has already been used", "thisInvitationHasAlreadyBeenUsed"],
  ["This invitation has expired", "thisInvitationHasExpired"],
  ["You are already in this family", "youAreAlreadyInThisFamily"],
  ["Your family already has profiles", "yourFamilyAlreadyHasProfiles"],
  [
    "Only family accounts can join a family",
    "onlyFamilyAccountsCanJoinAFamily",
  ],
]);

export function toInvitationErrorMessage(error: Error | null): string | null {
  if (!error) return null;
  const key = KNOWN_ERROR_KEYS.get(error.message);
  return tr(key ?? "youCouldNotJoinTheFamily");
}
