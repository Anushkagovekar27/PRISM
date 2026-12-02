import { DependencyGraph, ImpactAnalysisResult } from '../core/graph/types';
import { RepoScanResult } from '../core/scanner/types';

export interface IntelligenceDataPayload {
  workspaceName: string;
  scan: RepoScanResult;
  graph: DependencyGraph;
}

export type ExtensionToWebviewMessage =
  | {
      type: 'intelligenceData';
      payload: IntelligenceDataPayload;
    }
  | {
      type: 'impactResult';
      payload: ImpactAnalysisResult;
    }
  | {
      type: 'loading';
      payload: {
        isLoading: boolean;
        message?: string;
      };
    }
  | {
      type: 'error';
      payload: {
        message: string;
      };
    };

export type WebviewToExtensionMessage =
  | { type: 'ready' }
  | { type: 'refresh' }
  | { type: 'analyzeImpact'; payload: { targetFile: string } }
  | { type: 'openFile'; payload: { relativePath: string } };
