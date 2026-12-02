import { getDashboardClientScript } from './dashboardView';
import { getGraphClientScript } from './graphView';

/**
 * Composes the self-contained client-side JavaScript bundle for the PRISM webview.
 */
export function getWebviewClientScript(): string {
  return `
    (function () {
      const vscode = acquireVsCodeApi();

      ${getDashboardClientScript()}
      ${getGraphClientScript()}

      const graphController = createGraphController(function (msg) {
        vscode.postMessage(msg);
      });

      const refreshBtn = document.getElementById('refresh-btn');
      const loadingBanner = document.getElementById('loading-banner');
      const loadingText = document.getElementById('loading-text');
      const errorBanner = document.getElementById('error-banner');
      const errorText = document.getElementById('error-text');
      const workspaceSubtitle = document.getElementById('workspace-subtitle');
      const cycleStatusPill = document.getElementById('header-cycle-pill');

      function setActiveTab(tabName) {
        document.querySelectorAll('.tab-btn').forEach(function (btn) {
          btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
        });
        document.querySelectorAll('.tab-panel').forEach(function (panel) {
          panel.classList.toggle('active', panel.id === 'tab-' + tabName);
        });
        if (tabName === 'graph') {
          graphController.onTabActivated();
        }
      }

      document.querySelectorAll('.tab-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const targetTab = btn.getAttribute('data-tab');
          if (targetTab) {
            setActiveTab(targetTab);
          }
        });
      });

      if (refreshBtn) {
        refreshBtn.addEventListener('click', function () {
          vscode.postMessage({ type: 'refresh' });
        });
      }

      window.addEventListener('message', function (event) {
        const message = event.data;
        if (!message || !message.type) {
          return;
        }

        if (message.type === 'loading') {
          const isLoading = Boolean(message.payload && message.payload.isLoading);
          if (refreshBtn) {
            refreshBtn.disabled = isLoading;
            refreshBtn.textContent = isLoading ? 'Refreshing...' : 'Refresh';
          }
          if (loadingBanner) {
            loadingBanner.classList.toggle('visible', isLoading);
          }
          if (loadingText && message.payload && message.payload.message) {
            loadingText.textContent = message.payload.message;
          }
          return;
        }

        if (message.type === 'error') {
          if (errorBanner && errorText) {
            errorText.textContent = (message.payload && message.payload.message) || 'Unknown error';
            errorBanner.classList.add('visible');
          }
          return;
        }

        if (message.type === 'intelligenceData') {
          if (errorBanner) {
            errorBanner.classList.remove('visible');
          }
          const payload = message.payload;
          if (workspaceSubtitle) {
            const scannedDate = payload.scan && payload.scan.scannedAt
              ? new Date(payload.scan.scannedAt).toLocaleTimeString()
              : '';
            workspaceSubtitle.textContent =
              (payload.workspaceName || 'Workspace') +
              (scannedDate ? ' • Updated ' + scannedDate : '');
          }
          if (cycleStatusPill && payload.graph) {
            const cycleCount = payload.graph.circularDependencies.length;
            cycleStatusPill.textContent = cycleCount === 0
              ? '0 Circular Deps'
              : cycleCount + ' Circular Dep(s)';
            cycleStatusPill.classList.toggle('warn', cycleCount > 0);
          }

          renderDashboard(payload);
          graphController.setGraphData(payload.graph);
          return;
        }

        if (message.type === 'impactResult') {
          graphController.setImpactResult(message.payload);
        }
      });

      vscode.postMessage({ type: 'ready' });
    })();
  `;
}
