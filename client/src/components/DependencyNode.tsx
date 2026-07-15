import { Handle, Position, type NodeProps, type Node } from "@xyflow/react";
import type { PackageResult, Severity } from "../types";

export type DependencyNodeType = Node<PackageResult, "dependency">;
const colors: Record<Severity, string> = {
  none: "node-safe", low: "node-low", medium: "node-medium", high: "node-high", critical: "node-critical"
};

export function DependencyNode({ data }: NodeProps<DependencyNodeType>) {
  const priority = data.usage === "direct" ? "즉시 확인" : data.usage === "transitive" ? "경로 영향" : data.usage === "unused" ? "우선순위 낮음" : "호출 미분석";
  return <div className={`dependency-node group ${colors[data.severity]} visual-${data.visualState ?? "normal"}`}>
    <div className="node-shine" /><div className="node-depth" />
    <Handle type="target" position={Position.Top} className="node-handle" />
    <div className="relative flex items-start justify-between gap-4"><div><div className="font-bold tracking-tight text-white">{data.name}</div><div className="mt-0.5 text-[11px] opacity-65">{data.version} · {data.ecosystem}</div></div><span className="risk-orb"><i /></span></div>
    <div className="relative mt-3 flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[.16em] opacity-90">{data.vulnerabilities.length ? data.severity : "secure"}</span><span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-semibold">{data.vulnerabilities.length} issues</span></div><p className="usage-label">{data.direct ? "1차" : "간접"} · {priority}</p>
    <Handle type="source" position={Position.Bottom} className="node-handle" />
  </div>;
}
