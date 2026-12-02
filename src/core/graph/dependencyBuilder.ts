import * as fs from 'fs/promises';
import * as path from 'path';
import {
  IGNORED_DIRECTORIES,
  resolveLanguage,
  toPosixRelative,
} from '../scanner/repoScanner';
import {
  DependencyGraph,
  GraphEdge,
  GraphNode,
  ImpactAnalysisResult,
  ImportType,
  NodeLayer,
} from './types';

const JS_TS_EXTENSIONS = [
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
];

const JS_TS_EXTENSION_SET = new Set(JS_TS_EXTENSIONS);
const ANALYZABLE_EXTENSION_SET = new Set([...JS_TS_EXTENSIONS, '.py']);
const RESOLVABLE_EXTENSIONS = [...JS_TS_EXTENSIONS, '.json'];
const MAX_SOURCE_BYTES = 1024 * 1024; // 1 MB
const MAX_REPORTED_CYCLES = 200;

interface ParsedImport {
  specifier: string;
  importType: ImportType;
}

interface PathAliasConfig {
  configDir: string; // POSIX relative directory of tsconfig/jsconfig ('.' for root)
  baseUrl?: string; // POSIX relative directory from repo root
  paths: Array<{ pattern: string; targets: string[] }>;
}

interface RawTsConfig {
  compilerOptions?: {
    baseUrl?: string;
    paths?: Record<string, string[]>;
  };
}

const IMPORT_TYPE_PRIORITY: Record<ImportType, number> = {
  'es-import': 3,
  'commonjs-require': 2,
  'dynamic-import': 1,
};

function normalizePosixPath(input: string): string {
  const posix = input.split(path.sep).join('/');
  return posix.startsWith('./') ? posix.slice(2) : posix;
}

/**
 * Classifies a file into an architectural layer based on repository path conventions.
 */
export function classifyFileLayer(relativePath: string): NodeLayer {
  const normalized = normalizePosixPath(relativePath).toLowerCase();

  if (/(^|\/)(shared|common)(\/|$)/.test(normalized)) {
    return 'shared';
  }

  if (
    /(^|\/)(client|frontend|web|ui|webview|components?|pages?|views?|screens?|layouts?|hooks?|contexts?|store)(\/|$)/.test(
      normalized
    ) ||
    normalized.endsWith('.tsx') ||
    normalized.endsWith('.jsx')
  ) {
    return 'frontend';
  }

  if (
    /(^|\/)(server|backend|api|routes?|controllers?|models?|middlewares?|schemas?|repositories|db|database|migrations)(\/|$)/.test(
      normalized
    )
  ) {
    return 'backend';
  }

  if (/(^|\/)(utils?|helpers?|types?|constants?|interfaces?|lib)(\/|$)/.test(normalized)) {
    return 'shared';
  }

  return 'other';
}

/**
 * Strips JavaScript/TypeScript single-line and multi-line comments while preserving string literals.
 */
function stripJsComments(source: string): string {
  let result = '';
  let i = 0;
  const len = source.length;

  while (i < len) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch === '\'' || ch === '"' || ch === '`') {
      const quote = ch;
      result += ch;
      i++;
      while (i < len) {
        const curr = source[i];
        result += curr;
        if (curr === '\\' && i + 1 < len) {
          result += source[i + 1];
          i += 2;
          continue;
        }
        i++;
        if (curr === quote) {
          break;
        }
      }
      continue;
    }

    if (ch === '/' && next === '/') {
      i += 2;
      while (i < len && source[i] !== '\n') {
        i++;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') {
          result += '\n';
        }
        i++;
      }
      i += 2;
      continue;
    }

    result += ch;
    i++;
  }

  return result;
}

function parseJsonc<T>(raw: string): T | null {
  const withoutComments = stripJsComments(raw);
  const withoutTrailingCommas = withoutComments.replace(/,\s*([}\]])/g, '$1');
  try {
    return JSON.parse(withoutTrailingCommas) as T;
  } catch {
    return null;
  }
}

/**
 * Extracts ES imports, CommonJS requires, and dynamic imports from JS/TS source code.
 */
function extractJsTsImports(content: string): ParsedImport[] {
  const stripped = stripJsComments(content);
  const imports: ParsedImport[] = [];

  const esFromRegex =
    /(?:^|[;\n\r{}])\s*(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?)\s+from\s*['"]([^'"]+)['"]/gm;
  for (const match of stripped.matchAll(esFromRegex)) {
    imports.push({ specifier: match[1], importType: 'es-import' });
  }

  const esSideEffectRegex = /(?:^|[;\n\r{}])\s*import\s+['"]([^'"]+)['"]/gm;
  for (const match of stripped.matchAll(esSideEffectRegex)) {
    imports.push({ specifier: match[1], importType: 'es-import' });
  }

  const requireRegex = /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const match of stripped.matchAll(requireRegex)) {
    imports.push({ specifier: match[1], importType: 'commonjs-require' });
  }

  const dynamicImportRegex = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const match of stripped.matchAll(dynamicImportRegex)) {
    imports.push({ specifier: match[1], importType: 'dynamic-import' });
  }

  return imports;
}

/**
 * Extracts Python relative and dotted import specifiers from Python source code.
 */
function extractPythonImports(content: string): string[] {
  const specifiers: string[] = [];
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) {
      continue;
    }

    const fromMatch = /^from\s+(\.+[A-Za-z0-9_.]*|[A-Za-z0-9_.]+)\s+import\s+(.+)$/.exec(line);
    if (fromMatch) {
      const modulePart = fromMatch[1];
      const importedNames = fromMatch[2];
      if (modulePart === '.' || /^\.+$/.test(modulePart)) {
        for (const item of importedNames.split(',')) {
          const cleanName = item.trim().split(/\s+as\s+/)[0].trim();
          if (/^[A-Za-z0-9_]+$/.test(cleanName)) {
            specifiers.push(`${modulePart}${cleanName}`);
          }
        }
      } else {
        specifiers.push(modulePart);
      }
      continue;
    }

    const importMatch = /^import\s+([A-Za-z0-9_.,\s]+)$/.exec(line);
    if (importMatch) {
      for (const item of importMatch[1].split(',')) {
        const cleanMod = item.trim().split(/\s+as\s+/)[0].trim();
        if (cleanMod) {
          specifiers.push(cleanMod);
        }
      }
    }
  }

  return specifiers;
}

function tryResolveCandidate(candidate: string, allRepoFiles: Set<string>): string | null {
  const normalized = path.posix.normalize(candidate).replace(/^\.\//, '');
  if (normalized.startsWith('..')) {
    return null;
  }

  if (allRepoFiles.has(normalized)) {
    return normalized;
  }

  // Handle TypeScript ESM imports referencing .js/.jsx/.mjs/.cjs for .ts/.tsx sources
  const ext = path.posix.extname(normalized);
  if (ext === '.js' || ext === '.jsx' || ext === '.mjs' || ext === '.cjs') {
    const stem = normalized.slice(0, -ext.length);
    const tsCandidates =
      ext === '.jsx'
        ? [`${stem}.tsx`, `${stem}.ts`]
        : ext === '.mjs'
          ? [`${stem}.mts`, `${stem}.ts`]
          : ext === '.cjs'
            ? [`${stem}.cts`, `${stem}.ts`]
            : [`${stem}.ts`, `${stem}.tsx`];
    for (const tsCandidate of tsCandidates) {
      if (allRepoFiles.has(tsCandidate)) {
        return tsCandidate;
      }
    }
  }

  for (const resExt of RESOLVABLE_EXTENSIONS) {
    const withExt = `${normalized}${resExt}`;
    if (allRepoFiles.has(withExt)) {
      return withExt;
    }
  }

  for (const resExt of JS_TS_EXTENSIONS) {
    const indexCandidate = path.posix.join(normalized, `index${resExt}`);
    if (allRepoFiles.has(indexCandidate)) {
      return indexCandidate;
    }
  }

  return null;
}

function matchPathPattern(pattern: string, specifier: string): string | null {
  const starIdx = pattern.indexOf('*');
  if (starIdx === -1) {
    return pattern === specifier ? '' : null;
  }
  const prefix = pattern.slice(0, starIdx);
  const suffix = pattern.slice(starIdx + 1);
  if (!specifier.startsWith(prefix) || !specifier.endsWith(suffix)) {
    return null;
  }
  if (specifier.length < prefix.length + suffix.length) {
    return null;
  }
  return specifier.slice(prefix.length, specifier.length - suffix.length);
}

function findMatchingAliasConfigs(
  sourceFile: string,
  aliasConfigs: PathAliasConfig[]
): PathAliasConfig[] {
  const sourceDir = path.posix.dirname(sourceFile);
  return aliasConfigs
    .filter((cfg) => {
      if (cfg.configDir === '.') {
        return true;
      }
      return sourceDir === cfg.configDir || sourceDir.startsWith(`${cfg.configDir}/`);
    })
    .sort((a, b) => b.configDir.length - a.configDir.length);
}

function resolveJsTsSpecifier(
  sourceFile: string,
  specifier: string,
  allRepoFiles: Set<string>,
  aliasConfigs: PathAliasConfig[]
): string | null {
  if (!specifier || specifier.startsWith('node:')) {
    return null;
  }

  if (specifier.startsWith('./') || specifier.startsWith('../') || specifier === '.' || specifier === '..') {
    const sourceDir = path.posix.dirname(sourceFile);
    const joined = sourceDir === '.' ? specifier : path.posix.join(sourceDir, specifier);
    return tryResolveCandidate(joined, allRepoFiles);
  }

  // Try configured tsconfig/jsconfig path aliases and baseUrl
  const matchingConfigs = findMatchingAliasConfigs(sourceFile, aliasConfigs);
  for (const cfg of matchingConfigs) {
    const anchorDir = cfg.baseUrl ?? cfg.configDir;
    for (const rule of cfg.paths) {
      const wildcardMatch = matchPathPattern(rule.pattern, specifier);
      if (wildcardMatch === null) {
        continue;
      }
      for (const targetPattern of rule.targets) {
        const replaced = targetPattern.replace('*', wildcardMatch);
        const joined = anchorDir === '.' ? replaced : path.posix.join(anchorDir, replaced);
        const resolved = tryResolveCandidate(joined, allRepoFiles);
        if (resolved) {
          return resolved;
        }
      }
    }

    if (cfg.baseUrl) {
      const baseCandidate =
        cfg.baseUrl === '.' ? specifier : path.posix.join(cfg.baseUrl, specifier);
      const resolved = tryResolveCandidate(baseCandidate, allRepoFiles);
      if (resolved) {
        return resolved;
      }
    }
  }

  // Common fallback alias (@/ or ~/) when no tsconfig alias matched
  if (specifier.startsWith('@/') || specifier.startsWith('~/')) {
    const subPath = specifier.slice(2);
    const sourceTopDir = sourceFile.includes('/') ? sourceFile.split('/')[0] : '';
    const fallbackBases = [
      ...(sourceTopDir ? [`${sourceTopDir}/src`, sourceTopDir] : []),
      'src',
      '.',
    ];
    for (const base of fallbackBases) {
      const candidate = base === '.' ? subPath : path.posix.join(base, subPath);
      const resolved = tryResolveCandidate(candidate, allRepoFiles);
      if (resolved) {
        return resolved;
      }
    }
  }

  return null;
}

function resolvePythonSpecifier(
  sourceFile: string,
  specifier: string,
  allRepoFiles: Set<string>
): string | null {
  const sourceDir = path.posix.dirname(sourceFile);

  if (specifier.startsWith('.')) {
    let dotCount = 0;
    while (dotCount < specifier.length && specifier[dotCount] === '.') {
      dotCount++;
    }
    const moduleRemainder = specifier.slice(dotCount);
    let baseDir = sourceDir === '.' ? '' : sourceDir;
    for (let up = 1; up < dotCount; up++) {
      baseDir = baseDir.includes('/') ? path.posix.dirname(baseDir) : '';
    }
    const modulePath = moduleRemainder.replace(/\./g, '/');
    const joined = [baseDir, modulePath].filter(Boolean).join('/');
    if (!joined) {
      return allRepoFiles.has('__init__.py') ? '__init__.py' : null;
    }
    const candidates = [`${joined}.py`, `${joined}/__init__.py`];
    return candidates.find((c) => allRepoFiles.has(c)) ?? null;
  }

  const modulePath = specifier.replace(/\./g, '/');
  const candidates = [`${modulePath}.py`, `${modulePath}/__init__.py`];
  return candidates.find((c) => allRepoFiles.has(c)) ?? null;
}

/**
 * Finds unique simple directed cycles using Tarjan's SCC decomposition and bounded DFS.
 */
function detectCircularDependencies(
  nodeIds: string[],
  adjacency: Map<string, Set<string>>
): string[][] {
  let index = 0;
  const indices = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const sccs: string[][] = [];

  function strongConnect(v: string): void {
    indices.set(v, index);
    lowlink.set(v, index);
    index++;
    stack.push(v);
    onStack.add(v);

    const neighbors = adjacency.get(v);
    if (neighbors) {
      for (const w of neighbors) {
        if (!indices.has(w)) {
          strongConnect(w);
          lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
        } else if (onStack.has(w)) {
          lowlink.set(v, Math.min(lowlink.get(v)!, indices.get(w)!));
        }
      }
    }

    if (lowlink.get(v) === indices.get(v)) {
      const component: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        component.push(w);
      } while (w !== v);
      if (component.length >= 2) {
        sccs.push(component.sort());
      }
    }
  }

  for (const id of nodeIds) {
    if (!indices.has(id)) {
      strongConnect(id);
    }
  }

  const cycles: string[][] = [];
  const seenCycleKeys = new Set<string>();

  for (const component of sccs) {
    const compSet = new Set(component);
    for (let startIdx = 0; startIdx < component.length; startIdx++) {
      if (cycles.length >= MAX_REPORTED_CYCLES) {
        break;
      }
      const startNode = component[startIdx];
      const allowedNodes = new Set(component.slice(startIdx));
      const pathStack: string[] = [startNode];
      const visitedInPath = new Set<string>([startNode]);

      function dfs(current: string): void {
        if (cycles.length >= MAX_REPORTED_CYCLES) {
          return;
        }
        const neighbors = Array.from(adjacency.get(current) ?? []).sort();
        for (const next of neighbors) {
          if (!compSet.has(next) || !allowedNodes.has(next)) {
            continue;
          }
          if (next === startNode) {
            const cycle = [...pathStack, startNode];
            const key = cycle.join('->');
            if (!seenCycleKeys.has(key)) {
              seenCycleKeys.add(key);
              cycles.push(cycle);
            }
          } else if (!visitedInPath.has(next)) {
            visitedInPath.add(next);
            pathStack.push(next);
            dfs(next);
            pathStack.pop();
            visitedInPath.delete(next);
          }
        }
      }

      dfs(startNode);
    }
  }

  return cycles;
}

async function collectWorkspaceFiles(
  rootPath: string,
  currentDir: string,
  allRepoFiles: Set<string>,
  configFiles: string[]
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
      await collectWorkspaceFiles(rootPath, fullPath, allRepoFiles, configFiles);
    } else if (entry.isFile()) {
      const relPath = toPosixRelative(rootPath, fullPath);
      allRepoFiles.add(relPath);
      if (entry.name === 'tsconfig.json' || entry.name === 'jsconfig.json') {
        configFiles.push(relPath);
      }
    }
  }
}

async function loadAliasConfigs(
  rootPath: string,
  configFiles: string[]
): Promise<PathAliasConfig[]> {
  const configs: PathAliasConfig[] = [];

  for (const relConfigPath of configFiles) {
    try {
      const raw = await fs.readFile(path.join(rootPath, relConfigPath), 'utf8');
      const parsed = parseJsonc<RawTsConfig>(raw);
      const compilerOptions = parsed?.compilerOptions;
      if (!compilerOptions) {
        continue;
      }

      const configDir = path.posix.dirname(relConfigPath);
      const rawBaseUrl = compilerOptions.baseUrl;
      let resolvedBaseUrl: string | undefined;
      if (rawBaseUrl) {
        const joined =
          configDir === '.'
            ? path.posix.normalize(rawBaseUrl)
            : path.posix.normalize(path.posix.join(configDir, rawBaseUrl));
        resolvedBaseUrl = joined === '' ? '.' : joined.replace(/^\.\//, '');
      }

      const pathsEntries = Object.entries(compilerOptions.paths ?? {}).map(
        ([pattern, targets]) => ({
          pattern,
          targets: Array.isArray(targets) ? targets : [],
        })
      );

      if (resolvedBaseUrl || pathsEntries.length > 0) {
        configs.push({
          configDir,
          baseUrl: resolvedBaseUrl,
          paths: pathsEntries,
        });
      }
    } catch {
      // Ignore unreadable or invalid tsconfig/jsconfig files.
    }
  }

  return configs;
}

/**
 * Builds a file-level dependency graph for a repository, including layer classification
 * and circular dependency detection.
 */
export async function buildDependencyGraph(rootPath: string): Promise<DependencyGraph> {
  const resolvedRoot = path.resolve(rootPath);
  const rootStat = await fs.stat(resolvedRoot);
  if (!rootStat.isDirectory()) {
    throw new Error(`Graph target is not a directory: ${resolvedRoot}`);
  }

  const allRepoFiles = new Set<string>();
  const configFiles: string[] = [];
  await collectWorkspaceFiles(resolvedRoot, resolvedRoot, allRepoFiles, configFiles);

  const aliasConfigs = await loadAliasConfigs(resolvedRoot, configFiles);

  const analyzableFiles = Array.from(allRepoFiles)
    .filter((relPath) => ANALYZABLE_EXTENSION_SET.has(path.posix.extname(relPath).toLowerCase()))
    .sort();

  const nodeIds = new Set<string>(analyzableFiles);
  const edgeMap = new Map<string, GraphEdge>();

  for (const sourceFile of analyzableFiles) {
    const absPath = path.join(resolvedRoot, sourceFile);
    let content: string;
    try {
      const stats = await fs.stat(absPath);
      if (stats.size > MAX_SOURCE_BYTES) {
        continue;
      }
      content = await fs.readFile(absPath, 'utf8');
    } catch {
      continue;
    }

    const ext = path.posix.extname(sourceFile).toLowerCase();
    const parsedImports: ParsedImport[] = JS_TS_EXTENSION_SET.has(ext)
      ? extractJsTsImports(content)
      : extractPythonImports(content).map((specifier) => ({
          specifier,
          importType: 'es-import' as const,
        }));

    for (const parsedImport of parsedImports) {
      const targetFile = JS_TS_EXTENSION_SET.has(ext)
        ? resolveJsTsSpecifier(sourceFile, parsedImport.specifier, allRepoFiles, aliasConfigs)
        : resolvePythonSpecifier(sourceFile, parsedImport.specifier, allRepoFiles);

      if (!targetFile || targetFile === sourceFile) {
        continue;
      }

      nodeIds.add(targetFile);
      const edgeKey = `${sourceFile}::${targetFile}`;
      const existing = edgeMap.get(edgeKey);
      if (
        !existing ||
        IMPORT_TYPE_PRIORITY[parsedImport.importType] > IMPORT_TYPE_PRIORITY[existing.importType]
      ) {
        edgeMap.set(edgeKey, {
          source: sourceFile,
          target: targetFile,
          importType: parsedImport.importType,
        });
      }
    }
  }

  const edges = Array.from(edgeMap.values()).sort(
    (a, b) => a.source.localeCompare(b.source) || a.target.localeCompare(b.target)
  );

  const incomingCounts = new Map<string, number>();
  const outgoingCounts = new Map<string, number>();
  const adjacency = new Map<string, Set<string>>();

  for (const edge of edges) {
    outgoingCounts.set(edge.source, (outgoingCounts.get(edge.source) ?? 0) + 1);
    incomingCounts.set(edge.target, (incomingCounts.get(edge.target) ?? 0) + 1);
    const targets = adjacency.get(edge.source) ?? new Set<string>();
    targets.add(edge.target);
    adjacency.set(edge.source, targets);
  }

  const sortedNodeIds = Array.from(nodeIds).sort();
  const nodes: GraphNode[] = sortedNodeIds.map((id) => ({
    id,
    label: path.posix.basename(id),
    language: resolveLanguage(id),
    layer: classifyFileLayer(id),
    incomingCount: incomingCounts.get(id) ?? 0,
    outgoingCount: outgoingCounts.get(id) ?? 0,
  }));

  const circularDependencies = detectCircularDependencies(sortedNodeIds, adjacency);

  return {
    nodes,
    edges,
    circularDependencies,
  };
}

/**
 * Traverses reverse dependency edges via BFS from targetFilePath to compute direct dependents,
 * transitive (indirect) dependents, and a 0-100 impact score representing the percentage of
 * other files in the graph affected by a change to targetFilePath.
 */
export function analyzeFileImpact(
  graph: DependencyGraph,
  targetFilePath: string
): ImpactAnalysisResult {
  const normalizedTarget = normalizePosixPath(targetFilePath);
  const reverseAdjacency = new Map<string, Set<string>>();

  for (const edge of graph.edges) {
    const dependents = reverseAdjacency.get(edge.target) ?? new Set<string>();
    dependents.add(edge.source);
    reverseAdjacency.set(edge.target, dependents);
  }

  const directSet = new Set<string>(reverseAdjacency.get(normalizedTarget) ?? []);
  directSet.delete(normalizedTarget);

  const visited = new Set<string>([normalizedTarget, ...directSet]);
  const queue: string[] = Array.from(directSet);
  const transitiveSet = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    const nextDependents = reverseAdjacency.get(current);
    if (!nextDependents) {
      continue;
    }

    for (const dependent of nextDependents) {
      if (!visited.has(dependent)) {
        visited.add(dependent);
        transitiveSet.add(dependent);
        queue.push(dependent);
      }
    }
  }

  const directDependents = Array.from(directSet).sort();
  const transitiveDependents = Array.from(transitiveSet).sort();
  const totalAffected = directDependents.length + transitiveDependents.length;
  const otherNodesCount = Math.max(0, graph.nodes.length - 1);
  const impactScore =
    otherNodesCount === 0 || totalAffected === 0
      ? 0
      : Math.min(100, Math.round((totalAffected / otherNodesCount) * 10000) / 100);

  return {
    targetFile: normalizedTarget,
    directDependents,
    transitiveDependents,
    impactScore,
  };
}
