// Same limit as the CHECK constraint of public.messages
export const MESSAGE_MAX_LENGTH = 2000;

// The database rejects spaces around the text, so they are removed first
export function prepareMessage(text: string): string {
  return text.trim();
}

// The error to show, or null when the message can be sent
export function validateMessage(text: string): string | null {
  const body = prepareMessage(text);
  if (body === "") {
    return "Write a message";
  }
  if (body.length > MESSAGE_MAX_LENGTH) {
    return `A message can have at most ${MESSAGE_MAX_LENGTH} characters`;
  }
  return null;
}
