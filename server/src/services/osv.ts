import axios from "axios";
import NodeCache from "node-cache";
import type { Dependency, ScanResult, Severity, Vulnerability } from "../types.js";

const cache = new NodeCache({ stdTTL: 3600, checkperiod: 600, useClones: false });
const osv = axios.create({ baseURL: "https://api.osv.dev/v1", timeout: 12_000 });

export function classifyCvss(score: number | null): Severity {
  if (score === null || score <= 0) return "none";
  if (score < 4) return "low";
  if (score < 7) return "medium";
  if (score < 9) return "high";
  return "critical";
}

const rank: Record<Severity, number> = { none: 0, low: 1, medium: 2, high: 3, critical: 4 };

function fixedVersion(item: any): string | null {
  const versions = (item.affected ?? []).flatMap((affected: any) =>
    (affected.ranges ?? []).flatMap((range: any) =>
      (range.events ?? []).map((event: any) => event.fixed).filter((version: unknown): version is string => typeof version === "string")
    )
  );
  return versions.at(-1) ?? null;
}

function cvssScore(item: any): number | null {
  for (const severity of item.severity ?? []) {
    const numeric = Number(severity.score);
    if (Number.isFinite(numeric)) return numeric;
    const match = String(severity.score).match(/CVSS:[^\s]+/);
    if (match) {
      const metrics = match[0].split("/").slice(1);
      const weights: Record<string, number> = { C: 9.5, H: 8, M: 5.5, L: 3 };
      for (const metric of metrics) {
        const value = weights[metric.split(":")[1]];
        if (value) return value;
      }
    }
  }
  return null;
}

export async function scanDependency(dep: Dependency): Promise<ScanResult> {
  const cacheKey = `${dep.ecosystem}:${dep.name}@${dep.version}`;
  const cached = cache.get<Omit<ScanResult, keyof Dependency>>(cacheKey);
  if (cached) return { ...dep, ...cached };
  const { data } = await osv.post("/query", { package: { name: dep.name, ecosystem: dep.ecosystem }, version: dep.version });
  const vulnerabilities: Vulnerability[] = (data.vulns ?? []).map((item: any) => {
    const score = cvssScore(item);
    return {
      id: item.id,
      summary: item.summary ?? "요약 없음",
      details: item.details ?? "상세 정보 없음",
      severity: classifyCvss(score),
      cvssScore: score,
      aliases: item.aliases ?? [],
      references: (item.references ?? []).map((ref: { url: string }) => ref.url)
      ,fixedVersion: fixedVersion(item)
    };
  });
  const severity = vulnerabilities.reduce<Severity>((max, vuln) => rank[vuln.severity] > rank[max] ? vuln.severity : max, "none");
  const result = { ...dep, severity, vulnerabilities };
  cache.set(cacheKey, { severity, vulnerabilities });
  return result;
}

export async function scanDependencies(deps: Dependency[]): Promise<ScanResult[]> {
  const results = new Array<ScanResult>(deps.length);
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < deps.length) {
      const index = nextIndex++;
      results[index] = await scanDependency(deps[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(10, deps.length) }, worker));
  return results;
}
