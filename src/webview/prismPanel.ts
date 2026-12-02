import * as crypto from 'crypto';
import * as path from 'path';
import * as vscode from 'vscode';
import {
  analyzeFileImpact,
  buildDependencyGraph,
} from '../core/graph/dependencyBuilder';
import { DependencyGraph } from '../core/graph/types';
import { scanRepository } from '../core/scanner/repoScanner';
import { buildWebviewHtml } from './htmlTemplate';
import {
  ExtensionToWebviewMessage,
  WebviewToExtensionMessage,
} from './messages';

/**
 * Manages the singleton "PRISM Intelligence View" WebviewPanel lifecycle and messaging.
 */
export class PrismPanel {
  public static readonly viewType = 'prism.intelligenceView';
  private static currentPanel: PrismPanel | undefined;

  private readonly panel: vscode.WebviewPanel;
  private readonly getWorkspaceFolder: () => vscode.WorkspaceFolder | undefined;
  private readonly outputChannel?: vscode.OutputChannel;
  private readonly disposables: vscode.Disposable[] = [];

  private currentGraph: DependencyGraph | undefined;
  private currentRootPath: string | undefined;
  private isRefreshing = false;

  private constructor(
    panel: vscode.WebviewPanel,
    getWorkspaceFolder: () => vscode.WorkspaceFolder | undefined,
    outputChannel?: vscode.OutputChannel
  ) {
    this.panel = panel;
    this.getWorkspaceFolder = getWorkspaceFolder;
    this.outputChannel = outputChannel;

    const nonce = crypto.randomBytes(16).toString('hex');
    this.panel.webview.html = buildWebviewHtml(nonce, this.panel.webview.cspSource);

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);

    this.panel.webview.onDidReceiveMessage(
      (message: WebviewToExtensionMessage) => {
        void this.handleMessage(message);
      },
      null,
      this.disposables
    );
  }

  /**
   * Opens the PRISM Intelligence View panel or reveals it if already open.
   */
  public static createOrShow(
    getWorkspaceFolder: () => vscode.WorkspaceFolder | undefined,
    outputChannel?: vscode.OutputChannel
  ): PrismPanel {
    const column = vscode.window.activeTextEditor?.viewColumn ?? vscode.ViewColumn.One;

    if (PrismPanel.currentPanel) {
      PrismPanel.currentPanel.panel.reveal(column);
      return PrismPanel.currentPanel;
    }

    const panel = vscode.window.createWebviewPanel(
      PrismPanel.viewType,
      'PRISM Intelligence View',
      column,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [],
      }
    );

    PrismPanel.currentPanel = new PrismPanel(panel, getWorkspaceFolder, outputChannel);
    return PrismPanel.currentPanel;
  }

  /**
   * Runs both repository scanning and dependency graph construction and posts results to the webview.
   */
  public async refreshData(): Promise<void> {
    if (this.isRefreshing) {
      return;
    }

    const folder = this.getWorkspaceFolder();
    if (!folder) {
      this.postMessage({
        type: 'error',
        payload: { message: 'No workspace folder is currently open in VS Code.' },
      });
      return;
    }

    this.isRefreshing = true;
    this.currentRootPath = folder.uri.fsPath;
    this.postMessage({
      type: 'loading',
      payload: {
        isLoading: true,
        message: `Scanning ${folder.name} and building dependency graph...`,
      },
    });

    try {
      const [scan, graph] = await Promise.all([
        scanRepository(this.currentRootPath),
        buildDependencyGraph(this.currentRootPath),
      ]);

      this.currentGraph = graph;
      this.postMessage({
        type: 'intelligenceData',
        payload: {
          workspaceName: folder.name,
          scan,
          graph,
        },
      });

      this.outputChannel?.appendLine(
        `[PRISM UI] Refreshed "${folder.name}": ${scan.totalFiles} files, ${graph.nodes.length} graph nodes, ${graph.edges.length} edges.`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.outputChannel?.appendLine(`[PRISM UI] Refresh failed: ${message}`);
      this.postMessage({
        type: 'error',
        payload: { message: `Failed to analyze workspace: ${message}` },
      });
    } finally {
      this.isRefreshing = false;
      this.postMessage({
        type: 'loading',
        payload: { isLoading: false },
      });
    }
  }

  private async handleMessage(message: WebviewToExtensionMessage): Promise<void> {
    switch (message.type) {
      case 'ready':
      case 'refresh':
        await this.refreshData();
        break;

      case 'analyzeImpact': {
        if (!this.currentGraph) {
          return;
        }
        const impact = analyzeFileImpact(this.currentGraph, message.payload.targetFile);
        this.postMessage({
          type: 'impactResult',
          payload: impact,
        });
        break;
      }

      case 'openFile': {
        await this.openWorkspaceFile(message.payload.relativePath);
        break;
      }
    }
  }

  private async openWorkspaceFile(relativePath: string): Promise<void> {
    if (!this.currentRootPath) {
      return;
    }

    const resolvedRoot = path.resolve(this.currentRootPath);
    const resolvedTarget = path.resolve(resolvedRoot, relativePath);
    const relCheck = path.relative(resolvedRoot, resolvedTarget);
    if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
      return;
    }

    try {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(resolvedTarget));
      await vscode.window.showTextDocument(doc, vscode.ViewColumn.Beside);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      void vscode.window.showErrorMessage(`PRISM: Unable to open ${relativePath}: ${msg}`);
    }
  }

  private postMessage(message: ExtensionToWebviewMessage): void {
    void this.panel.webview.postMessage(message);
  }

  private dispose(): void {
    PrismPanel.currentPanel = undefined;
    while (this.disposables.length > 0) {
      const disposable = this.disposables.pop();
      disposable?.dispose();
    }
  }
}
