/**
 * Returns the self-contained dark-theme stylesheet for the PRISM Intelligence View.
 */
export function getWebviewStyles(): string {
  return `
    :root {
      --bg-primary: #0b1020;
      --bg-secondary: #121930;
      --bg-card: #161f38;
      --bg-card-hover: #1c2747;
      --border-subtle: rgba(148, 163, 184, 0.16);
      --border-strong: rgba(148, 163, 184, 0.3);
      --text-primary: #f1f5f9;
      --text-secondary: #94a3b8;
      --text-muted: #64748b;
      --accent-cyan: #38bdf8;
      --accent-indigo: #818cf8;
      --accent-emerald: #34d399;
      --accent-violet: #a78bfa;
      --accent-amber: #fbbf24;
      --accent-orange: #fb923c;
      --accent-rose: #f472b6;
      --accent-red: #f87171;
      --radius-md: 10px;
      --radius-lg: 14px;
      --shadow-card: 0 8px 24px rgba(2, 6, 23, 0.35);
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      background: var(--bg-primary);
      color: var(--text-primary);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      font-size: 13px;
      line-height: 1.5;
      overflow-x: hidden;
    }

    .app-shell {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }

    /* Header & Navigation */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 12px 20px;
      background: rgba(11, 16, 32, 0.92);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--border-subtle);
    }

    .brand-group {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .brand-logo {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      background: linear-gradient(135deg, #38bdf8 0%, #818cf8 55%, #a78bfa 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 14px;
      color: #081020;
      letter-spacing: 0.04em;
      box-shadow: 0 4px 16px rgba(56, 189, 248, 0.25);
    }

    .brand-title {
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.02em;
    }

    .brand-subtitle {
      font-size: 11px;
      color: var(--text-secondary);
    }

    .nav-tabs {
      display: flex;
      align-items: center;
      gap: 6px;
      background: var(--bg-secondary);
      padding: 4px;
      border-radius: 10px;
      border: 1px solid var(--border-subtle);
    }

    .tab-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      padding: 7px 14px;
      border-radius: 7px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease;
    }

    .tab-btn:hover {
      color: var(--text-primary);
      background: rgba(148, 163, 184, 0.1);
    }

    .tab-btn.active {
      background: linear-gradient(135deg, rgba(56, 189, 248, 0.2), rgba(129, 140, 248, 0.22));
      color: var(--text-primary);
      border: 1px solid rgba(56, 189, 248, 0.35);
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      background: rgba(148, 163, 184, 0.12);
      color: var(--text-secondary);
      border: 1px solid var(--border-subtle);
    }

    .status-pill.warn {
      background: rgba(248, 113, 113, 0.14);
      color: #fca5a5;
      border-color: rgba(248, 113, 113, 0.35);
    }

    .btn-primary {
      appearance: none;
      border: 1px solid rgba(56, 189, 248, 0.45);
      background: linear-gradient(135deg, rgba(56, 189, 248, 0.22), rgba(99, 102, 241, 0.25));
      color: var(--text-primary);
      padding: 7px 14px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: transform 0.1s ease, border-color 0.15s ease, background 0.15s ease;
    }

    .btn-primary:hover:not(:disabled) {
      border-color: var(--accent-cyan);
      background: linear-gradient(135deg, rgba(56, 189, 248, 0.32), rgba(99, 102, 241, 0.35));
    }

    .btn-primary:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .btn-secondary {
      appearance: none;
      border: 1px solid var(--border-subtle);
      background: var(--bg-secondary);
      color: var(--text-primary);
      padding: 5px 10px;
      border-radius: 7px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.15s ease, background 0.15s ease;
    }

    .btn-secondary:hover {
      border-color: var(--border-strong);
      background: var(--bg-card-hover);
    }

    .banner {
      margin: 12px 20px 0;
      padding: 10px 14px;
      border-radius: var(--radius-md);
      font-size: 12px;
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .banner.visible {
      display: flex;
    }

    .banner.loading {
      background: rgba(56, 189, 248, 0.12);
      border: 1px solid rgba(56, 189, 248, 0.35);
      color: #bae6fd;
    }

    .banner.error {
      background: rgba(248, 113, 113, 0.14);
      border: 1px solid rgba(248, 113, 113, 0.4);
      color: #fecaca;
    }

    /* Tab Panels */
    .main-content {
      flex: 1;
      padding: 18px 20px 24px;
      display: flex;
      flex-direction: column;
    }

    .tab-panel {
      display: none;
      flex: 1;
      flex-direction: column;
      gap: 18px;
    }

    .tab-panel.active {
      display: flex;
    }

    /* Dashboard Layout */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 14px;
    }

    .card {
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      padding: 16px;
      box-shadow: var(--shadow-card);
    }

    .kpi-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-secondary);
      margin-bottom: 6px;
    }

    .kpi-value {
      font-size: 26px;
      font-weight: 700;
      color: var(--text-primary);
      line-height: 1.15;
    }

    .kpi-meta {
      margin-top: 8px;
      font-size: 11px;
      color: var(--text-secondary);
    }

    .dashboard-two-col {
      display: grid;
      grid-template-columns: minmax(300px, 1.1fr) minmax(300px, 1.3fr);
      gap: 16px;
    }

    @media (max-width: 960px) {
      .dashboard-two-col {
        grid-template-columns: 1fr;
      }
    }

    .section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }

    .section-title {
      font-size: 14px;
      font-weight: 700;
      margin: 0;
    }

    .section-subtitle {
      font-size: 11px;
      color: var(--text-secondary);
    }

    /* Layer Chips & Stacked Bar */
    .stacked-bar {
      height: 10px;
      border-radius: 999px;
      overflow: hidden;
      display: flex;
      background: rgba(15, 23, 42, 0.8);
      margin: 10px 0;
      border: 1px solid var(--border-subtle);
    }

    .layer-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
    }

    .layer-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 11px;
      background: rgba(15, 23, 42, 0.65);
      border: 1px solid var(--border-subtle);
    }

    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      display: inline-block;
      flex-shrink: 0;
    }

    /* Language Bars */
    .lang-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .lang-row {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .lang-row-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 10px;
      font-size: 12px;
    }

    .lang-name {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-weight: 600;
    }

    .lang-stats {
      color: var(--text-secondary);
      font-size: 11px;
    }

    .progress-track {
      height: 8px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.85);
      overflow: hidden;
      border: 1px solid rgba(148, 163, 184, 0.1);
    }

    .progress-fill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.3s ease;
    }

    /* MERN Stack Cards */
    .mern-banner {
      padding: 10px 12px;
      border-radius: var(--radius-md);
      margin-bottom: 14px;
      font-size: 12px;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .mern-banner.full {
      background: rgba(52, 211, 153, 0.14);
      border: 1px solid rgba(52, 211, 153, 0.35);
      color: #a7f3d0;
    }

    .mern-banner.partial {
      background: rgba(56, 189, 248, 0.12);
      border: 1px solid rgba(56, 189, 248, 0.35);
      color: #bae6fd;
    }

    .mern-banner.none {
      background: rgba(148, 163, 184, 0.1);
      border: 1px solid var(--border-subtle);
      color: var(--text-secondary);
    }

    .mern-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }

    .mern-card {
      background: rgba(11, 16, 32, 0.55);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .mern-card.detected {
      border-color: rgba(52, 211, 153, 0.35);
    }

    .mern-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .mern-title {
      font-weight: 700;
      font-size: 13px;
    }

    .badge {
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .badge.ok {
      background: rgba(52, 211, 153, 0.16);
      color: #6ee7b7;
      border: 1px solid rgba(52, 211, 153, 0.35);
    }

    .badge.off {
      background: rgba(100, 116, 139, 0.16);
      color: var(--text-muted);
      border: 1px solid rgba(100, 116, 139, 0.25);
    }

    .chip-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .chip {
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 11px;
      background: rgba(30, 41, 59, 0.85);
      border: 1px solid var(--border-subtle);
      color: var(--text-primary);
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .chip.muted {
      color: var(--text-secondary);
    }

    .mern-detail-line {
      font-size: 11px;
      color: var(--text-secondary);
    }

    /* Graph Tab */
    .graph-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 10px 12px;
    }

    .toolbar-left, .toolbar-right {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .search-input {
      background: var(--bg-primary);
      border: 1px solid var(--border-subtle);
      color: var(--text-primary);
      border-radius: 7px;
      padding: 6px 10px;
      font-size: 12px;
      min-width: 220px;
      outline: none;
    }

    .search-input:focus {
      border-color: var(--accent-cyan);
    }

    .filter-pill {
      appearance: none;
      border: 1px solid var(--border-subtle);
      background: var(--bg-secondary);
      color: var(--text-secondary);
      padding: 5px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .filter-pill.active {
      color: var(--text-primary);
      border-color: var(--accent-cyan);
      background: rgba(56, 189, 248, 0.16);
    }

    .cycle-banner {
      display: none;
      flex-direction: column;
      gap: 8px;
      padding: 10px 14px;
      border-radius: var(--radius-md);
      background: rgba(248, 113, 113, 0.1);
      border: 1px solid rgba(248, 113, 113, 0.35);
    }

    .cycle-banner.visible {
      display: flex;
    }

    .cycle-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .cycle-chip {
      appearance: none;
      border: 1px solid rgba(248, 113, 113, 0.4);
      background: rgba(127, 29, 29, 0.35);
      color: #fecaca;
      border-radius: 6px;
      padding: 4px 8px;
      font-size: 11px;
      cursor: pointer;
    }

    .cycle-chip:hover, .cycle-chip.active {
      background: rgba(248, 113, 113, 0.3);
      border-color: var(--accent-red);
    }

    .graph-workspace {
      display: grid;
      grid-template-columns: 1fr 330px;
      gap: 14px;
      min-height: 540px;
      flex: 1;
    }

    @media (max-width: 1020px) {
      .graph-workspace {
        grid-template-columns: 1fr;
      }
    }

    .canvas-card {
      position: relative;
      background: radial-gradient(circle at top, #131b35 0%, #090d1a 100%);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      overflow: hidden;
      min-height: 520px;
    }

    #graph-canvas {
      width: 100%;
      height: 100%;
      display: block;
      cursor: grab;
    }

    #graph-canvas.dragging {
      cursor: grabbing;
    }

    .graph-legend {
      position: absolute;
      left: 12px;
      bottom: 12px;
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      padding: 7px 11px;
      border-radius: 8px;
      background: rgba(11, 16, 32, 0.86);
      border: 1px solid var(--border-subtle);
      font-size: 11px;
      color: var(--text-secondary);
      pointer-events: none;
    }

    .legend-item {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .graph-tooltip {
      position: absolute;
      pointer-events: none;
      display: none;
      padding: 8px 10px;
      border-radius: 8px;
      background: rgba(11, 16, 32, 0.95);
      border: 1px solid var(--border-strong);
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
      font-size: 11px;
      max-width: 280px;
      z-index: 10;
    }

    .graph-empty {
      position: absolute;
      inset: 0;
      display: none;
      align-items: center;
      justify-content: center;
      color: var(--text-secondary);
      font-size: 13px;
      pointer-events: none;
    }

    .graph-empty.visible {
      display: flex;
    }

    .inspector-card {
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      max-height: 620px;
      overflow-y: auto;
    }

    .inspector-empty {
      color: var(--text-secondary);
      font-size: 12px;
      padding: 16px 0;
    }

    .impact-score-box {
      background: rgba(11, 16, 32, 0.65);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 12px;
    }

    .impact-score-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 6px;
    }

    .impact-score-val {
      font-size: 22px;
      font-weight: 800;
      color: var(--accent-amber);
    }

    .dep-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .dep-item {
      appearance: none;
      width: 100%;
      text-align: left;
      background: rgba(11, 16, 32, 0.55);
      border: 1px solid var(--border-subtle);
      color: var(--text-primary);
      padding: 6px 9px;
      border-radius: 6px;
      font-size: 11px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      cursor: pointer;
      word-break: break-all;
    }

    .dep-item:hover {
      border-color: var(--accent-cyan);
      background: rgba(56, 189, 248, 0.12);
    }

    /* Prompt Enhancer Placeholder Tab */
    .placeholder-shell {
      max-width: 820px;
      margin: 18px auto;
      width: 100%;
    }

    .placeholder-card {
      background: linear-gradient(165deg, rgba(22, 31, 56, 0.98), rgba(15, 23, 42, 0.98));
      border: 1px solid rgba(129, 140, 248, 0.35);
      border-radius: 16px;
      padding: 26px;
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .stage-badge {
      align-self: flex-start;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      background: rgba(129, 140, 248, 0.18);
      color: #c7d2fe;
      border: 1px solid rgba(129, 140, 248, 0.4);
    }

    .roadmap-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
      margin-top: 6px;
    }

    .roadmap-item {
      background: rgba(11, 16, 32, 0.55);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 12px;
    }

    .roadmap-item h4 {
      margin: 0 0 6px;
      font-size: 12px;
      color: var(--accent-cyan);
    }

    .roadmap-item p {
      margin: 0;
      font-size: 11px;
      color: var(--text-secondary);
    }
  `;
}
