export type Severity = "none" | "low" | "medium" | "high" | "critical";
export type Usage = "direct" | "transitive" | "unused" | "unknown";
export interface Vulnerability { id: string; summary: string; details: string; severity: Severity; cvssScore: number | null; aliases: string[]; references: string[]; fixedVersion: string | null; }
export interface PackageResult extends Record<string, unknown> { id: string; name: string; version: string; ecosystem: "npm" | "PyPI"; direct: boolean; parentId?: string; installPath?: string; usage: Usage; callSites: string[]; severity: Severity; vulnerabilities: Vulnerability[]; visualState?: "path" | "selected" | "dimmed" | "normal"; }
