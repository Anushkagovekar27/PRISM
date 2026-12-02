import * as vscode from 'vscode';
import { buildDependencyGraph } from './core/graph/dependencyBuilder';
import { DependencyGraph } from './core/graph/types';
import { scanRepository } from './core/scanner/repoScanner';
import { PrismPanel } from './webview/prismPanel';

/**
 * Resolves the target workspace folder for PRISM commands.
 */
function getTargetWorkspaceFolder(): vscode.WorkspaceFolder | undefined {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    return undefined;
  }

  const activeEditor = vscode.window.activeTextEditor;
  if (activeEditor) {
    const activeFolder = vscode.workspace.getWorkspaceFolder(activeEditor.document.uri);
    if (activeFolder) {
      return activeFolder;
    }
  }

  return folders[0];
}

/**
 * Registers a PRISM command that runs an async workspace operation with progress UI
 * and standardized output-channel error reporting.
 */
function registerWorkspaceCommand<T>(
  commandId: string,
  progressTitle: string,
  outputChannel: vscode.OutputChannel,
  action: (rootPath: string) => Promise<T>,
  onSuccess: (result: T, rootPath: string) => void
): vscode.Disposable {
  return vscode.commands.registerCommand(commandId, async () => {
    const workspaceFolder = getTargetWorkspaceFolder();
    if (!workspaceFolder) {
      const message = 'PRISM: No workspace folder is currently open.';
      outputChannel.appendLine(message);
      outputChannel.show(true);
      void vscode.window.showWarningMessage(message);
      return;
    }

    const rootPath = workspaceFolder.uri.fsPath;
    outputChannel.clear();
    outputChannel.show(true);

    try {
      const result = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: progressTitle,
          cancellable: false,
        },
        async () => action(rootPath)
      );

      onSuccess(result, rootPath);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      outputChannel.appendLine(`${commandId} failed: ${errorMessage}`);
      void vscode.window.showErrorMessage(`PRISM command failed: ${errorMessage}`);
    }
  });
}

function formatGraphSummary(graph: DependencyGraph, rootPath: string): string {
  const topDependedOn = [...graph.nodes]
    .filter((node) => node.incomingCount > 0)
    .sort((a, b) => b.incomingCount - a.incomingCount || a.id.localeCompare(b.id))
    .slice(0, 10)
    .map((node) => ({
      file: node.id,
      layer: node.layer,
      incomingCount: node.incomingCount,
      outgoingCount: node.outgoingCount,
    }));

  const layerCounts = graph.nodes.reduce<Record<string, number>>((acc, node) => {
    acc[node.layer] = (acc[node.layer] ?? 0) + 1;
    return acc;
  }, {});

  const summary = {
    rootPath,
    nodeCount: graph.nodes.length,
    edgeCount: graph.edges.length,
    layerBreakdown: layerCounts,
    topMostDependedOnFiles: topDependedOn,
    circularDependencyCount: graph.circularDependencies.length,
    circularDependencies: graph.circularDependencies,
  };

  return JSON.stringify(summary, null, 2);
}

/**
 * Extension activation entrypoint. Registers PRISM commands and output channel.
 */
export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel('PRISM');
  context.subscriptions.push(outputChannel);

  const scanRepoCommand = registerWorkspaceCommand(
    'prism.scanRepo',
    'PRISM: Scanning repository...',
    outputChannel,
    async (rootPath) => {
      outputChannel.appendLine(`Scanning repository: ${rootPath}`);
      return scanRepository(rootPath);
    },
    (result) => {
      outputChannel.appendLine(JSON.stringify(result, null, 2));
      void vscode.window.showInformationMessage(
        `PRISM: Scanned ${result.totalFiles} files (${result.totalLinesOfCode} lines).`
      );
    }
  );

  const buildGraphCommand = registerWorkspaceCommand(
    'prism.buildGraph',
    'PRISM: Building dependency graph...',
    outputChannel,
    async (rootPath) => {
      outputChannel.appendLine(`Building dependency graph: ${rootPath}`);
      return buildDependencyGraph(rootPath);
    },
    (graph, rootPath) => {
      outputChannel.appendLine(formatGraphSummary(graph, rootPath));
      void vscode.window.showInformationMessage(
        `PRISM: Graph built (${graph.nodes.length} nodes, ${graph.edges.length} edges, ${graph.circularDependencies.length} circular).`
      );
    }
  );

  const openVisualizerCommand = vscode.commands.registerCommand(
    'prism.openVisualizer',
    () => {
      PrismPanel.createOrShow(getTargetWorkspaceFolder, outputChannel);
    }
  );

  context.subscriptions.push(scanRepoCommand, buildGraphCommand, openVisualizerCommand);
}

/**
 * Extension deactivation cleanup hook.
 */
export function deactivate(): void {
  // Disposables registered in context.subscriptions are cleaned up automatically.
}
