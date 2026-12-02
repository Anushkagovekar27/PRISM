import { getWebviewClientScript } from './scripts/mainScript';
import { getWebviewStyles } from './styles';

/**
 * Generates the complete, self-contained HTML markup for the PRISM Intelligence View webview.
 */
export function buildWebviewHtml(nonce: string, cspSource: string): string {
  const styles = getWebviewStyles();
  const script = getWebviewClientScript();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta
    http-equiv="Content-Security-Policy"
    content="default-src 'none'; img-src ${cspSource} data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';"
  />
  <title>PRISM Intelligence View</title>
  <style>${styles}</style>
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand-group">
        <div class="brand-logo">P</div>
        <div>
          <div class="brand-title">PRISM Intelligence View</div>
          <div class="brand-subtitle" id="workspace-subtitle">Initializing workspace analysis...</div>
        </div>
      </div>

      <nav class="nav-tabs" role="tablist" aria-label="PRISM Views">
        <button type="button" class="tab-btn active" data-tab="dashboard" role="tab">Analytics Dashboard</button>
        <button type="button" class="tab-btn" data-tab="graph" role="tab">Dependency &amp; Impact Graph</button>
        <button type="button" class="tab-btn" data-tab="prompt" role="tab">Prompt Enhancer</button>
      </nav>

      <div class="header-actions">
        <span class="status-pill" id="header-cycle-pill">0 Circular Deps</span>
        <button type="button" class="btn-primary" id="refresh-btn">Refresh</button>
      </div>
    </header>

    <div class="banner loading" id="loading-banner">
      <span id="loading-text">Analyzing repository and dependency graph...</span>
    </div>
    <div class="banner error" id="error-banner">
      <span id="error-text"></span>
    </div>

    <main class="main-content">
      <!-- Tab 1: Analytics Dashboard -->
      <section class="tab-panel active" id="tab-dashboard" role="tabpanel">
        <div class="kpi-grid" id="dashboard-kpis"></div>

        <div class="dashboard-two-col">
          <div class="card">
            <div class="section-header">
              <h3 class="section-title">Language Breakdown</h3>
              <span class="section-subtitle">By file share &amp; lines of code</span>
            </div>
            <div class="lang-list" id="dashboard-languages"></div>
          </div>

          <div class="card">
            <div class="section-header">
              <h3 class="section-title">MERN Stack Architecture</h3>
              <span class="section-subtitle">Packages &amp; structural signals</span>
            </div>
            <div id="dashboard-mern"></div>
          </div>
        </div>

        <div class="card">
          <div class="section-header">
            <h3 class="section-title">Detected Frameworks &amp; Libraries</h3>
            <span class="section-subtitle">Extracted from package.json manifests</span>
          </div>
          <div class="chip-wrap" id="dashboard-frameworks"></div>
        </div>
      </section>

      <!-- Tab 2: Interactive Dependency & Impact Graph -->
      <section class="tab-panel" id="tab-graph" role="tabpanel">
        <div class="graph-toolbar">
          <div class="toolbar-left">
            <input
              type="search"
              id="graph-search"
              class="search-input"
              placeholder="Filter files by path (e.g. routes, User)..."
            />
            <button type="button" class="filter-pill active" data-layer-filter="all">All</button>
            <button type="button" class="filter-pill" data-layer-filter="frontend">
              <span class="dot" style="background:#38bdf8;"></span>Frontend
            </button>
            <button type="button" class="filter-pill" data-layer-filter="backend">
              <span class="dot" style="background:#34d399;"></span>Backend
            </button>
            <button type="button" class="filter-pill" data-layer-filter="shared">
              <span class="dot" style="background:#a78bfa;"></span>Shared
            </button>
            <button type="button" class="filter-pill" data-layer-filter="other">
              <span class="dot" style="background:#94a3b8;"></span>Other
            </button>
          </div>
          <div class="toolbar-right">
            <button type="button" class="btn-secondary" id="graph-zoom-out">Zoom -</button>
            <button type="button" class="btn-secondary" id="graph-zoom-in">Zoom +</button>
            <button type="button" class="btn-secondary" id="graph-fit">Fit View</button>
          </div>
        </div>

        <div class="cycle-banner" id="graph-cycle-banner">
          <div style="font-size:12px;font-weight:700;color:#fca5a5;">
            Circular Dependencies Detected (click a cycle to highlight)
          </div>
          <div class="cycle-list" id="graph-cycle-list"></div>
        </div>

        <div class="graph-workspace">
          <div class="canvas-card">
            <canvas id="graph-canvas"></canvas>
            <div class="graph-empty" id="graph-empty">No matching file nodes to display.</div>
            <div class="graph-tooltip" id="graph-tooltip"></div>
            <div class="graph-legend">
              <span class="legend-item"><span class="dot" style="background:#38bdf8;"></span>Frontend</span>
              <span class="legend-item"><span class="dot" style="background:#34d399;"></span>Backend</span>
              <span class="legend-item"><span class="dot" style="background:#a78bfa;"></span>Shared</span>
              <span class="legend-item"><span class="dot" style="background:#94a3b8;"></span>Other</span>
              <span class="legend-item"><span class="dot" style="background:#fbbf24;"></span>Selected</span>
              <span class="legend-item"><span class="dot" style="background:#fb923c;"></span>Direct Dependent</span>
              <span class="legend-item"><span class="dot" style="background:#f472b6;"></span>Transitive</span>
              <span class="legend-item"><span class="dot" style="background:#f87171;"></span>Circular</span>
            </div>
          </div>

          <aside class="inspector-card" id="graph-inspector">
            <div class="section-header">
              <h3 class="section-title">Impact Inspector</h3>
            </div>
            <div class="inspector-empty">
              Click any file node in the graph to run reverse-dependency impact analysis and inspect direct &amp; transitive dependents.
            </div>
          </aside>
        </div>
      </section>

      <!-- Tab 3: Prompt Enhancer Placeholder -->
      <section class="tab-panel" id="tab-prompt" role="tabpanel">
        <div class="placeholder-shell">
          <div class="placeholder-card">
            <span class="stage-badge">Coming in Stage 2</span>
            <div>
              <h2 style="margin:0 0 8px;font-size:20px;">PRISM Prompt Enhancer (LLM + RAG Context Engine)</h2>
              <p style="margin:0;color:var(--text-secondary);font-size:13px;">
                The Prompt Enhancer will combine repository scan intelligence, dependency impact graphs, and semantic RAG retrieval to generate high-precision, AI-ready engineering prompts for coding agents.
              </p>
            </div>
            <div class="roadmap-grid">
              <div class="roadmap-item">
                <h4>Semantic RAG Context</h4>
                <p>Indexes AST chunks, routes, models, and components under <code>src/core/rag/</code> to retrieve only task-relevant files.</p>
              </div>
              <div class="roadmap-item">
                <h4>Impact-Aware Guardrails</h4>
                <p>Injects direct and transitive dependents from the dependency graph so AI agents avoid breaking upstream callers.</p>
              </div>
              <div class="roadmap-item">
                <h4>Stack-Specific Synthesis</h4>
                <p>Enforces detected MERN stack conventions, TypeScript contracts, and token-budgeted context packaging via LLM services.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>

  <script nonce="${nonce}">${script}</script>
</body>
</html>`;
}
