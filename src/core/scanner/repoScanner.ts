import * as fs from 'fs/promises';
import * as path from 'path';
import {
  DetectedFramework,
  ExpressDetection,
  FrameworkCategory,
  LanguageStat,
  MernStackDetails,
  MongoDbDetection,
  NodeJsDetection,
  ReactDetection,
  RepoScanResult,
} from './types';

export const IGNORED_DIRECTORIES = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  'out',
]);

const EXTENSION_LANGUAGE_MAP: Record<string, string> = {
  '.ts': 'TypeScript',
  '.tsx': 'TypeScript (React)',
  '.mts': 'TypeScript',
  '.cts': 'TypeScript',
  '.js': 'JavaScript',
  '.jsx': 'JavaScript (React)',
  '.mjs': 'JavaScript',
  '.cjs': 'JavaScript',
  '.json': 'JSON',
  '.jsonc': 'JSON',
  '.html': 'HTML',
  '.htm': 'HTML',
  '.css': 'CSS',
  '.scss': 'SCSS',
  '.sass': 'Sass',
  '.less': 'Less',
  '.py': 'Python',
  '.java': 'Java',
  '.go': 'Go',
  '.rs': 'Rust',
  '.rb': 'Ruby',
  '.php': 'PHP',
  '.cs': 'C#',
  '.cpp': 'C++',
  '.cc': 'C++',
  '.cxx': 'C++',
  '.c': 'C',
  '.h': 'C/C++ Header',
  '.hpp': 'C++ Header',
  '.md': 'Markdown',
  '.mdx': 'MDX',
  '.yml': 'YAML',
  '.yaml': 'YAML',
  '.xml': 'XML',
  '.sql': 'SQL',
  '.sh': 'Shell',
  '.bash': 'Shell',
  '.zsh': 'Shell',
  '.ps1': 'PowerShell',
  '.vue': 'Vue',
  '.svelte': 'Svelte',
  '.graphql': 'GraphQL',
  '.gql': 'GraphQL',
  '.prisma': 'Prisma',
  '.env': 'Environment Config',
};

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.bmp',
  '.svgz',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.otf',
  '.pdf',
  '.zip',
  '.tar',
  '.gz',
  '.7z',
  '.rar',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.bin',
  '.dat',
  '.mp3',
  '.mp4',
  '.wav',
  '.mov',
  '.avi',
  '.vsix',
  '.lockb',
]);

const SOURCE_CODE_EXTENSIONS = new Set([
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
]);

interface FrameworkRule {
  name: string;
  category: FrameworkCategory;
}

const KNOWN_FRAMEWORKS: Record<string, FrameworkRule> = {
  react: { name: 'React', category: 'frontend' },
  'react-dom': { name: 'React DOM', category: 'frontend' },
  'react-router-dom': { name: 'React Router', category: 'frontend' },
  'react-scripts': { name: 'Create React App', category: 'tooling' },
  next: { name: 'Next.js', category: 'fullstack' },
  vite: { name: 'Vite', category: 'tooling' },
  '@vitejs/plugin-react': { name: 'Vite React Plugin', category: 'tooling' },
  '@reduxjs/toolkit': { name: 'Redux Toolkit', category: 'frontend' },
  redux: { name: 'Redux', category: 'frontend' },
  zustand: { name: 'Zustand', category: 'frontend' },
  tailwindcss: { name: 'Tailwind CSS', category: 'frontend' },
  '@mui/material': { name: 'Material UI', category: 'frontend' },
  axios: { name: 'Axios', category: 'other' },
  vue: { name: 'Vue.js', category: 'frontend' },
  '@angular/core': { name: 'Angular', category: 'frontend' },
  svelte: { name: 'Svelte', category: 'frontend' },
  express: { name: 'Express', category: 'backend' },
  '@nestjs/core': { name: 'NestJS', category: 'backend' },
  fastify: { name: 'Fastify', category: 'backend' },
  koa: { name: 'Koa', category: 'backend' },
  cors: { name: 'CORS Middleware', category: 'backend' },
  helmet: { name: 'Helmet', category: 'backend' },
  morgan: { name: 'Morgan', category: 'backend' },
  'express-validator': { name: 'Express Validator', category: 'backend' },
  jsonwebtoken: { name: 'JSON Web Token', category: 'backend' },
  bcryptjs: { name: 'bcryptjs', category: 'backend' },
  bcrypt: { name: 'bcrypt', category: 'backend' },
  dotenv: { name: 'dotenv', category: 'tooling' },
  nodemon: { name: 'Nodemon', category: 'tooling' },
  mongoose: { name: 'Mongoose', category: 'database' },
  mongodb: { name: 'MongoDB Driver', category: 'database' },
  '@typegoose/typegoose': { name: 'Typegoose', category: 'database' },
  prisma: { name: 'Prisma', category: 'database' },
  '@prisma/client': { name: 'Prisma Client', category: 'database' },
  sequelize: { name: 'Sequelize', category: 'database' },
  typeorm: { name: 'TypeORM', category: 'database' },
  typescript: { name: 'TypeScript', category: 'tooling' },
  'ts-node': { name: 'ts-node', category: 'tooling' },
  jest: { name: 'Jest', category: 'testing' },
  vitest: { name: 'Vitest', category: 'testing' },
  mocha: { name: 'Mocha', category: 'testing' },
  '@testing-library/react': { name: 'React Testing Library', category: 'testing' },
};

const MONGODB_PACKAGES = new Set([
  'mongoose',
  'mongodb',
  '@typegoose/typegoose',
  'connect-mongo',
]);

const EXPRESS_PACKAGES = new Set([
  'express',
  'express-validator',
  'express-rate-limit',
  'express-session',
  'express-async-handler',
]);

const REACT_PACKAGES = new Set([
  'react',
  'react-dom',
  'react-router-dom',
  'react-scripts',
  'next',
  '@vitejs/plugin-react',
]);

const NODE_SERVER_PACKAGES = new Set([
  'express',
  'mongoose',
  'mongodb',
  'fastify',
  'koa',
  '@nestjs/core',
  'nodemon',
  'dotenv',
  'cors',
  'helmet',
  'morgan',
  'ts-node',
]);

const MAX_INSPECTABLE_FILE_BYTES = 1024 * 1024; // 1 MB

interface RawPackageJson {
  name?: string;
  engines?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

interface MutableScanState {
  totalFiles: number;
  totalLinesOfCode: number;
  languageCounts: Map<string, { fileCount: number; linesOfCode: number }>;
  packageJsonFiles: string[];
  detectedFrameworks: DetectedFramework[];
  mongoPackages: Set<string>;
  mongoModelFiles: Set<string>;
  expressPackages: Set<string>;
  expressRouteFiles: Set<string>;
  expressControllerFiles: Set<string>;
  expressMiddlewareFiles: Set<string>;
  reactPackages: Set<string>;
  reactComponentFiles: Set<string>;
  nodeIndicators: Set<string>;
  nodeEntryFiles: Set<string>;
  nodePackageJsonPaths: Set<string>;
}

export function toPosixRelative(rootPath: string, targetPath: string): string {
  const rel = path.relative(rootPath, targetPath);
  return rel === '' ? '.' : rel.split(path.sep).join('/');
}

function roundPercentage(part: number, total: number): number {
  if (total === 0) {
    return 0;
  }
  return Math.round((part / total) * 10000) / 100;
}

export function resolveLanguage(filePath: string): string {
  const baseName = path.basename(filePath).toLowerCase();
  if (baseName === 'dockerfile' || baseName.startsWith('dockerfile.')) {
    return 'Dockerfile';
  }
  const ext = path.extname(baseName);
  if (!ext) {
    return 'Other';
  }
  return EXTENSION_LANGUAGE_MAP[ext] ?? `Other (${ext})`;
}

function isBinaryContent(buffer: Buffer): boolean {
  const sampleLength = Math.min(buffer.length, 4096);
  for (let i = 0; i < sampleLength; i++) {
    if (buffer[i] === 0) {
      return true;
    }
  }
  return false;
}

function countLines(text: string): number {
  if (text.length === 0) {
    return 0;
  }
  let lines = 1;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      lines++;
    }
  }
  if (text.endsWith('\n')) {
    lines--;
  }
  return lines;
}

function addUniquePackage(target: Set<string>, pkgName: string): void {
  target.add(pkgName);
}

function inspectPackageJson(
  relativePkgPath: string,
  rawContent: string,
  state: MutableScanState
): void {
  let parsed: RawPackageJson;
  try {
    parsed = JSON.parse(rawContent) as RawPackageJson;
  } catch {
    return;
  }

  state.packageJsonFiles.push(relativePkgPath);

  if (parsed.engines?.node) {
    state.nodeIndicators.add(`engines.node (${parsed.engines.node}) in ${relativePkgPath}`);
    state.nodePackageJsonPaths.add(relativePkgPath);
  }

  const dependencySections: Array<{
    type: DetectedFramework['dependencyType'];
    deps?: Record<string, string>;
  }> = [
    { type: 'dependencies', deps: parsed.dependencies },
    { type: 'devDependencies', deps: parsed.devDependencies },
    { type: 'peerDependencies', deps: parsed.peerDependencies },
  ];

  for (const section of dependencySections) {
    if (!section.deps || typeof section.deps !== 'object') {
      continue;
    }

    for (const [pkgName, version] of Object.entries(section.deps)) {
      const rule = KNOWN_FRAMEWORKS[pkgName];
      if (rule) {
        state.detectedFrameworks.push({
          name: rule.name,
          category: rule.category,
          packageName: pkgName,
          version: String(version),
          sourcePackageJson: relativePkgPath,
          dependencyType: section.type,
        });
      }

      if (MONGODB_PACKAGES.has(pkgName)) {
        addUniquePackage(state.mongoPackages, pkgName);
      }
      if (EXPRESS_PACKAGES.has(pkgName)) {
        addUniquePackage(state.expressPackages, pkgName);
      }
      if (REACT_PACKAGES.has(pkgName)) {
        addUniquePackage(state.reactPackages, pkgName);
      }
      if (NODE_SERVER_PACKAGES.has(pkgName)) {
        state.nodeIndicators.add(`dependency "${pkgName}" in ${relativePkgPath}`);
        state.nodePackageJsonPaths.add(relativePkgPath);
      }
    }
  }
}

function inspectSourceForMernPatterns(
  relativePath: string,
  ext: string,
  content: string,
  state: MutableScanState
): void {
  const normalizedPath = relativePath.toLowerCase();
  const baseName = path.posix.basename(normalizedPath);

  // MongoDB / Mongoose models
  const isModelPath =
    /(^|\/)(models?|schemas?)\//.test(normalizedPath) ||
    /\.model\.(js|ts|mjs|cjs)$/.test(normalizedPath) ||
    /\.schema\.(js|ts|mjs|cjs)$/.test(normalizedPath);
  const hasMongoosePattern =
    /mongoose\.(Schema|model)\b/.test(content) ||
    /\bnew\s+Schema\s*\(/.test(content) ||
    /@Schema\s*\(/.test(content);

  if (hasMongoosePattern || (isModelPath && /Schema|mongoose|mongodb/i.test(content))) {
    state.mongoModelFiles.add(relativePath);
  }

  // Express routes, controllers, middleware
  const isRoutePath =
    /(^|\/)routes?\//.test(normalizedPath) ||
    /\.routes?\.(js|ts|mjs|cjs)$/.test(normalizedPath);
  const hasExpressRouterPattern =
    /express\.Router\s*\(/.test(content) ||
    /\b(router|app)\.(get|post|put|patch|delete|use)\s*\(/.test(content);

  if (isRoutePath || hasExpressRouterPattern) {
    state.expressRouteFiles.add(relativePath);
  }

  const isControllerPath =
    /(^|\/)controllers?\//.test(normalizedPath) ||
    /\.controllers?\.(js|ts|mjs|cjs)$/.test(normalizedPath);
  if (isControllerPath) {
    state.expressControllerFiles.add(relativePath);
  }

  const isMiddlewarePath =
    /(^|\/)middlewares?\//.test(normalizedPath) ||
    /\.middlewares?\.(js|ts|mjs|cjs)$/.test(normalizedPath);
  if (isMiddlewarePath) {
    state.expressMiddlewareFiles.add(relativePath);
  }

  // React components
  const isReactExtension = ext === '.jsx' || ext === '.tsx';
  const isReactFolder = /(^|\/)(components?|pages?|views?|screens?|layouts?|hooks?)\//.test(
    normalizedPath
  );
  const importsReact =
    /from\s+['"]react['"]/.test(content) ||
    /require\s*\(\s*['"]react['"]\s*\)/.test(content) ||
    /\bReact\.(FC|Component|createElement)\b/.test(content);

  if (isReactExtension || importsReact || (isReactFolder && /return\s*\(\s*</.test(content))) {
    state.reactComponentFiles.add(relativePath);
  }

  // Node.js server entry points
  const isCandidateEntry = /^(server|app|index|main)\.(js|ts|mjs|cjs)$/.test(baseName);
  const hasNodeServerPattern =
    /\bapp\.listen\s*\(/.test(content) ||
    /\bhttp\.createServer\s*\(/.test(content) ||
    /\bmongoose\.connect\s*\(/.test(content) ||
    /\bexpress\s*\(\s*\)/.test(content);

  if (hasNodeServerPattern || (isCandidateEntry && /\bprocess\.env\b/.test(content))) {
    state.nodeEntryFiles.add(relativePath);
    state.nodeIndicators.add(`server pattern in ${relativePath}`);
  }
}

async function processFile(
  rootPath: string,
  filePath: string,
  state: MutableScanState
): Promise<void> {
  const relativePath = toPosixRelative(rootPath, filePath);
  const baseName = path.basename(filePath);
  const ext = path.extname(baseName).toLowerCase();
  const language = resolveLanguage(filePath);

  state.totalFiles++;
  const currentStat = state.languageCounts.get(language) ?? {
    fileCount: 0,
    linesOfCode: 0,
  };

  let lineCount = 0;
  let textContent: string | null = null;

  if (!BINARY_EXTENSIONS.has(ext)) {
    try {
      const stats = await fs.stat(filePath);
      if (stats.size <= MAX_INSPECTABLE_FILE_BYTES) {
        const buffer = await fs.readFile(filePath);
        if (!isBinaryContent(buffer)) {
          textContent = buffer.toString('utf8');
          lineCount = countLines(textContent);
        }
      }
    } catch {
      // Skip unreadable files without failing the entire repository scan.
    }
  }

  currentStat.fileCount += 1;
  currentStat.linesOfCode += lineCount;
  state.languageCounts.set(language, currentStat);
  state.totalLinesOfCode += lineCount;

  if (textContent === null) {
    return;
  }

  if (baseName === 'package.json') {
    inspectPackageJson(relativePath, textContent, state);
  } else if (SOURCE_CODE_EXTENSIONS.has(ext)) {
    inspectSourceForMernPatterns(relativePath, ext, textContent, state);
  }
}

async function walkDirectory(
  rootPath: string,
  currentDir: string,
  state: MutableScanState
): Promise<void> {
  let entries;
  try {
    entries = await fs.readdir(currentDir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.isSymbolicLink()) {
      continue;
    }

    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRECTORIES.has(entry.name)) {
        continue;
      }
      await walkDirectory(rootPath, fullPath, state);
    } else if (entry.isFile()) {
      await processFile(rootPath, fullPath, state);
    }
  }
}

function buildMernStackDetails(state: MutableScanState): MernStackDetails {
  const mongodb: MongoDbDetection = {
    detected: state.mongoPackages.size > 0 || state.mongoModelFiles.size > 0,
    packages: Array.from(state.mongoPackages).sort(),
    modelFiles: Array.from(state.mongoModelFiles).sort(),
  };

  const express: ExpressDetection = {
    detected:
      state.expressPackages.size > 0 ||
      state.expressRouteFiles.size > 0 ||
      state.expressControllerFiles.size > 0,
    packages: Array.from(state.expressPackages).sort(),
    routeFiles: Array.from(state.expressRouteFiles).sort(),
    controllerFiles: Array.from(state.expressControllerFiles).sort(),
    middlewareFiles: Array.from(state.expressMiddlewareFiles).sort(),
  };

  const react: ReactDetection = {
    detected: state.reactPackages.size > 0 || state.reactComponentFiles.size > 0,
    packages: Array.from(state.reactPackages).sort(),
    componentFiles: Array.from(state.reactComponentFiles).sort(),
  };

  const nodejs: NodeJsDetection = {
    detected: state.nodeIndicators.size > 0 || state.nodeEntryFiles.size > 0,
    indicators: Array.from(state.nodeIndicators).sort(),
    entryFiles: Array.from(state.nodeEntryFiles).sort(),
    packageJsonPaths: Array.from(state.nodePackageJsonPaths).sort(),
  };

  const detectedParts: string[] = [];
  if (mongodb.detected) {
    detectedParts.push('MongoDB/Mongoose');
  }
  if (express.detected) {
    detectedParts.push('Express');
  }
  if (react.detected) {
    detectedParts.push('React');
  }
  if (nodejs.detected) {
    detectedParts.push('Node.js');
  }

  const isMernStack =
    mongodb.detected && express.detected && react.detected && nodejs.detected;

  let summary: string;
  if (isMernStack) {
    summary = 'Full MERN stack detected (MongoDB/Mongoose, Express, React, Node.js)';
  } else if (detectedParts.length > 0) {
    summary = `Partial MERN components detected: ${detectedParts.join(', ')}`;
  } else {
    summary = 'No MERN stack components detected';
  }

  return {
    isMernStack,
    summary,
    mongodb,
    express,
    react,
    nodejs,
  };
}

/**
 * Recursively scans a repository root directory to collect file counts, line counts,
 * language breakdowns, detected frameworks from package.json files, and MERN stack details.
 */
export async function scanRepository(rootPath: string): Promise<RepoScanResult> {
  const resolvedRoot = path.resolve(rootPath);
  const rootStat = await fs.stat(resolvedRoot);
  if (!rootStat.isDirectory()) {
    throw new Error(`Scan target is not a directory: ${resolvedRoot}`);
  }

  const state: MutableScanState = {
    totalFiles: 0,
    totalLinesOfCode: 0,
    languageCounts: new Map(),
    packageJsonFiles: [],
    detectedFrameworks: [],
    mongoPackages: new Set(),
    mongoModelFiles: new Set(),
    expressPackages: new Set(),
    expressRouteFiles: new Set(),
    expressControllerFiles: new Set(),
    expressMiddlewareFiles: new Set(),
    reactPackages: new Set(),
    reactComponentFiles: new Set(),
    nodeIndicators: new Set(),
    nodeEntryFiles: new Set(),
    nodePackageJsonPaths: new Set(),
  };

  await walkDirectory(resolvedRoot, resolvedRoot, state);

  const languages: LanguageStat[] = Array.from(state.languageCounts.entries())
    .map(([language, counts]) => ({
      language,
      fileCount: counts.fileCount,
      percentage: roundPercentage(counts.fileCount, state.totalFiles),
      linesOfCode: counts.linesOfCode,
      linePercentage: roundPercentage(counts.linesOfCode, state.totalLinesOfCode),
    }))
    .sort((a, b) => b.fileCount - a.fileCount || b.linesOfCode - a.linesOfCode);

  state.packageJsonFiles.sort();
  state.detectedFrameworks.sort(
    (a, b) =>
      a.sourcePackageJson.localeCompare(b.sourcePackageJson) ||
      a.name.localeCompare(b.name)
  );

  return {
    rootPath: resolvedRoot,
    scannedAt: new Date().toISOString(),
    totalFiles: state.totalFiles,
    totalLinesOfCode: state.totalLinesOfCode,
    languages,
    detectedFrameworks: state.detectedFrameworks,
    packageJsonFiles: state.packageJsonFiles,
    mernStack: buildMernStackDetails(state),
  };
}
