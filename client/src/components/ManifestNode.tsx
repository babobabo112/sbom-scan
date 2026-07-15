import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

type ManifestNodeType = Node<{ label: string }, "manifest">;

export function ManifestNode({ data }: NodeProps<ManifestNodeType>) {
  return <div className="manifest-node group">
    <div className="node-shine" />
    <div className="relative flex items-center gap-3">
      <span className="manifest-cube"><i /><i /><i /></span>
      <div><p className="text-[9px] font-bold uppercase tracking-[.22em] text-cyan-300/70">Manifest</p><strong className="text-sm text-white">{data.label}</strong></div>
    </div>
    <Handle type="source" position={Position.Bottom} className="!h-2.5 !w-2.5 !border-2 !border-cyan-200 !bg-cyan-500 !shadow-[0_0_12px_#22d3ee]" />
  </div>;
}
