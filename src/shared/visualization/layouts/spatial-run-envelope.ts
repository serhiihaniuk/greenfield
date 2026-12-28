import { createContext, useContext } from "react"
import type { Frame } from "@/domains/projection/types"
import type {
  CallTreePrimitiveFrameState,
  GraphPrimitiveFrameState,
  TreePrimitiveFrameState,
} from "@/entities/visualization/primitives"
import { buildGraphSpacing, type GraphSpacing } from "./spatial-fit"

export type TreeGeometryNode = {
  id: string
  parentId?: string
  depth?: number
  childSide?: "left" | "right"
}

type SpatialEnvelope =
  | { kind: "tree" | "call-tree"; nodes: TreeGeometryNode[] }
  | { kind: "graph"; spacing: GraphSpacing }
export type SpatialRunEnvelope = ReadonlyMap<string, SpatialEnvelope>

export const SpatialRunContext = createContext<SpatialRunEnvelope>(new Map())

export function useSpatialRunEnvelope(id: string) {
  return useContext(SpatialRunContext).get(id)
}

/** A verified run determines the camera's physical capacity once. Store only
 * topology/label dimensions, never execution values, future status or labels.
 * Renderers must draw the current primitive's nodes and edges exclusively. */
export function buildSpatialRunEnvelope(
  frames: readonly Frame[]
): SpatialRunEnvelope {
  const trees = new Map<
    string,
    {
      kind: "tree" | "call-tree"
      nodes: Map<string, TreeGeometryNode>
    }
  >()
  const graphs = new Map<string, GraphPrimitiveFrameState["data"]["nodes"][]>()
  for (const frame of frames)
    for (const primitive of frame.primitives) {
      if (primitive.kind === "graph") {
        const variants = graphs.get(primitive.id) ?? []
        variants.push((primitive as GraphPrimitiveFrameState).data.nodes)
        graphs.set(primitive.id, variants)
      } else if (primitive.kind === "tree" || primitive.kind === "call-tree") {
        const tree = primitive as
          | TreePrimitiveFrameState
          | CallTreePrimitiveFrameState
        const entry = trees.get(primitive.id) ?? {
          kind: primitive.kind,
          nodes: new Map<string, TreeGeometryNode>(),
        }
        for (const node of tree.data.nodes) {
          if (entry.nodes.has(node.id)) continue
          const { id, parentId, depth } = node
          entry.nodes.set(id, {
            id,
            parentId,
            depth,
            ...("childSide" in node ? { childSide: node.childSide } : {}),
          })
        }
        trees.set(primitive.id, entry)
      }
    }
  const envelope = new Map<string, SpatialEnvelope>()
  for (const [id, tree] of trees)
    envelope.set(id, { kind: tree.kind, nodes: [...tree.nodes.values()] })
  for (const [id, variants] of graphs)
    envelope.set(id, { kind: "graph", spacing: buildGraphSpacing(variants) })
  return envelope
}
