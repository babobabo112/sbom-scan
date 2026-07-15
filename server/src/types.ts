export type Ecosystem = "npm" | "PyPI";
export type Severity = "none" | "low" | "medium" | "high" | "critical";

export interface Dependency {
  id: string;
  name: string;
  version: string;
  ecosystem: Ecosystem;
  direct: boolean;
  parentId?: string;
  installPath?: string;
  usage: "direct" | "transitive" | "unused" | "unknown";
  callSites: string[];
}

export interface Vulnerability {
  id: string;
  summary: string;
  details: string;
  severity: Severity;
  cvssScore: number | null;
  aliases: string[];
  references: string[];
  fixedVersion: string | null;
}

export interface ScanResult extends Dependency {
  severity: Severity;
  vulnerabilities: Vulnerability[];
}
