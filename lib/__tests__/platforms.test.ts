import { describe, expect, it } from "vitest";
import { detectKnownPlatform, detectKnownPlatformFromUrl } from "../platforms";

describe("detectKnownPlatform", () => {
  it.each([
    ["www.drushim.co.il", "Drushim"],
    ["drushim.co.il", "Drushim"],
    ["www.alljobs.co.il", "AllJobs"],
    ["me.jobsai.co.il", "JobsAI"],
    ["il.indeed.com", "Indeed"],
    ["boards.greenhouse.io", "Greenhouse"],
    ["jobs.lever.co", "Lever"],
    ["acme.wd5.myworkdayjobs.com", "Workday"],
  ])("recognizes %s as %s", (host, label) => {
    expect(detectKnownPlatform(host)).toBe(label);
  });

  it.each(["careers.acme.com", "notdrushim.co.il", "justice.gov", ""])(
    "returns null for %j",
    (host) => {
      expect(detectKnownPlatform(host)).toBeNull();
    },
  );
});

describe("detectKnownPlatformFromUrl", () => {
  it("reads the host from a full URL", () => {
    expect(detectKnownPlatformFromUrl("https://www.drushim.co.il/job/12345/abc/")).toBe("Drushim");
  });

  it("accepts a link without a scheme", () => {
    expect(detectKnownPlatformFromUrl("drushim.co.il/job/12345")).toBe("Drushim");
  });

  it("returns null for invalid input", () => {
    expect(detectKnownPlatformFromUrl("not a url")).toBeNull();
  });
});
