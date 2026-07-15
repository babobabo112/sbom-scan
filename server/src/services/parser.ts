import type { Dependency, Ecosystem } from "../types.js";

const cleanVersion = (value: string) => value.trim().replace(/^[~^<>=!\s]+/, "");

interface LockPackage {
  name?: string;
  version?: string;
  dependencies?: Record<string, string>;
  dev?: boolean;
}

interface PackageLock {
  lockfileVersion?: number;
  packages?: Record<string, LockPackage>;
}

export function parseManifest(content: string, fileName: string, lockContent?: string, sourceCode = ""): Dependency[] {
  if (!content.trim()) throw new Error("입력 내용이 비어 있습니다.");
  const lower = fileName.toLowerCase();
  if (lower === "package.json") {
    const direct = parsePackageJson(content);
    const dependencies = lockContent?.trim() ? parsePackageLock(lockContent, direct) : direct;
    return applyUsageContext(dependencies, sourceCode);
  }
  if (lower === "requirements.txt") return applyUsageContext(parseRequirements(content), sourceCode);
  throw new Error("package.json 또는 requirements.txt 파일만 지원합니다.");
}

function dependency(name: string, version: string, ecosystem: Ecosystem): Dependency {
  const clean = cleanVersion(version);
  if (!name || !clean || clean === "*") throw new Error(`${name || "패키지"}의 정확한 버전이 필요합니다.`);
  return { id: `${ecosystem}:${name}@${clean}`, name, version: clean, ecosystem, direct: true, usage: "unknown", callSites: [] };
}

function parsePackageJson(content: string): Dependency[] {
  let parsed: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
  try { parsed = JSON.parse(content); } catch { throw new Error("올바른 package.json JSON이 아닙니다."); }
  const entries = { ...parsed.dependencies, ...parsed.devDependencies };
  return Object.entries(entries).map(([name, version]) => dependency(name, version, "npm"));
}

function packageNameFromPath(path: string, entry: LockPackage): string {
  if (entry.name) return entry.name;
  const marker = "node_modules/";
  const index = path.lastIndexOf(marker);
  return path.slice(index + marker.length);
}

function resolveDependencyPath(packages: Record<string, LockPackage>, parentPath: string, name: string): string | undefined {
  let base = parentPath;
  while (true) {
    const candidate = base ? `${base}/node_modules/${name}` : `node_modules/${name}`;
    if (packages[candidate]) return candidate;
    const cut = base.lastIndexOf("/node_modules/");
    if (cut < 0) break;
    base = base.slice(0, cut);
  }
  return packages[`node_modules/${name}`] ? `node_modules/${name}` : undefined;
}

function parsePackageLock(content: string, manifestDeps: Dependency[]): Dependency[] {
  let lock: PackageLock;
  try { lock = JSON.parse(content); } catch { throw new Error("올바른 package-lock.json JSON이 아닙니다."); }
  if (!lock.packages || (lock.lockfileVersion ?? 0) < 2) throw new Error("package-lock.json lockfileVersion 2 이상이 필요합니다.");
  const packages = lock.packages;
  const pathToDependency = new Map<string, Dependency>();

  for (const [path, entry] of Object.entries(packages)) {
    if (!path || !path.includes("node_modules/") || !entry.version) continue;
    const name = packageNameFromPath(path, entry);
    const item: Dependency = {
      id: `npm:${path}@${entry.version}`,
      name,
      version: entry.version,
      ecosystem: "npm",
      direct: manifestDeps.some((dep) => dep.name === name) && path === `node_modules/${name}`,
      installPath: path,
      usage: "unknown",
      callSites: []
    };
    pathToDependency.set(path, item);
  }

  for (const [parentPath, parentEntry] of Object.entries(packages)) {
    for (const name of Object.keys(parentEntry.dependencies ?? {})) {
      const childPath = resolveDependencyPath(packages, parentPath, name);
      const child = childPath ? pathToDependency.get(childPath) : undefined;
      if (!child || child.direct || child.parentId) continue;
      child.parentId = parentPath ? pathToDependency.get(parentPath)?.id : undefined;
    }
  }
  return [...pathToDependency.values()];
}

const pythonImportAliases: Record<string, string[]> = {
  "beautifulsoup4": ["bs4"], "opencv-python": ["cv2"], "pillow": ["PIL"],
  "python-dotenv": ["dotenv"], "pyyaml": ["yaml"], "scikit-learn": ["sklearn"]
};

function importMatches(sourceCode: string, packageName: string, ecosystem: Ecosystem): string[] {
  if (!sourceCode.trim()) return [];
  const modules = ecosystem === "PyPI"
    ? [packageName.replace(/-/g, "_"), ...(pythonImportAliases[packageName.toLowerCase()] ?? [])]
    : [packageName];
  const alternatives = modules.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const pattern = ecosystem === "PyPI"
    ? new RegExp(`^\\s*(?:from\\s+(?:${alternatives})(?:\\.|\\s+import\\b)|import\\s+(?:${alternatives})(?:\\s+as\\b|\\s*,|\\s*$))`, "i")
    : new RegExp(`(?:from\\s*|import\\s*|import\\s*\\(\\s*|require\\s*\\(\\s*)[\"'](?:${alternatives})(?:/[^\"']*)?[\"']`);
  const lines = sourceCode.split(/\r?\n/);
  return lines.flatMap((line, index) => pattern.test(line) ? [`${index + 1}: ${line.trim().slice(0, 140)}`] : []);
}

function applyUsageContext(dependencies: Dependency[], sourceCode: string): Dependency[] {
  if (!sourceCode.trim()) return dependencies.map((dep) => ({ ...dep, usage: "unknown" }));
  const byId = new Map(dependencies.map((dep) => [dep.id, dep]));
  for (const dep of dependencies) {
    dep.callSites = dep.direct ? importMatches(sourceCode, dep.name, dep.ecosystem) : [];
    dep.usage = dep.callSites.length ? "direct" : "unused";
  }
  for (const dep of dependencies) {
    if (dep.usage === "direct") continue;
    let parent = dep.parentId ? byId.get(dep.parentId) : undefined;
    const visited = new Set<string>();
    while (parent && !visited.has(parent.id)) {
      visited.add(parent.id);
      if (parent.usage === "direct" || parent.usage === "transitive") { dep.usage = "transitive"; break; }
      parent = parent.parentId ? byId.get(parent.parentId) : undefined;
    }
  }
  return dependencies;
}

function parseRequirements(content: string): Dependency[] {
  return content.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const match = line.match(/^([A-Za-z0-9_.-]+)\s*==\s*([^\s;#]+)/);
      if (!match) throw new Error(`고정 버전(패키지==버전) 형식이 아닙니다: ${line}`);
      return dependency(match[1], match[2], "PyPI");
    });
}
