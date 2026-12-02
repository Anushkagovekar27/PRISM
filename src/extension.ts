import * as vscode from 'vscode';
import { scanRepository } from './core/scanner/repoScanner';

/**
 * Resolves the target workspace folder for repository scanning.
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
 * Extension activation entrypoint. Registers PRISM commands and output channel.
 */
export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel('PRISM');
  context.subscriptions.push(outputChannel);

  const scanRepoCommand = vscode.commands.registerCommand('prism.scanRepo', async () => {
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
    outputChannel.appendLine(`Scanning repository: ${rootPath}`);
    outputChannel.show(true);

    try {
      const result = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'PRISM: Scanning repository...',
          cancellable: false,
        },
        async () => scanRepository(rootPath)
      );

      outputChannel.appendLine(JSON.stringify(result, null, 2));
      void vscode.window.showInformationMessage(
        `PRISM: Scanned ${result.totalFiles} files (${result.totalLinesOfCode} lines).`
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      outputChannel.appendLine(`Scan failed: ${errorMessage}`);
      void vscode.window.showErrorMessage(`PRISM scan failed: ${errorMessage}`);
    }
  });

  context.subscriptions.push(scanRepoCommand);
}

/**
 * Extension deactivation cleanup hook.
 */
export function deactivate(): void {
  // Disposables registered in context.subscriptions are cleaned up automatically.
}
