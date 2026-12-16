import { tr, type TranslationKey } from "@/lib/i18n/i18n";

// Messages returned by accept_family_invitation
const KNOWN_ERROR_KEYS = new Map<string, TranslationKey>([
  ["Invitation not found", "thisInvitationLinkIsNotValid"],
  ["This invitation has already been used", "thisInvitationHasAlreadyBeenUsed"],
  ["This invitation has expired", "thisInvitationHasExpired"],
  ["You are already in this family", "youAreAlreadyInThisFamily"],
  ["You already share a family with another adult", "youAlreadyShareAFamily"],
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
