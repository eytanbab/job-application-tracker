import { describe, expect, it } from "vitest";
import { parseJobsAi } from "../jobsai";
import { tryDeterministicExtraction } from "..";
import { htmlResponse, jsonResponse, mockFetch, notFound } from "@/test/fetch-mock";
import { readFixture, readJsonFixture } from "./fixtures";

const JOB_URL = "https://me.jobsai.co.il/job/j_mWKnXcyCGHJn";
const API_URL = "https://me.jobsai.co.il/api/jobs/j_mWKnXcyCGHJn";

describe("parseJobsAi", () => {
  it("reads the job from the JobsAI API", async () => {
    mockFetch({ [API_URL]: () => jsonResponse(readJsonFixture("jobsai-api.json")) });

    const result = await parseJobsAi(JOB_URL);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.source).toBe("api");
    expect(result.data).toMatchObject({
      role_name: "בנקאי.ת טלפוני.ת לנתיבות - בוקר בלבד, תנאים מעולים!",
      company_name: "באבקום",
      link: JOB_URL,
      platform: "JobsAI",
      status: "Applied",
      location: "נתיבות",
    });
    expect(result.data.salary).toBeUndefined();
    expect(result.data.description).toMatch(/^סוגרים את החודש/);
    expect(result.data.description).toContain("מוקד השירות של כאל (Cal) מתרחב");
    expect(result.data.description).toContain("דרישות:\n✅ עברית מצוינת.");
    expect(result.data.description).not.toContain(" ");
  });

  it("reads the job id of a job opened in the job list drawer", async () => {
    mockFetch({ [API_URL]: () => jsonResponse(readJsonFixture("jobsai-api.json")) });

    const result = await parseJobsAi("https://me.jobsai.co.il/jobs?job=j_mWKnXcyCGHJn");

    expect(result.success && result.data.company_name).toBe("באבקום");
  });

  it("keeps a salary the posting states", async () => {
    const job = readJsonFixture("jobsai-api.json") as object;
    mockFetch({ [API_URL]: () => jsonResponse({ ...job, salary: "45 ₪ לשעה" }) });

    const result = await parseJobsAi(JOB_URL);

    expect(result.success && result.data.salary).toBe("45 ₪ לשעה");
  });

  it("fails when the job has no company", async () => {
    const job = readJsonFixture("jobsai-api.json") as object;
    mockFetch({ [API_URL]: () => jsonResponse({ ...job, business_name: null }) });

    expect((await parseJobsAi(JOB_URL)).success).toBe(false);
  });

  it("fails for a link without a job id", async () => {
    mockFetch();

    expect((await parseJobsAi("https://me.jobsai.co.il/jobs")).success).toBe(false);
  });
});

describe("tryDeterministicExtraction for JobsAI", () => {
  it("returns the job from the API", async () => {
    mockFetch({ [API_URL]: () => jsonResponse(readJsonFixture("jobsai-api.json")) });

    const job = await tryDeterministicExtraction(JOB_URL);

    expect(job).toMatchObject({ company_name: "באבקום", platform: "JobsAI" });
  });

  it("does not take the app shell's site title for the job when the API fails", async () => {
    mockFetch({
      [API_URL]: notFound,
      [JOB_URL]: () => htmlResponse(readFixture("jobsai-shell.html")),
    });

    expect(await tryDeterministicExtraction(JOB_URL)).toBeNull();
  });
});
