/**
 * Seeds a showcase account with ~100 realistic job applications and their
 * status history, so every tracker view and analytics chart has data.
 *
 *   npx tsx scripts/seed-showcase.ts --email testuser@gmail.com --dry-run
 *   npx tsx scripts/seed-showcase.ts --email testuser@gmail.com
 *   npx tsx scripts/seed-showcase.ts --email testuser@gmail.com --replace
 *
 * Reads DATABASE_URL and CLERK_SECRET_KEY from the environment or `.env`.
 * The Clerk user is looked up by email; pass `--user-id user_...` instead to
 * skip the lookup. Refuses to touch an account that already has applications
 * unless `--replace` is given, which deletes them first. Output is
 * deterministic for a given day (fixed random seed, dates relative to today).
 */
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq } from "drizzle-orm";
import { addDays, addHours, format, subDays } from "date-fns";
import * as dotenv from "dotenv";
import { resolve } from "path";

// Relative imports: tsx does not resolve the "@/" alias.
import {
  applicationStatusHistory,
  jobApplications,
  userPreferences,
} from "../app/db/schema";
import type { StatusKind } from "../lib/utils";

dotenv.config({ path: resolve(process.cwd(), ".env") });

type NewApplication = typeof jobApplications.$inferInsert;
type NewHistory = typeof applicationStatusHistory.$inferInsert;

// ---------------------------------------------------------------- arguments

function readArgs() {
  const args = process.argv.slice(2);
  const value = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  return {
    email: value("--email"),
    userId: value("--user-id"),
    count: Number(value("--count") ?? 100),
    dryRun: args.includes("--dry-run"),
    replace: args.includes("--replace"),
  };
}

// ------------------------------------------------------------ random source

// mulberry32: small seeded PRNG so every run produces the same account.
function createRandom(seed: number) {
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)];
  const chance = (p: number) => next() < p;
  const weighted = <T extends string>(weights: Partial<Record<T, number>>): T => {
    const entries = Object.entries(weights) as [T, number][];
    let roll = next() * entries.reduce((sum, [, w]) => sum + w, 0);
    for (const [key, w] of entries) {
      roll -= w;
      if (roll <= 0) return key;
    }
    return entries[entries.length - 1][0];
  };
  const hex = (length: number) =>
    Array.from({ length }, () => Math.floor(next() * 16).toString(16)).join("");
  const uuid = () =>
    `${hex(8)}-${hex(4)}-4${hex(3)}-${pick(["8", "9", "a", "b"])}${hex(3)}-${hex(12)}`;
  return { next, int, pick, chance, weighted, hex, uuid };
}

const rand = createRandom(20261208);

// ---------------------------------------------------------------- catalogue

type Region = "us" | "uk" | "eu" | "il";
type Company = { name: string; domain: string; region: Region; size: "big" | "mid" | "startup" };

const COMPANIES: Company[] = [
  { name: "Stripe", domain: "stripe.com", region: "us", size: "big" },
  { name: "Vercel", domain: "vercel.com", region: "us", size: "mid" },
  { name: "Figma", domain: "figma.com", region: "us", size: "big" },
  { name: "Notion", domain: "notion.so", region: "us", size: "mid" },
  { name: "Linear", domain: "linear.app", region: "us", size: "startup" },
  { name: "Datadog", domain: "datadoghq.com", region: "us", size: "big" },
  { name: "Cloudflare", domain: "cloudflare.com", region: "us", size: "big" },
  { name: "Shopify", domain: "shopify.com", region: "us", size: "big" },
  { name: "Airbnb", domain: "airbnb.com", region: "us", size: "big" },
  { name: "Dropbox", domain: "dropbox.com", region: "us", size: "big" },
  { name: "Plaid", domain: "plaid.com", region: "us", size: "mid" },
  { name: "Ramp", domain: "ramp.com", region: "us", size: "mid" },
  { name: "Brex", domain: "brex.com", region: "us", size: "mid" },
  { name: "Retool", domain: "retool.com", region: "us", size: "mid" },
  { name: "Supabase", domain: "supabase.com", region: "us", size: "startup" },
  { name: "PlanetScale", domain: "planetscale.com", region: "us", size: "startup" },
  { name: "Neon", domain: "neon.tech", region: "us", size: "startup" },
  { name: "Clerk", domain: "clerk.com", region: "us", size: "startup" },
  { name: "Sentry", domain: "sentry.io", region: "us", size: "mid" },
  { name: "PostHog", domain: "posthog.com", region: "uk", size: "startup" },
  { name: "Airtable", domain: "airtable.com", region: "us", size: "mid" },
  { name: "Asana", domain: "asana.com", region: "us", size: "big" },
  { name: "Atlassian", domain: "atlassian.com", region: "us", size: "big" },
  { name: "GitLab", domain: "gitlab.com", region: "us", size: "big" },
  { name: "HashiCorp", domain: "hashicorp.com", region: "us", size: "big" },
  { name: "MongoDB", domain: "mongodb.com", region: "us", size: "big" },
  { name: "Elastic", domain: "elastic.co", region: "us", size: "big" },
  { name: "Confluent", domain: "confluent.io", region: "us", size: "big" },
  { name: "Snowflake", domain: "snowflake.com", region: "us", size: "big" },
  { name: "Databricks", domain: "databricks.com", region: "us", size: "big" },
  { name: "Twilio", domain: "twilio.com", region: "us", size: "big" },
  { name: "Okta", domain: "okta.com", region: "us", size: "big" },
  { name: "Duolingo", domain: "duolingo.com", region: "us", size: "big" },
  { name: "Discord", domain: "discord.com", region: "us", size: "big" },
  { name: "Reddit", domain: "reddit.com", region: "us", size: "big" },
  { name: "Pinterest", domain: "pinterest.com", region: "us", size: "big" },
  { name: "Robinhood", domain: "robinhood.com", region: "us", size: "big" },
  { name: "Coinbase", domain: "coinbase.com", region: "us", size: "big" },
  { name: "DoorDash", domain: "doordash.com", region: "us", size: "big" },
  { name: "Instacart", domain: "instacart.com", region: "us", size: "big" },
  { name: "Lyft", domain: "lyft.com", region: "us", size: "big" },
  { name: "Grammarly", domain: "grammarly.com", region: "us", size: "mid" },
  { name: "Canva", domain: "canva.com", region: "us", size: "big" },
  { name: "Miro", domain: "miro.com", region: "eu", size: "big" },
  { name: "Webflow", domain: "webflow.com", region: "us", size: "mid" },
  { name: "Zapier", domain: "zapier.com", region: "us", size: "mid" },
  { name: "Loom", domain: "loom.com", region: "us", size: "mid" },
  { name: "Calendly", domain: "calendly.com", region: "us", size: "mid" },
  { name: "Gusto", domain: "gusto.com", region: "us", size: "mid" },
  { name: "Rippling", domain: "rippling.com", region: "us", size: "mid" },
  { name: "Deel", domain: "deel.com", region: "us", size: "mid" },
  { name: "Mercury", domain: "mercury.com", region: "us", size: "mid" },
  { name: "Chime", domain: "chime.com", region: "us", size: "big" },
  { name: "Affirm", domain: "affirm.com", region: "us", size: "big" },
  { name: "Square", domain: "squareup.com", region: "us", size: "big" },
  { name: "HubSpot", domain: "hubspot.com", region: "us", size: "big" },
  { name: "Intercom", domain: "intercom.com", region: "eu", size: "mid" },
  { name: "Zendesk", domain: "zendesk.com", region: "us", size: "big" },
  { name: "Postman", domain: "postman.com", region: "us", size: "mid" },
  { name: "Netlify", domain: "netlify.com", region: "us", size: "mid" },
  { name: "Fly.io", domain: "fly.io", region: "us", size: "startup" },
  { name: "Render", domain: "render.com", region: "us", size: "startup" },
  { name: "Railway", domain: "railway.app", region: "us", size: "startup" },
  { name: "Temporal", domain: "temporal.io", region: "us", size: "startup" },
  { name: "Grafana Labs", domain: "grafana.com", region: "eu", size: "mid" },
  { name: "Algolia", domain: "algolia.com", region: "eu", size: "mid" },
  { name: "Contentful", domain: "contentful.com", region: "eu", size: "mid" },
  { name: "N26", domain: "n26.com", region: "eu", size: "mid" },
  { name: "Spotify", domain: "spotify.com", region: "eu", size: "big" },
  { name: "Klarna", domain: "klarna.com", region: "eu", size: "big" },
  { name: "Zalando", domain: "zalando.com", region: "eu", size: "big" },
  { name: "Delivery Hero", domain: "deliveryhero.com", region: "eu", size: "big" },
  { name: "Adyen", domain: "adyen.com", region: "eu", size: "big" },
  { name: "Booking.com", domain: "booking.com", region: "eu", size: "big" },
  { name: "Revolut", domain: "revolut.com", region: "uk", size: "big" },
  { name: "Monzo", domain: "monzo.com", region: "uk", size: "mid" },
  { name: "Wise", domain: "wise.com", region: "uk", size: "big" },
  { name: "Deliveroo", domain: "deliveroo.co.uk", region: "uk", size: "big" },
  { name: "Snyk", domain: "snyk.io", region: "uk", size: "mid" },
  { name: "Wix", domain: "wix.com", region: "il", size: "big" },
  { name: "monday.com", domain: "monday.com", region: "il", size: "big" },
  { name: "Fiverr", domain: "fiverr.com", region: "il", size: "big" },
  { name: "Lemonade", domain: "lemonade.com", region: "il", size: "mid" },
  { name: "Riskified", domain: "riskified.com", region: "il", size: "mid" },
  { name: "Lightricks", domain: "lightricks.com", region: "il", size: "mid" },
  { name: "Check Point", domain: "checkpoint.com", region: "il", size: "big" },
  { name: "CyberArk", domain: "cyberark.com", region: "il", size: "big" },
  { name: "Wiz", domain: "wiz.io", region: "il", size: "mid" },
  { name: "AppsFlyer", domain: "appsflyer.com", region: "il", size: "mid" },
  { name: "Payoneer", domain: "payoneer.com", region: "il", size: "big" },
  { name: "Taboola", domain: "taboola.com", region: "il", size: "big" },
  { name: "JFrog", domain: "jfrog.com", region: "il", size: "big" },
  { name: "Gong", domain: "gong.io", region: "il", size: "mid" },
  { name: "Hibob", domain: "hibob.com", region: "il", size: "mid" },
  { name: "Similarweb", domain: "similarweb.com", region: "il", size: "mid" },
  { name: "Tipalti", domain: "tipalti.com", region: "il", size: "mid" },
  { name: "Cato Networks", domain: "catonetworks.com", region: "il", size: "mid" },
  { name: "Melio", domain: "meliopayments.com", region: "il", size: "mid" },
  { name: "Papaya Global", domain: "papayaglobal.com", region: "il", size: "mid" },
  { name: "Mobileye", domain: "mobileye.com", region: "il", size: "big" },
];

type Family = "frontend" | "fullstack" | "backend" | "platform" | "mobile" | "data";

const ROLES: Record<Family, string[]> = {
  frontend: [
    "Senior Frontend Engineer",
    "Frontend Engineer",
    "Staff Frontend Engineer",
    "Frontend Engineer, Design Systems",
    "Senior Software Engineer, Web",
  ],
  fullstack: [
    "Senior Full Stack Engineer",
    "Full Stack Engineer",
    "Software Engineer, Product",
    "Senior Software Engineer, Growth",
    "Product Engineer",
  ],
  backend: [
    "Senior Backend Engineer",
    "Backend Engineer, Payments",
    "Software Engineer, API Platform",
    "Senior Software Engineer, Backend",
  ],
  platform: [
    "Platform Engineer",
    "Senior Developer Experience Engineer",
    "Software Engineer, Infrastructure",
  ],
  mobile: ["React Native Engineer", "Senior Mobile Engineer (React Native)"],
  data: ["Software Engineer, Data Platform", "Analytics Engineer"],
};

const FAMILY_WEIGHTS: Partial<Record<Family, number>> = {
  frontend: 34,
  fullstack: 30,
  backend: 14,
  platform: 10,
  mobile: 6,
  data: 6,
};

const DESCRIPTIONS: Record<Family, string> = {
  frontend:
    "We're looking for a frontend engineer to build fast, accessible interfaces used by millions of people every day.\n\nWhat you'll do:\n- Build and ship features in React and TypeScript, end to end.\n- Own performance: Core Web Vitals, bundle size and rendering.\n- Work closely with design to evolve our component library.\n\nWhat we're looking for:\n- Strong experience with React, TypeScript and modern CSS.\n- An eye for detail in interaction design and accessibility.\n- Experience with Next.js or a similar framework is a plus.",
  fullstack:
    "Join a small product team that ships end to end, from database schema to pixel-perfect UI.\n\nWhat you'll do:\n- Design APIs and data models, and build the UI on top of them.\n- Run experiments and measure their impact with the growth team.\n- Take features from idea to production, and own them after launch.\n\nWhat we're looking for:\n- Production experience with TypeScript, React and Node.js.\n- Comfort with SQL (PostgreSQL ideally) and REST or GraphQL APIs.\n- Product sense and a bias for shipping.",
  backend:
    "Our backend team builds the services that move money and data reliably at scale.\n\nWhat you'll do:\n- Design and operate distributed services in Go, Node.js or Python.\n- Improve reliability, latency and observability of critical paths.\n- Partner with product teams on new APIs.\n\nWhat we're looking for:\n- Experience building and operating production services.\n- Strong fundamentals in databases, queues and caching.\n- Familiarity with cloud infrastructure (AWS or GCP).",
  platform:
    "The platform team makes every engineer here faster: builds, deploys, CI and developer tooling.\n\nWhat you'll do:\n- Own our CI/CD pipelines, build caching and preview environments.\n- Build internal tools and golden paths for product teams.\n- Drive Kubernetes and Terraform best practices.\n\nWhat we're looking for:\n- Experience with CI/CD systems, containers and infrastructure as code.\n- Strong scripting skills (TypeScript, Go or Python).\n- Empathy for developers as customers.",
  mobile:
    "Help us build a best-in-class mobile app with React Native.\n\nWhat you'll do:\n- Ship features across iOS and Android from a shared codebase.\n- Improve startup time, animations and offline support.\n- Work with native engineers on platform integrations.\n\nWhat we're looking for:\n- Production experience with React Native and TypeScript.\n- Understanding of mobile performance and release processes.\n- Native iOS or Android experience is a plus.",
  data:
    "Build the data platform that powers analytics and machine learning across the company.\n\nWhat you'll do:\n- Build reliable batch and streaming pipelines.\n- Model data in the warehouse with dbt and SQL.\n- Partner with analysts and ML engineers on self-serve tooling.\n\nWhat we're looking for:\n- Strong SQL and Python.\n- Experience with Airflow, dbt, Spark or similar.\n- Care for data quality and documentation.",
};

const CITIES: Record<Region, string[]> = {
  us: ["San Francisco, CA", "New York, NY", "Seattle, WA", "Austin, TX", "Boston, MA"],
  uk: ["London, UK"],
  eu: ["Berlin, Germany", "Amsterdam, Netherlands", "Dublin, Ireland", "Stockholm, Sweden"],
  il: ["Tel Aviv, Israel", "Herzliya, Israel", "Ramat Gan, Israel"],
};

const PEOPLE = [
  "Sarah Chen", "Michael Torres", "Emily Johnson", "David Kim", "Rachel Levi",
  "James O'Connor", "Priya Patel", "Noa Cohen", "Tom Becker", "Hannah Schmidt",
  "Daniel Mizrahi", "Olivia Brown", "Lucas Martin", "Maya Friedman", "Chris Walker",
  "Anna Kowalski", "Yael Ben-David", "Ethan Wright", "Sophie Dubois", "Omer Shapiro",
];

const REFERRERS = [
  "Alex (ex-colleague)", "Dana from bootcamp", "Itay Rosen", "Jordan Lee",
  "Mentor from ADPList", "Former manager", "University friend", "Guy Peretz",
];

// ------------------------------------------------------------- generation

type Outcome = StatusKind | "declined";

const INTERVIEW_STAGES = [
  "Recruiter Screen",
  "Technical Screen",
  "Take-Home Assignment",
  "System Design Interview",
  "Onsite Interview",
  "Final Round",
];

const now = new Date();
const latestPast = subDays(now, 0);

function atWorkHour(day: Date) {
  const d = new Date(day);
  d.setUTCHours(rand.int(7, 18), rand.pick([0, 10, 15, 30, 45]), rand.int(0, 59), 0);
  return d;
}

/** Days ago for each application: more activity in recent months. */
function spreadDates(count: number): number[] {
  const buckets: [number, number, number][] = [
    // [min days ago, max days ago, share]
    [0, 27, 0.27],
    [28, 60, 0.22],
    [61, 90, 0.18],
    [91, 120, 0.14],
    [121, 150, 0.1],
    [151, 185, 0.09],
  ];
  const days: number[] = [];
  for (const [min, max, share] of buckets) {
    const n = Math.round(count * share);
    for (let i = 0; i < n; i++) days.push(rand.int(min, max));
  }
  while (days.length < count) days.push(rand.int(0, 27));
  return days.slice(0, count).sort((a, b) => b - a);
}

/**
 * The outcome depends on age, so the data agrees with the app's own rules:
 * an "applied" or "review" application with no activity for 30 days is
 * turned into Ghosted by the daily sync, so only recent ones stay open.
 */
function pickOutcome(daysAgo: number): Outcome {
  if (daysAgo < 7) return rand.weighted<Outcome>({ saved: 22, applied: 58, review: 12, rejected: 8 });
  if (daysAgo < 28)
    return rand.weighted<Outcome>({ saved: 6, applied: 28, review: 24, interview: 26, rejected: 16 });
  if (daysAgo <= 60)
    return rand.weighted<Outcome>({
      interview: 24, accepted: 8, rejected: 34, ghosted: 26, other: 4, declined: 4,
    });
  return rand.weighted<Outcome>({ accepted: 3, rejected: 50, ghosted: 40, other: 4, declined: 3 });
}

function salaryFor(company: Company, family: Family): string | null {
  if (rand.chance(0.3)) return null;
  const sizeBoost = company.size === "big" ? 1.15 : company.size === "startup" ? 0.92 : 1;
  const familyBase: Record<Family, number> = {
    frontend: 150, fullstack: 155, backend: 165, platform: 170, mobile: 150, data: 160,
  };
  const round5 = (n: number) => Math.round(n / 5) * 5;
  const low = round5(familyBase[family] * sizeBoost * (0.9 + rand.next() * 0.25));
  const high = round5(low * (1.15 + rand.next() * 0.15));

  switch (company.region) {
    case "us":
      return rand.chance(0.25)
        ? `$${low}k - $${high}k`
        : `$${low},000 - $${high},000`;
    case "uk":
      return `£${round5(low * 0.55)},000 - £${round5(high * 0.55)},000`;
    case "eu":
      return `€${round5(low * 0.58)},000 - €${round5(high * 0.58)},000`;
    case "il":
      // Israeli postings usually quote monthly gross in shekels.
      return `₪${round5(low * 0.21)},000 - ₪${round5(high * 0.21)},000 per month`;
  }
}

function locationFor(company: Company): string {
  const city = rand.pick(CITIES[company.region]);
  const mode = rand.weighted({ remote: 30, hybrid: 45, onsite: 25 });
  if (mode === "remote") {
    const remoteLabel: Record<Region, string> = {
      us: "Remote (US)", uk: "Remote (UK)", eu: "Remote (EU)", il: "Remote (Israel)",
    };
    return rand.chance(0.4) ? "Remote" : remoteLabel[company.region];
  }
  return mode === "hybrid" ? `${city} (Hybrid)` : city;
}

function platformFor(company: Company): string {
  if (company.region === "il")
    return rand.weighted({ linkedin: 40, comeet: 25, "company website": 20, drushim: 8, alljobs: 7 });
  return rand.weighted({
    linkedin: 32, greenhouse: 20, "company website": 14, lever: 10, ashby: 9,
    workday: 5, wellfound: 4, indeed: 4, glassdoor: 2,
  });
}

function slugify(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function linkFor(platform: string, company: Company, role: string): string {
  const co = slugify(company.name);
  const r = slugify(role);
  switch (platform) {
    case "linkedin": return `https://www.linkedin.com/jobs/view/${rand.int(3_900_000_000, 4_200_000_000)}`;
    case "greenhouse": return `https://job-boards.greenhouse.io/${co}/jobs/${rand.int(5_000_000, 7_999_999)}`;
    case "lever": return `https://jobs.lever.co/${co}/${rand.uuid()}`;
    case "ashby": return `https://jobs.ashbyhq.com/${co}/${rand.uuid()}`;
    case "workday": return `https://${co}.wd5.myworkdayjobs.com/en-US/careers/job/${r}_R${rand.int(10000, 99999)}`;
    case "wellfound": return `https://wellfound.com/jobs/${rand.int(2_000_000, 3_500_000)}-${r}`;
    case "indeed": return `https://www.indeed.com/viewjob?jk=${rand.hex(16)}`;
    case "glassdoor": return `https://www.glassdoor.com/job-listing/${r}-${co}-JV_KO0,${r.length}.htm?jl=${rand.int(1_009_000_000, 1_009_999_999)}`;
    case "comeet": return `https://www.comeet.com/jobs/${co}/${rand.hex(2).toUpperCase()}.00${rand.int(1, 9)}/${r}/${rand.hex(2).toUpperCase()}.${rand.hex(3).toUpperCase()}`;
    case "drushim": return `https://www.drushim.co.il/job/${rand.int(30_000_000, 39_999_999)}/${rand.hex(8)}/`;
    case "alljobs": return `https://www.alljobs.co.il/Search/UploadSingle.aspx?JobID=${rand.int(7_000_000, 8_999_999)}`;
    default: return `https://${company.domain}/careers/${r}`;
  }
}

function emailFor(person: string, company: Company) {
  const [first, ...rest] = person.toLowerCase().replace(/[^a-z\s-]/g, "").split(/\s+/);
  return `${first}.${rest.join("").replace(/-/g, "")}@${company.domain}`;
}

type Seeded = { app: NewApplication; history: NewHistory[]; outcome: Outcome };

function buildApplication(userId: string, company: Company, daysAgo: number): Seeded {
  const family = rand.weighted(FAMILY_WEIGHTS);
  const role = rand.pick(ROLES[family]);
  const platform = platformFor(company);
  const applied = atWorkHour(subDays(now, daysAgo));
  const outcome = pickOutcome(daysAgo);

  const id = rand.uuid();
  const history: NewHistory[] = [];
  let last = applied;
  // Each step happens some days after the last one, but never in the future.
  const step = (minDays: number, maxDays: number) => {
    let t = atWorkHour(addDays(last, rand.int(minDays, maxDays)));
    if (t >= latestPast) t = addHours(last, Math.max(1, (latestPast.getTime() - last.getTime()) / 3.6e6 / 2));
    last = t;
    return t;
  };
  const log = (status: string, statusCategory: StatusKind, at: Date) =>
    history.push({ id: rand.uuid(), applicationId: id, status, statusCategory, createdAt: at });

  let status = "Applied";
  let category: StatusKind = "applied";
  let interviewAt: Date | null = null;
  let followUpDate: string | null = null;
  let notes: string | null = null;
  let contactName: string | null = null;

  if (outcome === "saved") {
    status = rand.pick(["Saved", "Saved", "Wishlist"]);
    category = "saved";
    log(status, "saved", applied);
    notes = rand.pick([
      "Waiting for a referral before applying.",
      "Tailor resume to highlight design-systems work first.",
      "Great team, but check the on-call expectations.",
      null,
    ]);
  } else {
    log("Applied", "applied", applied);
    const interviews =
      outcome === "interview" || outcome === "accepted" || outcome === "declined"
        ? rand.int(1, 5)
        : outcome === "rejected" && rand.chance(0.4)
          ? rand.int(1, 4)
          : outcome === "other" && rand.chance(0.5)
            ? rand.int(1, 2)
            : 0;

    const reviewed =
      outcome === "review" ||
      (outcome === "ghosted" && daysAgo > 45 && rand.chance(0.25)) ||
      (outcome !== "ghosted" && outcome !== "applied" && rand.chance(0.35));
    if (reviewed) {
      log(rand.pick(["In Review", "Under Review", "Application Viewed"]), "review", step(1, 6));
      status = history[history.length - 1].status;
      category = "review";
    }

    if (interviews > 0) contactName = rand.pick(PEOPLE);
    for (let i = 0; i < interviews; i++) {
      // Open pipelines stop at a stage that is still in the future.
      const stage = INTERVIEW_STAGES[Math.min(i, INTERVIEW_STAGES.length - 1)];
      log(stage, "interview", step(i === 0 ? 3 : 4, i === 0 ? 14 : 9));
      status = stage;
      category = "interview";
    }

    switch (outcome) {
      case "applied":
        if (daysAgo >= 5) followUpDate = format(addDays(applied, rand.int(7, 14)), "yyyy-MM-dd");
        break;
      case "review":
        if (rand.chance(0.5)) followUpDate = format(addDays(last, rand.int(5, 10)), "yyyy-MM-dd");
        break;
      case "interview": {
        if (rand.chance(0.7)) {
          const next = addDays(now, rand.int(1, 12));
          next.setUTCHours(rand.pick([7, 8, 9, 12, 13, 14, 15]), rand.pick([0, 30]), 0, 0);
          interviewAt = next;
        } else {
          followUpDate = format(addDays(now, rand.int(-3, 5)), "yyyy-MM-dd");
        }
        notes = rand.pick([
          `Prep: review ${company.name}'s engineering blog and recent launches.`,
          "Practice system design: rate limiter, feed, collaborative editor.",
          "Recruiter said the team is hiring two engineers this quarter.",
          "Went well. Interviewer liked the performance work on the dashboard project.",
        ]);
        break;
      }
      case "accepted":
        log("Offer Extended", "accepted", step(3, 8));
        status = "Offer Extended";
        category = "accepted";
        notes = "Offer received. Comparing base, equity and remote policy before deciding.";
        break;
      case "declined":
        log("Offer Extended", "accepted", step(3, 8));
        log("Declined Offer", "other", step(2, 6));
        status = "Declined Offer";
        category = "other";
        notes = "Declined: compensation below market and fully on-site.";
        break;
      case "rejected":
        log(
          interviews > 0 ? rand.pick(["Rejected after interview", "Rejected", "Position Filled"]) : "Rejected",
          "rejected",
          step(interviews > 0 ? 3 : 2, interviews > 0 ? 10 : 21),
        );
        status = history[history.length - 1].status;
        category = "rejected";
        if (interviews > 0)
          notes = rand.pick([
            "Feedback: strong frontend skills, wanted more backend depth.",
            "They went with an internal candidate.",
            "Take-home was fine, system design round was weak. Practice more.",
            null,
          ]);
        break;
      case "ghosted":
        // The daily sync ghosts 30 days after the last activity.
        log("Ghosted", "ghosted", atWorkHour(addDays(last, 30)));
        status = "Ghosted";
        category = "ghosted";
        break;
      case "other":
        log("Withdrew Application", "other", step(2, 10));
        status = "Withdrew Application";
        category = "other";
        notes = rand.pick(["Withdrew: accepted to move forward with another process.", "Withdrew: role changed to on-site only."]);
        break;
    }
  }

  // Ghost dates must never be in the future (older apps only, by construction).
  history.forEach((h) => {
    if ((h.createdAt as Date) > now) h.createdAt = latestPast;
  });

  if (!contactName && rand.chance(0.15)) contactName = rand.pick(PEOPLE);
  const referredBy = rand.chance(0.12) ? rand.pick(REFERRERS) : null;

  const app: NewApplication = {
    id,
    userId,
    role_name: role,
    company_name: company.name,
    date_applied: format(applied, "yyyy-MM-dd"),
    month: format(applied, "M"),
    year: format(applied, "yyyy"),
    link: linkFor(platform, company, role),
    platform,
    status,
    statusCategory: category,
    description: DESCRIPTIONS[family],
    notes,
    location: locationFor(company),
    salary: salaryFor(company, family),
    createdAt: applied,
    followUpDate,
    interviewAt,
    contactName,
    contactEmail: contactName ? emailFor(contactName, company) : null,
    referredBy,
  };
  return { app, history, outcome };
}

function buildAccount(userId: string, count: number): Seeded[] {
  if (count > COMPANIES.length) throw new Error(`--count can be at most ${COMPANIES.length}`);
  const companies = [...COMPANIES].sort(() => rand.next() - 0.5).slice(0, count);
  const days = spreadDates(count);
  const rows = companies.map((company, i) => buildApplication(userId, company, days[i]));
  validate(rows);
  return rows;
}

/** Fails if the data contradicts itself or would be rewritten by the ghost sync. */
function validate(rows: Seeded[]) {
  const ghostCutoff = subDays(now, 30).getTime();
  for (const { app, history } of rows) {
    const times = history.map((h) => (h.createdAt as Date).getTime());
    if (times.some((t) => t > now.getTime())) throw new Error(`${app.company_name}: history in the future`);
    if (times.some((t, i) => i > 0 && t < times[i - 1])) throw new Error(`${app.company_name}: history out of order`);
    const lastHistory = history[history.length - 1];
    if (lastHistory.statusCategory !== app.statusCategory || lastHistory.status !== app.status)
      throw new Error(`${app.company_name}: status does not match its latest history row`);
    if ((app.statusCategory === "applied" || app.statusCategory === "review") && Math.max(...times) <= ghostCutoff)
      throw new Error(`${app.company_name}: open for 30+ days, the ghost sync would change it`);
  }
}

// ----------------------------------------------------------------- database

async function findClerkUserId(email: string): Promise<string> {
  const key = process.env.CLERK_SECRET_KEY;
  if (!key) throw new Error("CLERK_SECRET_KEY is not set; pass --user-id instead.");
  const res = await fetch(
    `https://api.clerk.com/v1/users?email_address=${encodeURIComponent(email)}`,
    { headers: { Authorization: `Bearer ${key}` } },
  );
  if (!res.ok) throw new Error(`Clerk lookup failed: ${res.status} ${await res.text()}`);
  const users = (await res.json()) as { id: string }[];
  if (users.length === 0) throw new Error(`No Clerk user with email ${email}. Sign up with it first.`);
  return users[0].id;
}

function summarize(rows: Seeded[]) {
  const by = <K extends string>(key: (r: Seeded) => K) =>
    rows.reduce<Record<string, number>>((acc, r) => ((acc[key(r)] = (acc[key(r)] ?? 0) + 1), acc), {});
  console.log("Outcomes:", by((r) => r.outcome));
  console.log("Platforms:", by((r) => r.app.platform));
  console.log("Months:", by((r) => `${r.app.year}-${r.app.month!.padStart(2, "0")}`));
  console.log(
    `History rows: ${rows.reduce((n, r) => n + r.history.length, 0)}, ` +
      `upcoming interviews: ${rows.filter((r) => r.app.interviewAt).length}, ` +
      `follow-ups: ${rows.filter((r) => r.app.followUpDate).length}, ` +
      `with salary: ${rows.filter((r) => r.app.salary).length}`,
  );
}

async function main() {
  const { email, userId: givenUserId, count, dryRun, replace } = readArgs();
  if (!email && !givenUserId) throw new Error("Pass --email <address> or --user-id <clerk id>.");

  if (dryRun) {
    const rows = buildAccount(givenUserId ?? "dry-run-user", count);
    summarize(rows);
    console.log("Sample:", JSON.stringify(rows.find((r) => r.outcome === "accepted") ?? rows[0], null, 2));
    return;
  }

  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  const db = drizzle(neon(process.env.DATABASE_URL));
  const userId = givenUserId ?? (await findClerkUserId(email!));
  console.log(`Seeding ${count} applications for ${email ?? userId} (${userId})`);

  const existing = await db
    .select({ id: jobApplications.id })
    .from(jobApplications)
    .where(eq(jobApplications.userId, userId));
  if (existing.length > 0 && !replace) {
    throw new Error(
      `This account already has ${existing.length} applications. Re-run with --replace to delete them first.`,
    );
  }

  const rows = buildAccount(userId, count);
  const apps = rows.map((r) => r.app);
  const history = rows.flatMap((r) => r.history);

  // neon-http has no interactive transactions; batch() runs these atomically.
  const deleteExisting = db.delete(jobApplications).where(eq(jobApplications.userId, userId));
  await db.batch([
    deleteExisting,
    db.insert(jobApplications).values(apps),
    db.insert(applicationStatusHistory).values(history),
    db
      .insert(userPreferences)
      .values({ userId, weeklyApplicationGoal: 5, salaryCurrency: "USD" })
      .onConflictDoNothing(),
  ]);

  if (existing.length > 0) console.log(`Deleted ${existing.length} existing applications.`);
  summarize(rows);
  console.log("Done.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
