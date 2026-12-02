/**
 * Returns the client-side interactive HTML5 Canvas dependency & impact graph script.
 */
export function getGraphClientScript(): string {
  return `
    function createGraphController(postMessageFn) {
      const canvas = document.getElementById('graph-canvas');
      const ctx = canvas ? canvas.getContext('2d') : null;
      const tooltipEl = document.getElementById('graph-tooltip');
      const emptyEl = document.getElementById('graph-empty');
      const inspectorEl = document.getElementById('graph-inspector');
      const cycleBannerEl = document.getElementById('graph-cycle-banner');
      const cycleListEl = document.getElementById('graph-cycle-list');
      const searchInputEl = document.getElementById('graph-search');

      const state = {
        rawGraph: { nodes: [], edges: [], circularDependencies: [] },
        simNodes: [],
        nodeMap: new Map(),
        activeLayer: 'all',
        searchQuery: '',
        selectedNodeId: null,
        hoveredNodeId: null,
        impactResult: null,
        activeCycleIndex: null,
        cycleEdgeKeys: new Set(),
        transform: { x: 0, y: 0, scale: 1 },
        drag: { mode: null, node: null, startX: 0, startY: 0, moved: false }
      };

      const LAYER_ANCHORS = {
        frontend: { x: -240, y: -60 },
        shared: { x: 0, y: -180 },
        backend: { x: 240, y: -60 },
        other: { x: 0, y: 180 }
      };

      function getNodeColor(layer) {
        return LAYER_COLORS[layer] || LAYER_COLORS.other;
      }

      function computeCycleEdgeKeys(cycles) {
        const keys = new Set();
        for (const cycle of cycles) {
          for (let i = 0; i < cycle.length - 1; i++) {
            keys.add(cycle[i] + '::' + cycle[i + 1]);
          }
        }
        return keys;
      }

      function layoutNodes(nodes, edges) {
        const count = nodes.length;
        if (count === 0) {
          return [];
        }

        const simNodes = nodes.map(function (node, idx) {
          const anchor = LAYER_ANCHORS[node.layer] || LAYER_ANCHORS.other;
          const angle = (idx * 2.39996) % (Math.PI * 2);
          const spread = 45 + (idx % 7) * 26;
          return {
            id: node.id,
            label: node.label,
            language: node.language,
            layer: node.layer,
            incomingCount: node.incomingCount,
            outgoingCount: node.outgoingCount,
            radius: Math.min(20, 9 + Math.sqrt(node.incomingCount + node.outgoingCount) * 2.4),
            x: anchor.x + Math.cos(angle) * spread,
            y: anchor.y + Math.sin(angle) * spread,
            vx: 0,
            vy: 0
          };
        });

        const simMap = new Map(simNodes.map(function (n) { return [n.id, n]; }));
        const iterations = count > 180 ? 80 : 150;

        for (let iter = 0; iter < iterations; iter++) {
          const alpha = 1 - iter / iterations;

          // Repulsion between nodes (capped for large repos)
          for (let i = 0; i < simNodes.length; i++) {
            const a = simNodes[i];
            for (let j = i + 1; j < simNodes.length; j++) {
              const b = simNodes[j];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const distSq = dx * dx + dy * dy + 25;
              if (distSq > 260000) {
                continue;
              }
              const force = (1800 / distSq) * alpha;
              const dist = Math.sqrt(distSq);
              const fx = (dx / dist) * force;
              const fy = (dy / dist) * force;
              a.vx -= fx;
              a.vy -= fy;
              b.vx += fx;
              b.vy += fy;
            }
          }

          // Attraction along dependency edges
          for (const edge of edges) {
            const src = simMap.get(edge.source);
            const tgt = simMap.get(edge.target);
            if (!src || !tgt) {
              continue;
            }
            const dx = tgt.x - src.x;
            const dy = tgt.y - src.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const desired = 125;
            const pull = (dist - desired) * 0.035 * alpha;
            const fx = (dx / dist) * pull;
            const fy = (dy / dist) * pull;
            src.vx += fx;
            src.vy += fy;
            tgt.vx -= fx;
            tgt.vy -= fy;
          }

          // Gentle layer anchor gravity
          for (const node of simNodes) {
            const anchor = LAYER_ANCHORS[node.layer] || LAYER_ANCHORS.other;
            node.vx += (anchor.x - node.x) * 0.028 * alpha;
            node.vy += (anchor.y - node.y) * 0.028 * alpha;
            node.vx *= 0.82;
            node.vy *= 0.82;
            node.x += node.vx;
            node.y += node.vy;
          }
        }

        return simNodes;
      }

      function resizeCanvas() {
        if (!canvas || !ctx) {
          return;
        }
        const rect = canvas.parentElement.getBoundingClientRect();
        const width = Math.max(320, rect.width);
        const height = Math.max(460, rect.height);
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      function getCanvasCssSize() {
        if (!canvas) {
          return { width: 640, height: 520 };
        }
        const rect = canvas.getBoundingClientRect();
        return {
          width: rect.width || 640,
          height: rect.height || 520
        };
      }

      function isNodeVisible(node) {
        if (state.activeLayer !== 'all' && node.layer !== state.activeLayer) {
          return false;
        }
        if (state.searchQuery) {
          return node.id.toLowerCase().includes(state.searchQuery);
        }
        return true;
      }

      function fitToView() {
        const visibleNodes = state.simNodes.filter(isNodeVisible);
        const size = getCanvasCssSize();
        if (visibleNodes.length === 0) {
          state.transform = { x: size.width / 2, y: size.height / 2, scale: 1 };
          draw();
          return;
        }

        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const n of visibleNodes) {
          minX = Math.min(minX, n.x - n.radius);
          maxX = Math.max(maxX, n.x + n.radius);
          minY = Math.min(minY, n.y - n.radius);
          maxY = Math.max(maxY, n.y + n.radius);
        }

        const pad = 70;
        const spanX = Math.max(120, maxX - minX);
        const spanY = Math.max(120, maxY - minY);
        const scale = Math.min(1.6, Math.max(0.22, Math.min((size.width - pad * 2) / spanX, (size.height - pad * 2) / spanY)));
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;

        state.transform = {
          scale: scale,
          x: size.width / 2 - centerX * scale,
          y: size.height / 2 - centerY * scale
        };
        draw();
      }

      function screenToWorld(sx, sy) {
        return {
          x: (sx - state.transform.x) / state.transform.scale,
          y: (sy - state.transform.y) / state.transform.scale
        };
      }

      function findNodeAt(sx, sy) {
        const world = screenToWorld(sx, sy);
        const visibleNodes = state.simNodes.filter(isNodeVisible);
        for (let i = visibleNodes.length - 1; i >= 0; i--) {
          const n = visibleNodes[i];
          const dx = world.x - n.x;
          const dy = world.y - n.y;
          const hitR = n.radius + 5;
          if (dx * dx + dy * dy <= hitR * hitR) {
            return n;
          }
        }
        return null;
      }

      function getHighlightSets() {
        const directSet = new Set();
        const transitiveSet = new Set();
        const activeCycleNodes = new Set();

        if (state.impactResult && state.impactResult.targetFile === state.selectedNodeId) {
          for (const d of state.impactResult.directDependents) {
            directSet.add(d);
          }
          for (const t of state.impactResult.transitiveDependents) {
            transitiveSet.add(t);
          }
        }

        if (state.activeCycleIndex !== null) {
          const cycle = state.rawGraph.circularDependencies[state.activeCycleIndex];
          if (cycle) {
            for (const c of cycle) {
              activeCycleNodes.add(c);
            }
          }
        }

        return { directSet: directSet, transitiveSet: transitiveSet, activeCycleNodes: activeCycleNodes };
      }

      function drawArrowEdge(src, tgt, color, width, dashed, alpha) {
        const dx = tgt.x - src.x;
        const dy = tgt.y - src.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1) {
          return;
        }
        const ux = dx / dist;
        const uy = dy / dist;
        const startX = src.x + ux * (src.radius + 2);
        const startY = src.y + uy * (src.radius + 2);
        const endX = tgt.x - ux * (tgt.radius + 5);
        const endY = tgt.y - uy * (tgt.radius + 5);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = width;
        if (dashed) {
          ctx.setLineDash([5, 4]);
        }

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.setLineDash([]);
        const arrowLen = 7;
        const angle = Math.atan2(dy, dx);
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - arrowLen * Math.cos(angle - Math.PI / 7), endY - arrowLen * Math.sin(angle - Math.PI / 7));
        ctx.lineTo(endX - arrowLen * Math.cos(angle + Math.PI / 7), endY - arrowLen * Math.sin(angle + Math.PI / 7));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      function draw() {
        if (!canvas || !ctx) {
          return;
        }
        const size = getCanvasCssSize();
        ctx.clearRect(0, 0, size.width, size.height);

        const visibleNodes = state.simNodes.filter(isNodeVisible);
        if (emptyEl) {
          emptyEl.classList.toggle('visible', visibleNodes.length === 0);
        }
        if (visibleNodes.length === 0) {
          return;
        }

        const visibleIds = new Set(visibleNodes.map(function (n) { return n.id; }));
        const highlights = getHighlightSets();
        const hasSelection = Boolean(state.selectedNodeId && visibleIds.has(state.selectedNodeId));
        const hasCycleFocus = highlights.activeCycleNodes.size > 0;

        const impactNodeSet = new Set();
        if (hasSelection) {
          impactNodeSet.add(state.selectedNodeId);
          for (const d of highlights.directSet) { impactNodeSet.add(d); }
          for (const t of highlights.transitiveSet) { impactNodeSet.add(t); }
        }

        ctx.save();
        ctx.translate(state.transform.x, state.transform.y);
        ctx.scale(state.transform.scale, state.transform.scale);

        // Draw edges
        for (const edge of state.rawGraph.edges) {
          if (!visibleIds.has(edge.source) || !visibleIds.has(edge.target)) {
            continue;
          }
          const src = state.nodeMap.get(edge.source);
          const tgt = state.nodeMap.get(edge.target);
          if (!src || !tgt) {
            continue;
          }

          const isCycleEdge = state.cycleEdgeKeys.has(edge.source + '::' + edge.target);
          const isDirectImpactEdge = hasSelection && edge.target === state.selectedNodeId;
          const isTransitiveImpactEdge =
            hasSelection && impactNodeSet.has(edge.source) && impactNodeSet.has(edge.target);
          const isFocusedCycleEdge =
            hasCycleFocus && highlights.activeCycleNodes.has(edge.source) && highlights.activeCycleNodes.has(edge.target) && isCycleEdge;

          let color = 'rgba(148, 163, 184, 0.35)';
          let width = 1.1;
          let alpha = 1;

          if (isFocusedCycleEdge) {
            color = '#f87171';
            width = 2.4;
          } else if (isDirectImpactEdge) {
            color = '#fb923c';
            width = 2.2;
          } else if (isTransitiveImpactEdge) {
            color = '#f472b6';
            width = 1.7;
          } else if (isCycleEdge) {
            color = 'rgba(248, 113, 113, 0.72)';
            width = 1.6;
          } else if (hasSelection || hasCycleFocus) {
            alpha = 0.14;
          }

          drawArrowEdge(src, tgt, color, width, isCycleEdge || edge.importType === 'dynamic-import', alpha);
        }

        // Draw nodes
        for (const node of visibleNodes) {
          const isSelected = node.id === state.selectedNodeId;
          const isHovered = node.id === state.hoveredNodeId;
          const isDirect = highlights.directSet.has(node.id);
          const isTransitive = highlights.transitiveSet.has(node.id);
          const isCycleNode = highlights.activeCycleNodes.has(node.id);

          let alpha = 1;
          if (hasSelection && !impactNodeSet.has(node.id) && !isHovered) {
            alpha = 0.24;
          } else if (hasCycleFocus && !isCycleNode && !isHovered) {
            alpha = 0.24;
          }

          ctx.save();
          ctx.globalAlpha = alpha;

          // Outer status ring
          if (isSelected || isDirect || isTransitive || isCycleNode || isHovered) {
            ctx.beginPath();
            ctx.arc(node.x, node.y, node.radius + 4, 0, Math.PI * 2);
            ctx.strokeStyle = isSelected
              ? '#fbbf24'
              : isCycleNode
                ? '#f87171'
                : isDirect
                  ? '#fb923c'
                  : isTransitive
                    ? '#f472b6'
                    : '#f1f5f9';
            ctx.lineWidth = isSelected ? 3 : 2.2;
            ctx.stroke();
          }

          // Node body
          ctx.beginPath();
          ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
          ctx.fillStyle = getNodeColor(node.layer);
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#090d1a';
          ctx.stroke();

          // Label
          if (state.transform.scale > 0.48 || isSelected || isHovered || isDirect || isTransitive || isCycleNode) {
            ctx.font = (isSelected ? '600 ' : '') + '11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillStyle = isSelected ? '#fef3c7' : '#e2e8f0';
            ctx.fillText(node.label, node.x, node.y + node.radius + 5);
          }

          ctx.restore();
        }

        ctx.restore();
      }

      function renderCycleBanner() {
        if (!cycleBannerEl || !cycleListEl) {
          return;
        }
        const cycles = state.rawGraph.circularDependencies || [];
        if (cycles.length === 0) {
          cycleBannerEl.classList.remove('visible');
          cycleListEl.innerHTML = '';
          return;
        }
        cycleBannerEl.classList.add('visible');
        cycleListEl.innerHTML = cycles
          .slice(0, 12)
          .map(function (cycle, idx) {
            const activeCls = state.activeCycleIndex === idx ? ' active' : '';
            const label = cycle.join(' -> ');
            return (
              '<button type="button" class="cycle-chip' + activeCls + '" data-cycle-idx="' + idx + '" title="' + escapeHtml(label) + '">' +
                escapeHtml(label) +
              '</button>'
            );
          })
          .join('');
      }

      function selectNode(nodeId) {
        state.selectedNodeId = nodeId;
        state.activeCycleIndex = null;
        renderCycleBanner();
        renderInspector();
        draw();
        postMessageFn({ type: 'analyzeImpact', payload: { targetFile: nodeId } });
      }

      function renderInspector() {
        if (!inspectorEl) {
          return;
        }
        const node = state.selectedNodeId ? state.nodeMap.get(state.selectedNodeId) : null;
        if (!node) {
          inspectorEl.innerHTML =
            '<div class="section-header">' +
              '<h3 class="section-title">Impact Inspector</h3>' +
            '</div>' +
            '<div class="inspector-empty">' +
              'Click any file node in the graph to run reverse-dependency impact analysis and inspect direct &amp; transitive dependents.' +
            '</div>';
          return;
        }

        const impact =
          state.impactResult && state.impactResult.targetFile === node.id
            ? state.impactResult
            : null;

        const directList = impact
          ? impact.directDependents
          : [];
        const transitiveList = impact
          ? impact.transitiveDependents
          : [];
        const score = impact ? impact.impactScore : 0;

        const matchingCycles = (state.rawGraph.circularDependencies || []).filter(function (c) {
          return c.includes(node.id);
        });

        const directHtml = directList.length === 0
          ? '<div class="section-subtitle">No direct importers.</div>'
          : '<div class="dep-list">' + directList.map(function (dep) {
              return '<button type="button" class="dep-item" data-jump-node="' + escapeHtml(dep) + '">' + escapeHtml(dep) + '</button>';
            }).join('') + '</div>';

        const transitiveHtml = transitiveList.length === 0
          ? '<div class="section-subtitle">No transitive dependents.</div>'
          : '<div class="dep-list">' + transitiveList.map(function (dep) {
              return '<button type="button" class="dep-item" data-jump-node="' + escapeHtml(dep) + '">' + escapeHtml(dep) + '</button>';
            }).join('') + '</div>';

        const cyclesHtml = matchingCycles.length === 0
          ? ''
          : '<div>' +
              '<div class="kpi-label" style="color:var(--accent-red);">Circular Dependencies (' + matchingCycles.length + ')</div>' +
              '<div class="dep-list">' + matchingCycles.map(function (c) {
                return '<div class="chip" style="border-color:rgba(248,113,113,0.4);color:#fecaca;" title="' + escapeHtml(c.join(' -> ')) + '">' + escapeHtml(c.join(' -> ')) + '</div>';
              }).join('') + '</div>' +
            '</div>';

        inspectorEl.innerHTML =
          '<div class="section-header" style="margin-bottom:4px;">' +
            '<h3 class="section-title" style="word-break:break-all;">' + escapeHtml(node.label) + '</h3>' +
            '<button type="button" class="btn-secondary" id="open-selected-file-btn">Open File</button>' +
          '</div>' +
          '<div class="section-subtitle" style="word-break:break-all;">' + escapeHtml(node.id) + '</div>' +
          '<div class="chip-wrap">' +
            '<span class="chip"><span class="dot" style="background:' + getNodeColor(node.layer) + ';margin-right:5px;"></span>' + escapeHtml(node.layer) + '</span>' +
            '<span class="chip">' + escapeHtml(node.language) + '</span>' +
            '<span class="chip">In: ' + node.incomingCount + ' &bull; Out: ' + node.outgoingCount + '</span>' +
          '</div>' +
          '<div class="impact-score-box">' +
            '<div class="impact-score-row">' +
              '<span class="kpi-label" style="margin:0;">Blast Radius Score</span>' +
              '<span class="impact-score-val">' + (impact ? score + '%' : '...') + '</span>' +
            '</div>' +
            '<div class="progress-track">' +
              '<div class="progress-fill" style="width:' + Math.min(100, score) + '%;background:linear-gradient(90deg,#fb923c,#fbbf24);"></div>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<div class="kpi-label" style="color:var(--accent-orange);">Direct Dependents (' + directList.length + ')</div>' +
            directHtml +
          '</div>' +
          '<div>' +
            '<div class="kpi-label" style="color:var(--accent-rose);">Transitive Dependents (' + transitiveList.length + ')</div>' +
            transitiveHtml +
          '</div>' +
          cyclesHtml;

        const openBtn = document.getElementById('open-selected-file-btn');
        if (openBtn) {
          openBtn.addEventListener('click', function () {
            postMessageFn({ type: 'openFile', payload: { relativePath: node.id } });
          });
        }
      }

      function attachEvents() {
        if (canvas) {
          canvas.addEventListener('mousedown', function (ev) {
            const rect = canvas.getBoundingClientRect();
            const sx = ev.clientX - rect.left;
            const sy = ev.clientY - rect.top;
            const hit = findNodeAt(sx, sy);

            state.drag.startX = sx;
            state.drag.startY = sy;
            state.drag.moved = false;
            if (hit) {
              state.drag.mode = 'node';
              state.drag.node = hit;
            } else {
              state.drag.mode = 'pan';
              state.drag.node = null;
            }
            canvas.classList.add('dragging');
          });

          window.addEventListener('mousemove', function (ev) {
            if (!canvas) {
              return;
            }
            const rect = canvas.getBoundingClientRect();
            const sx = ev.clientX - rect.left;
            const sy = ev.clientY - rect.top;

            if (state.drag.mode === 'pan') {
              const dx = sx - state.drag.startX;
              const dy = sy - state.drag.startY;
              if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
                state.drag.moved = true;
              }
              state.transform.x += dx;
              state.transform.y += dy;
              state.drag.startX = sx;
              state.drag.startY = sy;
              draw();
              return;
            }

            if (state.drag.mode === 'node' && state.drag.node) {
              const dx = sx - state.drag.startX;
              const dy = sy - state.drag.startY;
              if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
                state.drag.moved = true;
              }
              state.drag.node.x += dx / state.transform.scale;
              state.drag.node.y += dy / state.transform.scale;
              state.drag.startX = sx;
              state.drag.startY = sy;
              draw();
              return;
            }

            if (ev.target === canvas) {
              const hit = findNodeAt(sx, sy);
              const nextHover = hit ? hit.id : null;
              if (nextHover !== state.hoveredNodeId) {
                state.hoveredNodeId = nextHover;
                canvas.style.cursor = hit ? 'pointer' : 'grab';
                draw();
              }
              if (tooltipEl) {
                if (hit) {
                  tooltipEl.style.display = 'block';
                  tooltipEl.style.left = Math.min(rect.width - 240, sx + 14) + 'px';
                  tooltipEl.style.top = Math.min(rect.height - 80, sy + 14) + 'px';
                  tooltipEl.innerHTML =
                    '<strong>' + escapeHtml(hit.label) + '</strong><br>' +
                    '<span style="color:var(--text-secondary);">' + escapeHtml(hit.id) + '</span><br>' +
                    '<span>Layer: ' + escapeHtml(hit.layer) + ' &bull; In: ' + hit.incomingCount + ' &bull; Out: ' + hit.outgoingCount + '</span>';
                } else {
                  tooltipEl.style.display = 'none';
                }
              }
            } else if (tooltipEl) {
              tooltipEl.style.display = 'none';
            }
          });

          window.addEventListener('mouseup', function (ev) {
            if (!state.drag.mode) {
              return;
            }
            const wasClick = !state.drag.moved;
            const draggedNode = state.drag.node;
            state.drag.mode = null;
            state.drag.node = null;
            if (canvas) {
              canvas.classList.remove('dragging');
            }
            if (wasClick && ev.target === canvas) {
              if (draggedNode) {
                selectNode(draggedNode.id);
              } else {
                state.selectedNodeId = null;
                state.impactResult = null;
                state.activeCycleIndex = null;
                renderCycleBanner();
                renderInspector();
                draw();
              }
            }
          });

          canvas.addEventListener('wheel', function (ev) {
            ev.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const sx = ev.clientX - rect.left;
            const sy = ev.clientY - rect.top;
            const factor = ev.deltaY < 0 ? 1.12 : 0.89;
            const nextScale = Math.min(4, Math.max(0.15, state.transform.scale * factor));
            const ratio = nextScale / state.transform.scale;
            state.transform.x = sx - (sx - state.transform.x) * ratio;
            state.transform.y = sy - (sy - state.transform.y) * ratio;
            state.transform.scale = nextScale;
            draw();
          }, { passive: false });
        }

        if (searchInputEl) {
          searchInputEl.addEventListener('input', function (ev) {
            state.searchQuery = String(ev.target.value || '').trim().toLowerCase();
            draw();
          });
        }

        document.querySelectorAll('[data-layer-filter]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            document.querySelectorAll('[data-layer-filter]').forEach(function (b) {
              b.classList.remove('active');
            });
            btn.classList.add('active');
            state.activeLayer = btn.getAttribute('data-layer-filter') || 'all';
            draw();
          });
        });

        const zoomInBtn = document.getElementById('graph-zoom-in');
        const zoomOutBtn = document.getElementById('graph-zoom-out');
        const fitBtn = document.getElementById('graph-fit');

        function zoomBy(factor) {
          const size = getCanvasCssSize();
          const cx = size.width / 2;
          const cy = size.height / 2;
          const nextScale = Math.min(4, Math.max(0.15, state.transform.scale * factor));
          const ratio = nextScale / state.transform.scale;
          state.transform.x = cx - (cx - state.transform.x) * ratio;
          state.transform.y = cy - (cy - state.transform.y) * ratio;
          state.transform.scale = nextScale;
          draw();
        }

        if (zoomInBtn) { zoomInBtn.addEventListener('click', function () { zoomBy(1.2); }); }
        if (zoomOutBtn) { zoomOutBtn.addEventListener('click', function () { zoomBy(0.82); }); }
        if (fitBtn) { fitBtn.addEventListener('click', fitToView); }

        if (cycleListEl) {
          cycleListEl.addEventListener('click', function (ev) {
            const target = ev.target.closest('[data-cycle-idx]');
            if (!target) {
              return;
            }
            const idx = Number(target.getAttribute('data-cycle-idx'));
            state.activeCycleIndex = state.activeCycleIndex === idx ? null : idx;
            state.selectedNodeId = null;
            state.impactResult = null;
            renderCycleBanner();
            renderInspector();
            draw();
          });
        }

        if (inspectorEl) {
          inspectorEl.addEventListener('click', function (ev) {
            const target = ev.target.closest('[data-jump-node]');
            if (!target) {
              return;
            }
            const nodeId = target.getAttribute('data-jump-node');
            if (nodeId && state.nodeMap.has(nodeId)) {
              selectNode(nodeId);
            }
          });
        }

        window.addEventListener('resize', function () {
          resizeCanvas();
          draw();
        });
      }

      attachEvents();

      return {
        setGraphData: function (graph) {
          state.rawGraph = graph || { nodes: [], edges: [], circularDependencies: [] };
          state.cycleEdgeKeys = computeCycleEdgeKeys(state.rawGraph.circularDependencies || []);
          state.simNodes = layoutNodes(state.rawGraph.nodes || [], state.rawGraph.edges || []);
          state.nodeMap = new Map(state.simNodes.map(function (n) { return [n.id, n]; }));

          if (state.selectedNodeId && !state.nodeMap.has(state.selectedNodeId)) {
            state.selectedNodeId = null;
            state.impactResult = null;
          }
          state.activeCycleIndex = null;

          resizeCanvas();
          renderCycleBanner();
          renderInspector();
          fitToView();

          if (state.selectedNodeId) {
            postMessageFn({ type: 'analyzeImpact', payload: { targetFile: state.selectedNodeId } });
          }
        },
        setImpactResult: function (impact) {
          state.impactResult = impact;
          renderInspector();
          draw();
        },
        onTabActivated: function () {
          resizeCanvas();
          fitToView();
        }
      };
    }
  `;
}
