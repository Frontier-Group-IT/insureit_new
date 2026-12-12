// Shared by browser and server. Optional fields are validated whenever supplied.
export const SURVEYOR_PHONE_PATTERN = "[6-9][0-9]{9}";
export const SURVEYOR_EMAIL_PATTERN = "[^\\s@]+@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\\.)+[a-zA-Z]{2,}";
export const SURVEYOR_PHONE_ERROR = "Please enter a valid 10-digit surveyor mobile number starting with 6, 7, 8 or 9.";
export const SURVEYOR_EMAIL_ERROR = "Please enter a valid surveyor email address with a domain extension.";
export const SURVEYOR_REQUIRED_ERROR = "Surveyor Name, Surveyor Email and Surveyor Number are mandatory for Internal Claim Stage 2.";
export function surveyorContactError(name: string, value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  if (name === "surveyor_phone" && !new RegExp("^(?:" + SURVEYOR_PHONE_PATTERN + ")$").test(text)) return SURVEYOR_PHONE_ERROR;
  if (name === "surveyor_email" && (text.length > 254 || !new RegExp("^(?:" + SURVEYOR_EMAIL_PATTERN + ")$").test(text) || text.split("@")[0].startsWith(".") || text.split("@")[0].endsWith(".") || text.split("@")[0].includes(".."))) return SURVEYOR_EMAIL_ERROR;
  return null;
}
