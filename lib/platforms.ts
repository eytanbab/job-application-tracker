/**
 * Job boards and applicant tracking systems recognized from a posting's URL.
 * `domains` are matched against the hostname and its parent domains, so
 * "il.indeed.com" matches "indeed.com". Order matters only when domains overlap.
 */
const KNOWN_PLATFORMS: ReadonlyArray<{ label: string; domains: readonly string[] }> = [
  { label: "LinkedIn", domains: ["linkedin.com"] },
  { label: "Indeed", domains: ["indeed.com", "indeed.co.uk", "indeed.co.il"] },
  { label: "Glassdoor", domains: ["glassdoor.com", "glassdoor.co.uk"] },
  { label: "Greenhouse", domains: ["greenhouse.io"] },
  { label: "Lever", domains: ["lever.co"] },
  { label: "Ashby", domains: ["ashbyhq.com"] },
  { label: "Comeet", domains: ["comeet.com", "comeet.co"] },
  { label: "SmartRecruiters", domains: ["smartrecruiters.com"] },
  { label: "Workday", domains: ["myworkdayjobs.com", "myworkdaysite.com", "workday.com"] },
  { label: "Workable", domains: ["workable.com"] },
  { label: "ZipRecruiter", domains: ["ziprecruiter.com"] },
  { label: "Wellfound", domains: ["wellfound.com", "angel.co", "angellist.com"] },
  { label: "BambooHR", domains: ["bamboohr.com"] },
  { label: "Breezy HR", domains: ["breezy.hr"] },
  { label: "Rippling", domains: ["rippling.com", "rippling-ats.com"] },
  { label: "Jobvite", domains: ["jobvite.com"] },
  { label: "Recruitee", domains: ["recruitee.com"] },
  { label: "JazzHR", domains: ["applytojob.com"] },
  { label: "Dice", domains: ["dice.com"] },
  { label: "Monster", domains: ["monster.com"] },
  // Israeli job boards
  { label: "Drushim", domains: ["drushim.co.il"] },
  { label: "AllJobs", domains: ["alljobs.co.il"] },
  { label: "JobMaster", domains: ["jobmaster.co.il"] },
  { label: "GotFriends", domains: ["gotfriends.co.il"] },
  { label: "JobNet", domains: ["jobnet.co.il"] },
  { label: "Jobify360", domains: ["jobify360.co.il"] },
  { label: "JobsAI", domains: ["jobsai.co.il"] },
  { label: "Secret TLV", domains: ["secrettelaviv.com"] },
];

/** The label used when a posting is not on a recognized job board. */
export const COMPANY_WEBSITE_PLATFORM = "Company Website";

/** Display labels of all recognized platforms. */
export const knownPlatformLabels: readonly string[] = KNOWN_PLATFORMS.map((p) => p.label);

/**
 * Returns the job board or ATS a hostname belongs to, or null when the host
 * is not a recognized platform (usually the company's own careers site).
 */
export function detectKnownPlatform(hostname: string): string | null {
  const host = hostname.toLowerCase().trim().replace(/\.$/, "");
  if (!host) return null;
  for (const { label, domains } of KNOWN_PLATFORMS) {
    if (domains.some((d) => host === d || host.endsWith(`.${d}`))) return label;
  }
  return null;
}

/** Same as detectKnownPlatform, for a full URL. Returns null for invalid URLs. */
export function detectKnownPlatformFromUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    return detectKnownPlatform(new URL(withProtocol).hostname);
  } catch {
    return null;
  }
}
