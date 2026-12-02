/**
 * Returns the client-side script module responsible for rendering the Analytics Dashboard tab.
 */
export function getDashboardClientScript(): string {
  return `
    const LAYER_COLORS = {
      frontend: '#38bdf8',
      backend: '#34d399',
      shared: '#a78bfa',
      other: '#94a3b8'
    };

    const LANG_PALETTE = [
      '#38bdf8', '#818cf8', '#34d399', '#fbbf24',
      '#f472b6', '#fb923c', '#2dd4bf', '#a78bfa'
    ];

    function escapeHtml(value) {
      return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function formatNumber(num) {
      return Number(num || 0).toLocaleString();
    }

    function renderChips(items, emptyLabel, maxItems) {
      const list = Array.isArray(items) ? items : [];
      if (list.length === 0) {
        return '<span class="chip muted">' + escapeHtml(emptyLabel) + '</span>';
      }
      const visible = list.slice(0, maxItems || 6);
      const chipsHtml = visible
        .map(function (item) {
          return '<span class="chip" title="' + escapeHtml(item) + '">' + escapeHtml(item) + '</span>';
        })
        .join('');
      const remainder = list.length - visible.length;
      const extraHtml = remainder > 0
        ? '<span class="chip muted">+' + remainder + ' more</span>'
        : '';
      return chipsHtml + extraHtml;
    }

    function renderMernCard(title, detected, subtitle, items, emptyLabel) {
      return (
        '<div class="mern-card ' + (detected ? 'detected' : '') + '">' +
          '<div class="mern-card-header">' +
            '<span class="mern-title">' + escapeHtml(title) + '</span>' +
            '<span class="badge ' + (detected ? 'ok' : 'off') + '">' + (detected ? 'Detected' : 'Not Detected') + '</span>' +
          '</div>' +
          '<div class="mern-detail-line">' + escapeHtml(subtitle) + '</div>' +
          '<div class="chip-wrap">' + renderChips(items, emptyLabel, 6) + '</div>' +
        '</div>'
      );
    }

    function renderDashboard(data) {
      const scan = data.scan;
      const graph = data.graph;

      const kpiContainer = document.getElementById('dashboard-kpis');
      const langContainer = document.getElementById('dashboard-languages');
      const mernContainer = document.getElementById('dashboard-mern');
      const frameworksContainer = document.getElementById('dashboard-frameworks');
      if (!kpiContainer || !langContainer || !mernContainer || !frameworksContainer) {
        return;
      }

      const layerCounts = { frontend: 0, backend: 0, shared: 0, other: 0 };
      for (const node of graph.nodes) {
        layerCounts[node.layer] = (layerCounts[node.layer] || 0) + 1;
      }
      const totalGraphNodes = graph.nodes.length;

      const stackedSegments = ['frontend', 'backend', 'shared', 'other']
        .map(function (layer) {
          const count = layerCounts[layer] || 0;
          const pct = totalGraphNodes > 0 ? (count / totalGraphNodes) * 100 : 0;
          return '<div style="width:' + pct.toFixed(2) + '%;background:' + LAYER_COLORS[layer] + ';" title="' + layer + ': ' + count + '"></div>';
        })
        .join('');

      const layerPills = ['frontend', 'backend', 'shared', 'other']
        .map(function (layer) {
          return (
            '<span class="layer-pill">' +
              '<span class="dot" style="background:' + LAYER_COLORS[layer] + '"></span>' +
              '<span>' + layer + ': <strong>' + (layerCounts[layer] || 0) + '</strong></span>' +
            '</span>'
          );
        })
        .join('');

      kpiContainer.innerHTML =
        '<div class="card">' +
          '<div class="kpi-label">Total Files</div>' +
          '<div class="kpi-value">' + formatNumber(scan.totalFiles) + '</div>' +
          '<div class="kpi-meta">' + scan.packageJsonFiles.length + ' package.json manifest(s)</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="kpi-label">Total Lines of Code</div>' +
          '<div class="kpi-value">' + formatNumber(scan.totalLinesOfCode) + '</div>' +
          '<div class="kpi-meta">' + scan.languages.length + ' language(s) detected</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="kpi-label">Dependency Graph</div>' +
          '<div class="kpi-value">' + formatNumber(graph.nodes.length) + ' <span style="font-size:14px;color:var(--text-secondary);font-weight:500;">nodes</span></div>' +
          '<div class="kpi-meta">' + formatNumber(graph.edges.length) + ' edges &bull; ' + graph.circularDependencies.length + ' circular</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="kpi-label">Node Layer Breakdown</div>' +
          '<div class="stacked-bar">' + stackedSegments + '</div>' +
          '<div class="layer-pills">' + layerPills + '</div>' +
        '</div>';

      if (scan.languages.length === 0) {
        langContainer.innerHTML = '<div class="section-subtitle">No files scanned yet.</div>';
      } else {
        langContainer.innerHTML = scan.languages
          .slice(0, 12)
          .map(function (lang, idx) {
            const color = LANG_PALETTE[idx % LANG_PALETTE.length];
            const widthPct = Math.max(2, Math.min(100, Number(lang.percentage || 0)));
            return (
              '<div class="lang-row">' +
                '<div class="lang-row-top">' +
                  '<span class="lang-name">' +
                    '<span class="dot" style="background:' + color + '"></span>' +
                    escapeHtml(lang.language) +
                  '</span>' +
                  '<span class="lang-stats">' +
                    formatNumber(lang.fileCount) + ' files (' + lang.percentage + '%) &bull; ' +
                    formatNumber(lang.linesOfCode) + ' LOC' +
                  '</span>' +
                '</div>' +
                '<div class="progress-track">' +
                  '<div class="progress-fill" style="width:' + widthPct + '%;background:' + color + ';"></div>' +
                '</div>' +
              '</div>'
            );
          })
          .join('');
      }

      const mern = scan.mernStack;
      const detectedCount = [
        mern.mongodb.detected,
        mern.express.detected,
        mern.react.detected,
        mern.nodejs.detected
      ].filter(Boolean).length;
      const bannerClass = mern.isMernStack ? 'full' : (detectedCount > 0 ? 'partial' : 'none');

      mernContainer.innerHTML =
        '<div class="mern-banner ' + bannerClass + '">' +
          '<span>' + escapeHtml(mern.summary) + '</span>' +
          '<span>' + detectedCount + ' / 4 layers</span>' +
        '</div>' +
        '<div class="mern-grid">' +
          renderMernCard(
            'MongoDB / Mongoose',
            mern.mongodb.detected,
            mern.mongodb.modelFiles.length + ' model file(s) &bull; ' + mern.mongodb.packages.length + ' package(s)',
            mern.mongodb.packages.concat(mern.mongodb.modelFiles),
            'No MongoDB/Mongoose artifacts'
          ) +
          renderMernCard(
            'Express',
            mern.express.detected,
            mern.express.routeFiles.length + ' route(s) &bull; ' + mern.express.controllerFiles.length + ' controller(s)',
            mern.express.packages.concat(mern.express.routeFiles, mern.express.controllerFiles),
            'No Express artifacts'
          ) +
          renderMernCard(
            'React',
            mern.react.detected,
            mern.react.componentFiles.length + ' component file(s) &bull; ' + mern.react.packages.length + ' package(s)',
            mern.react.packages.concat(mern.react.componentFiles),
            'No React artifacts'
          ) +
          renderMernCard(
            'Node.js',
            mern.nodejs.detected,
            mern.nodejs.entryFiles.length + ' entry file(s) &bull; ' + mern.nodejs.indicators.length + ' indicator(s)',
            mern.nodejs.entryFiles.concat(mern.nodejs.packageJsonPaths),
            'No Node.js server indicators'
          ) +
        '</div>';

      if (scan.detectedFrameworks.length === 0) {
        frameworksContainer.innerHTML = '<span class="chip muted">No known frameworks detected in package.json</span>';
      } else {
        const seen = new Set();
        const uniqueFrameworks = [];
        for (const fw of scan.detectedFrameworks) {
          const key = fw.name + '@' + fw.sourcePackageJson;
          if (!seen.has(key)) {
            seen.add(key);
            uniqueFrameworks.push(fw);
          }
        }
        frameworksContainer.innerHTML = uniqueFrameworks
          .map(function (fw) {
            return (
              '<span class="chip" title="' + escapeHtml(fw.packageName + ' ' + fw.version + ' (' + fw.sourcePackageJson + ')') + '">' +
                escapeHtml(fw.name) +
                ' <span style="color:var(--text-secondary);">(' + escapeHtml(fw.category) + ')</span>' +
              '</span>'
            );
          })
          .join('');
      }
    }
  `;
}
