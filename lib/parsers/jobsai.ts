import { ParseResult } from "./types";
import { fetchWithTimeout } from "./utils";

/** The fields of a JobsAI job that the parser reads from its public API. */
interface JobsAiJob {
  name?: string | null;
  business_name?: string | null;
  description?: string | null;
  requirements?: string | null;
  city?: string | null;
  salary?: string | number | null;
  language?: string | null;
}

/**
 * Job pages are linked as /job/:id, or as /jobs?job=:id when the job is
 * open in the drawer of the job list.
 */
function getJobId(url: URL): string | null {
  const match = url.pathname.match(/^\/job\/([^/]+)\/?$/);
  return match?.[1] ?? url.searchParams.get("job");
}

// The API returns plain text with non-breaking spaces between words.
function cleanText(text: string | null | undefined): string {
  return (text ?? "").replace(/ /g, " ").trim();
}

/**
 * JobsAI renders its job pages in the browser, so the HTML holds only the
 * app shell. The job itself comes from the same JSON API the app reads.
 */
export async function parseJobsAi(url: string): Promise<ParseResult> {
  try {
    const parsedUrl = new URL(url);
    const jobId = getJobId(parsedUrl);
    if (!jobId) {
      return { success: false, error: "No JobsAI job id in the link" };
    }

    const apiUrl = `${parsedUrl.origin}/api/jobs/${encodeURIComponent(jobId)}`;
    // The API usually answers in under a second but can take several when cold.
    const res = await fetchWithTimeout(
      apiUrl,
      { headers: { Accept: "application/json" } },
      8000,
    );
    if (!res.ok) {
      return { success: false, error: `JobsAI API returned ${res.status}` };
    }

    const job = (await res.json()) as JobsAiJob;
    const roleName = cleanText(job.name);
    const companyName = cleanText(job.business_name);
    if (!roleName || !companyName) {
      return { success: false, error: "JobsAI job is missing its title or company" };
    }

    const requirements = cleanText(job.requirements);
    const requirementsHeading = job.language === "he" ? "דרישות" : "Requirements";
    const description = [
      cleanText(job.description),
      requirements && `${requirementsHeading}:\n${requirements}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const salary =
      job.salary === null || job.salary === undefined ? "" : cleanText(String(job.salary));

    return {
      success: true,
      source: "api",
      data: {
        role_name: roleName,
        company_name: companyName,
        link: url,
        platform: "JobsAI",
        status: "Applied",
        description: description.slice(0, 15000),
        location: cleanText(job.city),
        ...(salary ? { salary } : {}),
      },
    };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}
