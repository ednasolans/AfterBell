export const MIN_PASSWORD_LENGTH = 8;

export function isValidPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}

export function isValidEmail(email: string): boolean {
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return false;

  const domainStart = email.indexOf("@") + 1;
  const separator = email.indexOf(".", domainStart + 1);
  return separator !== -1 && separator < email.length - 1;
}

// True when the text is empty or only has spaces
export function isBlank(value: string): boolean {
  return value.trim().length === 0;
}

// True when an errors object (one message per field) has at least one error
export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}

// Spanish phone number: 9 digits, optionally with the +34 or 0034 prefix.
// Spaces, dots and dashes are allowed as separators; anything else is invalid.
export function isValidPhoneNumber(phoneNumber: string): boolean {
  const withoutSeparators = phoneNumber.replace(/[\s.-]/g, "");
  return /^(\+34|0034)?\d{9}$/.test(withoutSeparators);
}

// Same rule as the database: it must start with http:// or https://
export function isValidWebsite(url: string): boolean {
  return /^https?:\/\/[^\s/.]+\.\S+$/i.test(url);
}
