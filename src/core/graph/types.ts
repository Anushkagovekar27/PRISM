export type NodeLayer = 'frontend' | 'backend' | 'shared' | 'other';

export type ImportType = 'es-import' | 'commonjs-require' | 'dynamic-import';

export interface GraphNode {
  id: string;
  label: string;
  language: string;
  layer: NodeLayer;
  incomingCount: number;
  outgoingCount: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  importType: ImportType;
}

export interface DependencyGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  circularDependencies: string[][];
}

export interface ImpactAnalysisResult {
  targetFile: string;
  directDependents: string[];
  transitiveDependents: string[];
  impactScore: number;
}
