export const leadStatuses = ["new", "contacted", "qualified", "closed_won", "closed_lost"] as const;
export const leadSources = ["website", "instagram", "facebook", "phone", "referral"] as const;

export type LeadStatus = (typeof leadStatuses)[number];
export type LeadSource = (typeof leadSources)[number];
export type LeadNote = { text: string; created_at: string };
export type Lead = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  source: LeadSource;
  budget: number | null;
  looking_for: string | null;
  status: LeadStatus;
  notes: LeadNote[];
  created_at: string;
  updated_at: string;
};

export type LeadInput = {
  name: string;
  phone: string;
  email?: string | null;
  source: LeadSource;
  budget?: number | null;
  looking_for?: string | null;
};

export function normalizePhone(value: string): string | null {
  if (!/^\+?[\d\s().-]+$/.test(value.trim())) return null;
  const digits = value.replace(/\D/g, "");
  const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (national.length !== 10) return null;
  // NANP area and exchange codes cannot start with 0 or 1.
  if (national[0] < "2" || national[3] < "2") return null;
  return `+1${national}`;
}

export function validateLeadInput(value: unknown): { data?: LeadInput; errors?: Record<string, string> } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { errors: { body: "Request body must be a JSON object." } };
  }
  const input = value as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > 120) errors.name = "Name is required and must be 120 characters or fewer.";
  const phone = typeof input.phone === "string" ? normalizePhone(input.phone) : null;
  if (!phone) errors.phone = "Enter a valid Canadian phone number (10 digits, optionally with +1).";
  if (typeof input.source !== "string" || !leadSources.includes(input.source as LeadSource)) {
    errors.source = `Source must be one of: ${leadSources.join(", ")}.`;
  }
  const email = input.email == null || input.email === "" ? null : typeof input.email === "string" ? input.email.trim().toLowerCase() : "!";
  if (email === "!" || (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))) {
    errors.email = "Enter a valid email address.";
  }
  let budget: number | null = null;
  if (input.budget != null && input.budget !== "") {
    budget = typeof input.budget === "number" ? input.budget : Number(input.budget);
    if (!Number.isFinite(budget) || budget < 0 || budget > 100_000_000) errors.budget = "Budget must be a non-negative CAD amount.";
  }
  const looking = input.looking_for == null || input.looking_for === "" ? null : typeof input.looking_for === "string" ? input.looking_for.trim() : "!";
  if (looking === "!" || (looking && looking.length > 500)) errors.looking_for = "Looking for must be 500 characters or fewer.";
  if (Object.keys(errors).length) return { errors };
  return {
    data: {
      name, phone: phone!, source: input.source as LeadSource,
      email, budget, looking_for: looking,
    },
  };
}

export function isLeadStatus(value: unknown): value is LeadStatus {
  return typeof value === "string" && leadStatuses.includes(value as LeadStatus);
}
