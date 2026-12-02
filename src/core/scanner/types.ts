export type FrameworkCategory =
  | 'frontend'
  | 'backend'
  | 'database'
  | 'fullstack'
  | 'testing'
  | 'tooling'
  | 'other';

export interface LanguageStat {
  language: string;
  fileCount: number;
  percentage: number;
  linesOfCode: number;
  linePercentage: number;
}

export interface DetectedFramework {
  name: string;
  category: FrameworkCategory;
  packageName: string;
  version: string;
  sourcePackageJson: string;
  dependencyType: 'dependencies' | 'devDependencies' | 'peerDependencies';
}

export interface MongoDbDetection {
  detected: boolean;
  packages: string[];
  modelFiles: string[];
}

export interface ExpressDetection {
  detected: boolean;
  packages: string[];
  routeFiles: string[];
  controllerFiles: string[];
  middlewareFiles: string[];
}

export interface ReactDetection {
  detected: boolean;
  packages: string[];
  componentFiles: string[];
}

export interface NodeJsDetection {
  detected: boolean;
  indicators: string[];
  entryFiles: string[];
  packageJsonPaths: string[];
}

export interface MernStackDetails {
  isMernStack: boolean;
  summary: string;
  mongodb: MongoDbDetection;
  express: ExpressDetection;
  react: ReactDetection;
  nodejs: NodeJsDetection;
}

export interface RepoScanResult {
  rootPath: string;
  scannedAt: string;
  totalFiles: number;
  totalLinesOfCode: number;
  languages: LanguageStat[];
  detectedFrameworks: DetectedFramework[];
  packageJsonFiles: string[];
  mernStack: MernStackDetails;
}
