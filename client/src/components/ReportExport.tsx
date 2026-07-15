import { useMemo, useRef, useState } from "react";
import type { PackageResult, Severity } from "../types";

type SectionKey = "summary" | "overview" | "dependencyList" | "graph" | "detail" | "remediation" | "statistics" | "metadata";
const sectionOptions: Array<{ key: SectionKey; label: string; description: string }> = [
  { key: "summary", label: "Scan Summary", description: "프로젝트 정보, Security Score, 의존성 요약" },
  { key: "overview", label: "Vulnerability Overview", description: "위험도 분포와 Severity 통계" },
  { key: "dependencyList", label: "Vulnerable Dependency List", description: "패키지·버전·등급·CVE·상태" },
  { key: "graph", label: "Dependency Graph", description: "현재 React Flow 그래프 화면" },
  { key: "detail", label: "Vulnerability Detail", description: "설명·영향·CVSS·패치·참고 자료" },
  { key: "remediation", label: "Remediation", description: "권장 버전, 우선순위, 조치 명령" },
  { key: "statistics", label: "Statistics", description: "의존성과 취약점 통계" },
  { key: "metadata", label: "Scan Metadata", description: "스캔 환경과 분석 범위" }
];
const severityOrder: Severity[] = ["critical", "high", "medium", "low", "none"];
const severityLabel: Record<Severity, string> = { critical: "Critical", high: "High", medium: "Medium", low: "Low", none: "None" };
const severityKo: Record<Severity, string> = { critical: "치명적", high: "높음", medium: "중간", low: "낮음", none: "안전" };
const weight: Record<Severity, number> = { critical: 100, high: 70, medium: 40, low: 15, none: 0 };

function getPath(pkg: PackageResult, packages: PackageResult[]) {
  const byId = new Map(packages.map((item) => [item.id, item]));
  const names = [pkg.name]; let parent = pkg.parentId ? byId.get(pkg.parentId) : undefined;
  while (parent) { names.unshift(parent.name); parent = parent.parentId ? byId.get(parent.parentId) : undefined; }
  return ["내 프로젝트", ...names].join(" → ");
}

function ReportGraph({ packages }: { packages: PackageResult[] }) {
  const nodes = [...packages].filter((pkg) => pkg.vulnerabilities.length).sort((a, b) => weight[b.severity] - weight[a.severity]).slice(0, 12);
  const height = 145 + Math.ceil(nodes.length / 3) * 105;
  const colors: Record<Severity, string> = { critical: "#dc2626", high: "#ea580c", medium: "#d97706", low: "#ca8a04", none: "#059669" };
  return <svg className="pdf-v2-vector-graph" viewBox={`0 0 700 ${height}`} role="img" aria-label="핵심 취약 의존성 그래프"><rect x="280" y="20" width="140" height="54" rx="9" fill="#0e7490" /><text x="350" y="43" textAnchor="middle" fill="#cffafe" fontSize="9">PROJECT ROOT</text><text x="350" y="60" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">내 프로젝트</text>{nodes.map((pkg, index) => { const column = index % 3; const row = Math.floor(index / 3); const x = 25 + column * 225; const y = 135 + row * 105; const accent = colors[pkg.severity]; return <g key={pkg.id}><path d={`M350 74 C350 ${100 + row * 20},${x + 95} ${105 + row * 20},${x + 95} ${y}`} fill="none" stroke={accent} strokeWidth="1.6" opacity=".72" /><rect x={x} y={y} width="190" height="72" rx="9" fill="#fff" stroke={accent} strokeWidth="1.5" /><rect x={x} y={y} width="4" height="72" rx="2" fill={accent} /><text x={x + 14} y={y + 23} fill="#0f172a" fontSize="11" fontWeight="700">{pkg.name.slice(0, 24)}</text><text x={x + 14} y={y + 40} fill="#64748b" fontSize="8">{pkg.version} · {pkg.direct ? "직접" : "간접"}</text><text x={x + 14} y={y + 58} fill={accent} fontSize="8" fontWeight="700">{severityLabel[pkg.severity]} · {pkg.vulnerabilities.length} issues</text></g>; })}</svg>;
}

export function ReportExport({ packages, fileName }: { packages: PackageResult[]; fileName: string }) {
  const reportRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [reportMode, setReportMode] = useState<"executive" | "technical">("technical");
  const [sections, setSections] = useState<Record<SectionKey, boolean>>(() => Object.fromEntries(sectionOptions.map((item) => [item.key, true])) as Record<SectionKey, boolean>);
  const generatedAt = useMemo(() => new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "medium" }).format(new Date()), [packages]);
  const affected = packages.filter((pkg) => pkg.vulnerabilities.length > 0);
  const totalVulns = affected.reduce((sum, pkg) => sum + pkg.vulnerabilities.length, 0);
  const counts = severityOrder.map((severity) => ({ severity, count: packages.filter((pkg) => pkg.severity === severity).length }));
  const priority = [...affected].sort((a, b) => weight[b.severity] - weight[a.severity] || b.vulnerabilities.length - a.vulnerabilities.length);
  const score = packages.length ? Math.max(0, Math.round(100 - packages.reduce((sum, pkg) => sum + weight[pkg.severity], 0) / packages.length)) : 100;
  const scoreGrade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 60 ? "D" : "F";
  const highest = counts.find((item) => item.severity !== "none" && item.count)?.severity ?? "none";
  const selectedCount = Object.values(sections).filter(Boolean).length;
  const applyPreset = (mode: "executive" | "technical") => {
    setReportMode(mode);
    setSections(mode === "executive"
      ? { summary: true, overview: true, dependencyList: false, graph: false, detail: false, remediation: true, statistics: false, metadata: false }
      : Object.fromEntries(sectionOptions.map((item) => [item.key, true])) as Record<SectionKey, boolean>);
  };

  const download = () => {
    if (!reportRef.current || !selectedCount) return;
    setExporting(true);
    const report = reportRef.current;
    const originalParent = report.parentNode;
    const originalNextSibling = report.nextSibling;
    const originalTitle = document.title;
    const cleanup = () => {
      document.body.classList.remove("report-printing");
      report.classList.remove("pdf-print-document");
      if (originalParent) originalParent.insertBefore(report, originalNextSibling);
      document.title = originalTitle;
      setExporting(false);
    };
    document.title = `SBOM-Report-${fileName}-${new Date().toISOString().slice(0, 10)}`;
    report.classList.add("pdf-print-document");
    document.body.appendChild(report);
    document.body.classList.add("report-printing");
    window.addEventListener("afterprint", cleanup, { once: true });
    requestAnimationFrame(() => window.print());
  };

  const status = (pkg: PackageResult) => pkg.usage === "direct" ? "직접 호출" : pkg.usage === "transitive" ? "간접 호출" : pkg.usage === "unused" ? "미사용 추정" : "호출 미분석";
  return <>
    <div className="report-builder"><div className="report-builder-head"><div><span>SECURITY REPORT BUILDER</span><strong>{reportMode === "executive" ? "경영진용 핵심 보고서" : "기술 검토용 상세 보고서"}</strong><p>{reportMode === "executive" ? "결론과 상위 5개 조치만 담은 3페이지 요약본입니다." : "전체 취약점과 기술 근거를 포함하는 부록형 보고서입니다."}</p></div><div className="report-builder-actions"><div className="report-preset"><button className={reportMode === "executive" ? "active" : ""} onClick={() => applyPreset("executive")}>경영진 요약</button><button className={reportMode === "technical" ? "active" : ""} onClick={() => applyPreset("technical")}>기술 부록</button></div><button className="report-options-button" onClick={() => setShowOptions((value) => !value)}>{showOptions ? "구성 닫기" : `항목 · ${selectedCount}`}</button><button className="report-download-button" onClick={download} disabled={exporting || !selectedCount}>{exporting ? "인쇄 준비 중…" : "고품질 PDF 저장"}</button></div></div>
      {showOptions && <div className="report-options-wrap"><div className="report-options-controls"><span>{selectedCount} / {sectionOptions.length} 항목 선택</span><button onClick={() => setSections(Object.fromEntries(sectionOptions.map((item) => [item.key, true])) as Record<SectionKey, boolean>)}>전체 선택</button><button onClick={() => setSections(Object.fromEntries(sectionOptions.map((item) => [item.key, false])) as Record<SectionKey, boolean>)}>전체 해제</button></div><div className="report-options">{sectionOptions.map((item) => <label key={item.key}><input type="checkbox" checked={sections[item.key]} onChange={() => setSections((current) => ({ ...current, [item.key]: !current[item.key] }))} /><i>✓</i><span><b>{item.label}</b><small>{item.description}</small></span></label>)}</div></div>}
    </div>
    <div className="pdf-render-root" aria-hidden="true"><div className="pdf-report-v2" ref={reportRef}>
      <header className="pdf-v2-cover"><div><p>SBOM-Scan · {reportMode === "executive" ? "EXECUTIVE SECURITY BRIEF" : "TECHNICAL SECURITY ASSESSMENT"}</p><h1>오픈소스 의존성<br />취약점 분석 보고서</h1><span>{fileName} · {generatedAt}</span></div><div className="pdf-v2-score"><small>SECURITY SCORE</small><strong>{score}</strong><b>{scoreGrade} GRADE</b></div></header>
      {sections.summary && <section className="pdf-v2-section pdf-avoid"><h2><span>01</span>Scan Summary</h2><div className="pdf-v2-summary-grid"><article><small>프로젝트</small><strong>{fileName}</strong><p>Google OSV 실시간 데이터 기준</p></article><article><small>Security Score</small><strong>{score} / 100</strong><p>{score >= 80 ? "전반적으로 양호하나 발견 항목 검토 필요" : "우선순위에 따른 보안 조치 필요"}</p></article><article><small>전체 의존성</small><strong>{packages.length}</strong><p>직접 {packages.filter((pkg) => pkg.direct).length} · 간접 {packages.filter((pkg) => !pkg.direct).length}</p></article><article><small>취약 패키지</small><strong>{affected.length}</strong><p>취약점 총 {totalVulns}건</p></article></div></section>}
      {sections.overview && <section className="pdf-v2-section pdf-break-before"><h2><span>02</span>Vulnerability Overview</h2><div className="pdf-v2-overview"><div className="pdf-v2-donut" style={{ background: `conic-gradient(#dc2626 0 ${packages.length ? counts[0].count / packages.length * 360 : 0}deg,#ea580c 0 ${(counts[0].count + counts[1].count) / Math.max(packages.length, 1) * 360}deg,#d97706 0 ${(counts[0].count + counts[1].count + counts[2].count) / Math.max(packages.length, 1) * 360}deg,#facc15 0 ${(counts.slice(0, 4).reduce((sum, item) => sum + item.count, 0)) / Math.max(packages.length, 1) * 360}deg,#059669 0)` }}><div><strong>{packages.length ? Math.round(affected.length / packages.length * 100) : 0}%</strong><span>AT RISK</span></div></div><div className="pdf-v2-severity">{counts.map(({ severity, count }) => <div key={severity}><i className={`pdf-bg-${severity}`} /><span>{severityLabel[severity]}</span><b>{count}</b><em>{packages.length ? Math.round(count / packages.length * 100) : 0}%</em></div>)}</div></div></section>}
      {sections.dependencyList && <section className="pdf-v2-section pdf-break-before"><h2><span>03</span>Vulnerable Dependency List</h2><table className="pdf-v2-table"><thead><tr><th>Package / Version</th><th>Severity</th><th>CVE / OSV ID</th><th>Status</th></tr></thead><tbody>{priority.map((pkg) => <tr className="pdf-avoid" key={pkg.id}><td><strong>{pkg.name}</strong><small>{pkg.version}</small></td><td><b className={`pdf-v2-badge pdf-bg-${pkg.severity}`}>{severityLabel[pkg.severity]}</b></td><td>{pkg.vulnerabilities.slice(0, 3).map((vuln) => vuln.id).join(", ")}{pkg.vulnerabilities.length > 3 ? ` 외 ${pkg.vulnerabilities.length - 3}건` : ""}</td><td>{status(pkg)}</td></tr>)}</tbody></table></section>}
      {sections.graph && <section className="pdf-v2-section pdf-break-before"><h2><span>04</span>Dependency Risk Map</h2><p className="pdf-v2-help">PDF 가독성을 위해 상위 취약 패키지 12개를 벡터 그래프로 재구성했습니다.</p><ReportGraph packages={packages} /></section>}
      {sections.detail && <section className="pdf-v2-section pdf-break-before"><h2><span>05</span>Vulnerability Detail</h2><div className="pdf-v2-findings">{priority.slice(0, 12).flatMap((pkg) => pkg.vulnerabilities.slice(0, 3).map((vuln) => <article className="pdf-avoid" key={`${pkg.id}-${vuln.id}`}><header><div><strong>{vuln.id}</strong><span>{pkg.name} {pkg.version}</span></div><b className={`pdf-v2-badge pdf-bg-${vuln.severity}`}>{severityLabel[vuln.severity]}{vuln.cvssScore !== null ? ` · ${vuln.cvssScore}` : ""}</b></header><h3>{vuln.summary}</h3><p><b>설명·영향</b>{vuln.details}</p><footer><span><b>패치 버전</b>{vuln.fixedVersion ?? "공급자 권고 확인"}</span><span><b>참고 자료</b>{vuln.references[0] ?? "OSV 상세 페이지 확인"}</span></footer></article>))}</div></section>}
      {sections.remediation && <section className="pdf-v2-section pdf-break-before"><h2><span>06</span>{reportMode === "executive" ? "Top 5 Remediation Priorities" : "Remediation"}</h2><p className="pdf-v2-help">{reportMode === "executive" ? "위험도와 호출 상태를 기준으로 의사결정에 필요한 상위 5개만 표시합니다." : "발견된 취약 패키지의 권장 조치입니다."}</p><div className="pdf-v2-remediation">{priority.slice(0, reportMode === "executive" ? 5 : 15).map((pkg, index) => { const fixed = pkg.vulnerabilities.find((vuln) => vuln.fixedVersion)?.fixedVersion; return <article className="pdf-avoid" key={pkg.id}><b>{String(index + 1).padStart(2, "0")}</b><div><strong>{pkg.name}</strong><span>{getPath(pkg, packages)}</span><code>{fixed ? `${pkg.ecosystem === "npm" ? "npm install" : "pip install"} ${pkg.name}${pkg.ecosystem === "npm" ? "@" : "=="}${fixed}` : "확정 패치 버전 없음 · 공급자 권고 확인"}</code></div><em>{pkg.usage === "direct" && (pkg.severity === "critical" || pkg.severity === "high") ? "즉시" : pkg.usage === "unused" ? "낮음" : "계획"}</em></article>})}</div></section>}
      {sections.statistics && <section className="pdf-v2-section pdf-break-before"><h2><span>07</span>Statistics</h2><div className="pdf-v2-stats"><div><strong>{packages.filter((pkg) => pkg.direct).length}</strong><span>직접 의존성</span></div><div><strong>{packages.filter((pkg) => !pkg.direct).length}</strong><span>간접 의존성</span></div><div><strong>{affected.filter((pkg) => pkg.usage === "direct").length}</strong><span>직접 호출 위험</span></div><div><strong>{affected.filter((pkg) => pkg.usage === "transitive").length}</strong><span>간접 호출 위험</span></div><div><strong>{affected.filter((pkg) => pkg.usage === "unused").length}</strong><span>미사용 추정 위험</span></div><div><strong>{highest === "none" ? "Safe" : severityLabel[highest]}</strong><span>최고 위험도</span></div></div></section>}
      {sections.metadata && <section className="pdf-v2-section pdf-break-before"><h2><span>08</span>Scan Metadata</h2><dl className="pdf-v2-metadata"><div><dt>분석 파일</dt><dd>{fileName}</dd></div><div><dt>분석 시각</dt><dd>{generatedAt}</dd></div><div><dt>취약점 데이터</dt><dd>Google OSV API · 실시간 조회</dd></div><div><dt>의존성 분석</dt><dd>{packages.some((pkg) => pkg.parentId) ? "Lock 파일 기반 직접·간접 관계 분석" : "Manifest 1차 의존성 분석"}</dd></div><div><dt>소스 호출 분석</dt><dd>{packages.some((pkg) => pkg.usage !== "unknown") ? "정적 import/require 매칭 수행" : "수행하지 않음"}</dd></div><div><dt>보고서 생성 환경</dt><dd>{navigator.userAgent}</dd></div></dl></section>}
      <footer className="pdf-v2-footer"><strong>판단 시 유의사항</strong><p>본 보고서는 생성 시점의 OSV 공개 데이터와 입력 정보를 기준으로 합니다. 취약점이 없다는 결과가 절대적인 안전을 의미하지 않으며 운영 환경, 실제 호출 경로 및 보완 통제와 함께 검토해야 합니다.</p><span>Generated by SBOM-Scan</span></footer>
    </div></div>
  </>;
}
