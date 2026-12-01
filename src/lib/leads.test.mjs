import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isLeadStatus, normalizePhone, validateLeadInput } from "./leads.ts";

describe("Canadian phone normalization", () => {
  it("normalizes common Canadian formats to the same duplicate key", () => {
    const formats = ["(416) 555-0123", "+1 416-555-0123", "1.416.555.0123"];
    assert.deepEqual(formats.map(normalizePhone), ["+14165550123", "+14165550123", "+14165550123"]);
  });

  it("rejects short, international, and invalid NANP numbers", () => {
    assert.equal(normalizePhone("555-0123"), null);
    assert.equal(normalizePhone("+44 20 7946 0958"), null);
    assert.equal(normalizePhone("116 555 0123"), null);
  });
});

describe("lead validation", () => {
  const valid = { name: "  Jamie   Rivera ", phone: "416 555 0123", source: "website" };

  it("cleans a valid lead and applies optional-field defaults", () => {
    assert.deepEqual(validateLeadInput(valid), {
      data: { name: "Jamie Rivera", phone: "+14165550123", source: "website", email: null, budget: null, looking_for: null },
    });
  });

  it("reports missing required values and an unsupported source", () => {
    const result = validateLeadInput({ name: "", phone: "", source: "tiktok" });
    assert.deepEqual(Object.keys(result.errors ?? {}).sort(), ["name", "phone", "source"]);
  });

  it("rejects malformed email, negative budget, and oversized interest", () => {
    const result = validateLeadInput({ ...valid, email: "not-an-email", budget: -1, looking_for: "x".repeat(501) });
    assert.deepEqual(Object.keys(result.errors ?? {}).sort(), ["budget", "email", "looking_for"]);
  });

  it("rejects arrays and null instead of treating them as lead objects", () => {
    assert.equal(validateLeadInput([]).errors?.body, "Request body must be a JSON object.");
    assert.equal(validateLeadInput(null).errors?.body, "Request body must be a JSON object.");
  });
});

describe("lead statuses", () => {
  it("recognizes only the documented statuses", () => {
    for (const status of ["new", "contacted", "qualified", "closed_won", "closed_lost"]) assert.equal(isLeadStatus(status), true);
    assert.equal(isLeadStatus("reopened"), false);
    assert.equal(isLeadStatus(null), false);
  });
});
