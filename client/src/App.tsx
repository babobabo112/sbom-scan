import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useDropzone } from "react-dropzone";
import { Background, Controls, ReactFlow, type Edge, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Dashboard } from "./components/Dashboard";
import { DependencyNode, type DependencyNodeType } from "./components/DependencyNode";
import { ManifestNode } from "./components/ManifestNode";
import { VulnerabilityDrawer } from "./components/VulnerabilityDrawer";
import { ReportExport } from "./components/ReportExport";
import type { PackageResult, Severity } from "./types";

interface ScanInput { content: string; fileName: string; lockContent: string; sourceCode: string; }

export default function App() {
  const [theme, setTheme] = useState<"dark" | "light">(() => localStorage.getItem("sbom-theme") === "light" ? "light" : "dark");
  const [content, setContent] = useState("");
  const [fileName, setFileName] = useState("package.json");
  const [lockContent, setLockContent] = useState("");
  const [sourceCode, setSourceCode] = useState("");
  const [sourceFiles, setSourceFiles] = useState<string[]>([]);
  const [packages, setPackages] = useState<PackageResult[]>([]);
  const [severityFilter, setSeverityFilter] = useState<Severity | "all">("all");
  const [selected, setSelected] = useState<PackageResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { localStorage.setItem("sbom-theme", theme); document.documentElement.style.colorScheme = theme; }, [theme]);

  const performScan = useCallback(async (input: ScanInput) => {
    if (!input.content.trim()) return;
    setLoading(true); setError(""); setSelected(null);
    try {
      const { data } = await axios.post<{ packages: PackageResult[] }>("/api/scan", input);
      setPackages(data.packages); setSeverityFilter("all");
    } catch (scanError) {
      setError(axios.isAxiosError(scanError) ? scanError.response?.data?.message ?? scanError.message : "스캔에 실패했습니다.");
    } finally { setLoading(false); }
  }, []);

  const onDrop = useCallback(async (files: File[]) => {
    let nextContent = content; let nextFileName = fileName; let nextLock = lockContent;
    for (const file of files) {
      const text = await file.text();
      if (file.name.toLowerCase() === "package-lock.json") { nextLock = text; setLockContent(text); }
      else if (["package.json", "requirements.txt"].includes(file.name.toLowerCase())) { nextContent = text; nextFileName = file.name.toLowerCase(); setContent(text); setFileName(nextFileName); }
    }
    setError("");
    if (nextContent.trim()) void performScan({ content: nextContent, fileName: nextFileName, lockContent: nextLock, sourceCode });
  }, [content, fileName, lockContent, sourceCode, performScan]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop, multiple: true, accept: { "application/json": [".json"], "text/plain": [".txt"] } });
  const scan = () => performScan({ content, fileName, lockContent, sourceCode });
  const loadSourceFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const selectedFiles = [...files];
    const contents = await Promise.all(selectedFiles.map(async (file) => `// FILE: ${file.name}\n${await file.text()}`));
    setSourceCode(contents.join("\n\n"));
    setSourceFiles(selectedFiles.map((file) => file.name));
  };
  const visiblePackages = useMemo(() => severityFilter === "all" ? packages : packages.filter((pkg) => pkg.severity === severityFilter), [packages, severityFilter]);
  const changeSeverityFilter = (severity: Severity | "all") => { setSeverityFilter(severity); setSelected(null); };

  const selectedPath = useMemo(() => {
    const ids = new Set<string>();
    const byId = new Map(packages.map((pkg) => [pkg.id, pkg]));
    let current = selected;
    while (current && !ids.has(current.id)) { ids.add(current.id); current = current.parentId ? byId.get(current.parentId) ?? null : null; }
    return ids;
  }, [packages, selected]);

  const infectionPath = useMemo(() => {
    if (!selected) return [];
    const byId = new Map(packages.map((pkg) => [pkg.id, pkg]));
    const path: PackageResult[] = []; let current: PackageResult | undefined = selected;
    while (current) { path.unshift(current); current = current.parentId ? byId.get(current.parentId) : undefined; }
    return path;
  }, [packages, selected]);

  const { nodes, edges, graphHeight } = useMemo(() => {
    const byId = new Map(packages.map((pkg) => [pkg.id, pkg]));
    const visibleIds = new Set(visiblePackages.map((pkg) => pkg.id));
    const depthOf = (pkg: PackageResult) => { let depth = 1; let parentId = pkg.parentId; const seen = new Set<string>(); while (parentId && !seen.has(parentId)) { seen.add(parentId); depth++; parentId = byId.get(parentId)?.parentId; } return depth; };
    const grouped = new Map<number, PackageResult[]>();
    visiblePackages.forEach((pkg) => { const depth = depthOf(pkg); grouped.set(depth, [...(grouped.get(depth) ?? []), pkg]); });
    const maxColumns = 6;
    const widest = Math.max(1, ...[...grouped.values()].map((group) => Math.min(maxColumns, group.length)));
    const canvasWidth = widest * 230;
    const root: Node = { id: "root", type: "manifest", position: { x: canvasWidth / 2 - 89, y: 20 }, data: { label: fileName } };
    const childNodes: DependencyNodeType[] = [];
    let currentY = 185;
    for (const depth of [...grouped.keys()].sort((a, b) => a - b)) {
      const group = grouped.get(depth) ?? [];
      const rows = Math.ceil(group.length / maxColumns);
      group.forEach((pkg, index) => {
        const row = Math.floor(index / maxColumns); const column = index % maxColumns;
        const itemsInRow = Math.min(maxColumns, group.length - row * maxColumns);
        const rowOffset = (canvasWidth - itemsInRow * 230) / 2;
        childNodes.push({ id: pkg.id, type: "dependency", position: { x: rowOffset + column * 230 + 17, y: currentY + row * 150 }, data: { ...pkg, visualState: selected ? pkg.id === selected.id ? "selected" : selectedPath.has(pkg.id) ? "path" : "dimmed" : "normal" } });
      });
      currentY += rows * 150 + 55;
    }
    const colors = theme === "light" ? { none: "#059669", low: "#ca8a04", medium: "#d97706", high: "#ea580c", critical: "#dc2626" } : { none: "#34d399", low: "#facc15", medium: "#f59e0b", high: "#f97316", critical: "#ef4444" };
    const childEdges: Edge[] = visiblePackages.map((pkg) => {
      let source = pkg.parentId;
      while (source && !visibleIds.has(source)) source = byId.get(source)?.parentId;
      source = source ?? "root";
      const isPath = Boolean(selected && selectedPath.has(pkg.id) && (source === "root" || selectedPath.has(source)));
      return { id: `${source}-${pkg.id}`, source, target: pkg.id, type: "smoothstep", animated: isPath, className: isPath ? "infection-edge" : "", style: { stroke: isPath ? "#ef4444" : colors[pkg.severity], strokeWidth: isPath ? 4 : 1.4, opacity: selected ? isPath ? 1 : .12 : .72 } };
    });
    return { nodes: [root, ...childNodes], edges: childEdges, graphHeight: Math.min(980, Math.max(620, currentY + 40)) };
  }, [packages, visiblePackages, fileName, theme, selected, selectedPath]);

  return <main data-theme={theme} className="app-shell min-h-screen overflow-hidden p-6 text-slate-100"><div className="ambient-grid" /><div className="ambient-orb ambient-orb-one" /><div className="ambient-orb ambient-orb-two" /><div className="relative mx-auto max-w-7xl">
    <header className="hero-enter relative mb-10 pt-5"><div className="brand-row mb-5 flex items-center gap-3"><span className="live-dot"><i /></span><p className="brand-name">SBOM<span>-Scan</span></p><span className="rounded-full border border-cyan-900 bg-cyan-950/60 px-2.5 py-1 text-[9px] font-bold tracking-wider text-cyan-400">OSV LIVE</span></div><button type="button" className="theme-toggle" onClick={() => setTheme((value) => value === "dark" ? "light" : "dark")} aria-label="화면 테마 전환"><span className="theme-toggle-track"><i className="theme-toggle-thumb">{theme === "dark" ? "☾" : "☀"}</i></span><b>{theme === "dark" ? "Dark" : "Light"}</b></button><h1 className="hero-title max-w-4xl text-4xl font-black leading-[1.05] tracking-tight md:text-6xl">Dependency security,<br /><span>visualized in motion.</span></h1><p className="hero-description mt-5 text-slate-400">의존성 파일 하나로 오픈소스 위험을 탐색하고, 취약점 관계를 인터랙티브 그래프로 분석하세요.</p></header>
    <section className="scanner-panel grid gap-4 p-3 lg:grid-cols-2"><div {...getRootProps()} className={`drop-zone group flex min-h-60 cursor-pointer items-center justify-center rounded-2xl border border-dashed p-8 text-center ${isDragActive ? "is-active border-cyan-300" : "border-slate-600/70"}`}><input {...getInputProps()} /><div className="drop-radar"><i /><i /><i /></div><div className="relative"><div className="upload-icon mx-auto mb-5"><span>↑</span></div><p className="font-semibold text-slate-100">파일을 놓으면 즉시 분석합니다</p><p className="mt-2 text-xs leading-5 text-slate-500">package.json + package-lock.json<br />requirements.txt도 지원</p>{lockContent && <span className="mt-3 inline-block rounded-full bg-emerald-950/60 px-3 py-1 text-[10px] text-emerald-400">✓ lock 파일 연결됨</span>}</div></div>
      <div className="editor-panel"><div className="mb-3 flex items-center justify-between"><div className="flex gap-2"><button onClick={() => setFileName("package.json")} className={`format-chip ${fileName === "package.json" ? "active" : ""}`}>package.json</button><button onClick={() => setFileName("requirements.txt")} className={`format-chip ${fileName === "requirements.txt" ? "active" : ""}`}>requirements.txt</button></div><span className="text-[10px] font-medium text-slate-600">{content.length.toLocaleString()} chars</span></div><div className="editor-frame"><div className="editor-dots"><i /><i /><i /></div><textarea value={content} onChange={(event) => setContent(event.target.value)} className="h-48 w-full resize-none bg-transparent px-4 pb-4 pt-10 font-mono text-sm outline-none" placeholder="의존성 파일 내용을 붙여넣으세요." /></div></div></section>
    <section className="source-context-panel mt-4"><div><p className="metric-tag">OPTIONAL STATIC MATCHING</p><h3>실제 호출 소스코드</h3><p>JS/TS의 import·require와 Python의 import·from 구문을 분석합니다.</p><div className="source-actions"><label className="source-upload-button">소스 파일 선택<input type="file" multiple accept=".js,.jsx,.mjs,.cjs,.ts,.tsx,.py" onChange={(event) => void loadSourceFiles(event.target.files)} /></label>{sourceCode && <button type="button" className="source-clear-button" onClick={() => { setSourceCode(""); setSourceFiles([]); }}>초기화</button>}</div><span className="source-stats">{sourceCode ? `${sourceFiles.length ? `${sourceFiles.length} files · ` : ""}${sourceCode.split(/\r?\n/).length.toLocaleString()} lines · ${sourceCode.length.toLocaleString()} chars` : "소스코드 미입력"}</span>{sourceFiles.length > 0 && <p className="source-file-names" title={sourceFiles.join(", ")}>{sourceFiles.join(" · ")}</p>}</div><textarea value={sourceCode} onChange={(event) => { setSourceCode(event.target.value); if (sourceFiles.length) setSourceFiles([]); }} placeholder={'파일을 선택하거나 직접 입력하세요.\nJS: import express from "express";\nPython: from flask import Flask'} /></section>
    {error && <p className="error-enter mt-3 rounded-xl border border-red-900/60 bg-red-950/70 p-3 text-red-200">{error}</p>}<button disabled={loading || !content.trim()} onClick={scan} className={`scan-button my-6 ${loading ? "is-loading" : ""}`}><span className="scan-button-glow" /><span className="relative flex items-center gap-2">{loading && <i className="scan-spinner" />}{loading ? "OSV 데이터 분석 중…" : "취약점 스캔 시작"}<b>→</b></span></button>
    {packages.length > 0 && <div className="results-enter"><ReportExport packages={packages} fileName={fileName} /><Dashboard packages={packages} activeSeverity={severityFilter} onSeverityChange={changeSeverityFilter} /><section id="dependency-graph" className="graph-stage mt-6 overflow-hidden rounded-3xl" style={{ height: graphHeight }}><div className="graph-aurora" /><div className="graph-info"><strong>{visiblePackages.length}</strong> / {packages.length} packages <span>·</span> {severityFilter === "all" ? "전체 위험도" : `${severityFilter.toUpperCase()} 필터`}</div><ReactFlow key={severityFilter} nodes={nodes} edges={edges} nodeTypes={{ dependency: DependencyNode, manifest: ManifestNode }} fitView fitViewOptions={{ padding: .12, maxZoom: 1 }} minZoom={0.2} maxZoom={1.5} onPaneClick={() => setSelected(null)} onNodeClick={(_, node) => { if (node.id !== "root") setSelected(node.data as unknown as PackageResult); }}><Background color={theme === "light" ? "#94a3b8" : "#334155"} gap={22} size={1} /><Controls /></ReactFlow></section></div>}
    <VulnerabilityDrawer pkg={selected} path={infectionPath} onClose={() => setSelected(null)} /></div></main>;
}
