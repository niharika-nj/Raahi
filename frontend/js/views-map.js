/* ============================================================================
 * RAAHI View — Interactive SVG Railway Network Map
 * Uses authentic lat/lon coordinates from stations.dat, zoom/pan, route highlight
 * and smooth animated train movement along the selected corridor.
 * ============================================================================ */
(function () {
  const R = window.RAAHI;

  function project(lat, lon) {
    /* India bounding box: lon 68..96.5, lat 8..32.5 -> SVG 900x560 */
    const x = ((lon - 67.5) / (96.8 - 67.5)) * 780 + 60;
    const y = ((32.8 - lat) / (32.8 - 7.5)) * 480 + 40;
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  }

  /* Simplified clean silhouette outline of India for visual geography */
  const INDIA_OUTLINE_LATLON = [
    [32.5, 74.8], [30.5, 77.6], [28.9, 80.1], [27.0, 84.5], [26.8, 88.2],
    [27.8, 92.2], [28.1, 95.8], [26.2, 95.2], [23.8, 93.2], [22.2, 92.5],
    [22.4, 89.2], [21.6, 87.2], [19.8, 85.8], [17.7, 83.3], [15.8, 80.9],
    [13.1, 80.3], [10.4, 79.9], [8.1, 77.5], [9.9, 76.2], [12.9, 74.8],
    [15.4, 73.8], [19.0, 72.8], [21.2, 72.7], [22.8, 69.2], [24.2, 68.8],
    [25.5, 70.5], [27.8, 70.2], [30.0, 73.2], [32.5, 74.8]
  ];

  R.views.map = async function (container) {
    const stations = R.state.stations;
    const trains = R.state.trains;
    const stMap = {};
    stations.forEach(s => { stMap[s.code] = s; });

    let activeTrainNo = R.state.lastRoute?.trainNumber || trains[0]?.trainNumber || 12951;
    let showLabels = true;
    let zoom = 1, panX = 0, panY = 0;

    const indiaPath = INDIA_OUTLINE_LATLON.map(([lat, lon], i) => {
      const [x, y] = project(lat, lon);
      return (i === 0 ? 'M' : 'L') + x + ',' + y;
    }).join(' ') + ' Z';

    function buildSvg() {
      const selTrain = trains.find(t => t.trainNumber === activeTrainNo);

      /* All background corridor edges */
      const allEdges = [];
      const seen = new Set();
      trains.forEach(t => {
        for (let i = 0; i < t.stopCodes.length - 1; i++) {
          const a = t.stopCodes[i], b = t.stopCodes[i + 1];
          const key = a < b ? `${a}-${b}` : `${b}-${a}`;
          if (seen.has(key) || !stMap[a] || !stMap[b]) continue;
          seen.add(key);
          const [x1, y1] = project(stMap[a].lat, stMap[a].lon);
          const [x2, y2] = project(stMap[b].lat, stMap[b].lon);
          allEdges.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--map-track)" stroke-width="1.6" stroke-opacity="0.55"/>`);
        }
      });

      /* Highlighted route path + animated train dot */
      let routePathD = '';
      let routeSvg = '';
      if (selTrain && selTrain.stopCodes.length >= 2) {
        const pts = selTrain.stopCodes.filter(c => stMap[c]).map(c => project(stMap[c].lat, stMap[c].lon));
        routePathD = pts.map(([x, y], i) => (i === 0 ? 'M' : 'L') + x + ',' + y).join(' ');
        routeSvg = `
          <path id="activeRoutePath" d="${routePathD}" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.92"/>
          <circle r="7.5" fill="#fff" stroke="var(--brand-teal)" stroke-width="3">
            <animateMotion dur="8s" repeatCount="indefinite" rotate="auto">
              <mpath href="#activeRoutePath"/>
            </animateMotion>
          </circle>`;
      }

      /* Station nodes */
      const activeSet = new Set(selTrain ? selTrain.stopCodes : []);
      const nodesSvg = stations.map(s => {
        const [x, y] = project(s.lat, s.lon);
        const isActive = activeSet.has(s.code);
        const isEnd = selTrain && (s.code === selTrain.source || s.code === selTrain.destination);
        const r = isEnd ? 7 : (isActive ? 5 : 3.5);
        const fill = isEnd ? 'var(--brand-teal)' : (isActive ? '#38bdf8' : 'var(--map-track)');
        return `
          <g class="map-station-group" data-st-code="${R.esc(s.code)}" style="cursor:pointer;">
            <circle cx="${x}" cy="${y}" r="${r + 5}" fill="transparent"/>
            <circle class="map-station-node" cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="var(--surface)" stroke-width="${isEnd ? 2.5 : 1.5}"/>
            ${(showLabels && (isActive || ['NDLS','MMCT','MAS','HWH','SBC','ADI','GHY','BPL'].includes(s.code))) ? `<text class="map-station-label" x="${x + 9}" y="${y + 3}">${R.esc(s.code)}</text>` : ''}
          </g>`;
      }).join('');

      return `
        <svg id="networkSvg" class="map-svg" viewBox="0 0 900 560" preserveAspectRatio="xMidYMid meet">
          <g id="mapTransform" transform="translate(${panX},${panY}) scale(${zoom})">
            <path d="${indiaPath}" fill="var(--map-land)" stroke="var(--map-border)" stroke-width="1.8"/>
            ${allEdges.join('')}
            ${routeSvg}
            ${nodesSvg}
          </g>
        </svg>`;
    }

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">Railway Network Map</h1>
          <p class="view-subtitle">Interactive vector corridor map using authentic station coordinates. Click any station node or select a train to animate its route.</p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <select id="mapTrainPick" class="select" style="width:auto;min-width:250px;">
            ${trains.map(t => `<option value="${t.trainNumber}" ${t.trainNumber===activeTrainNo?'selected':''}>${t.trainNumber} — ${R.esc(t.trainName)} (${t.source}→${t.destination})</option>`).join('')}
          </select>
          <button id="mapToggleLabels" class="btn btn-secondary btn-sm">Toggle Labels</button>
        </div>
      </div>

      <div class="grid-2" style="grid-template-columns:1.85fr 1fr;align-items:start;">
        <div class="map-stage">
          <div class="map-controls">
            <button class="icon-btn" id="mapZoomIn" title="Zoom In">+</button>
            <button class="icon-btn" id="mapZoomOut" title="Zoom Out">−</button>
            <button class="btn btn-secondary btn-sm" id="mapReset">Reset</button>
          </div>
          <div id="mapContainer" style="width:100%;height:100%;">${buildSvg()}</div>
        </div>

        <div class="flex" style="flex-direction:column;gap:14px;">
          <div class="card" id="mapRouteInfo"></div>
          <div class="card" id="mapStationInfo">
            <h3 class="section-title">Station Inspector</h3>
            <p class="text-sm text-muted">Click any station node on the map to inspect its code, zone, state, and connected train services.</p>
          </div>
        </div>
      </div>
    `;

    function renderRouteCard() {
      const t = trains.find(x => x.trainNumber === activeTrainNo);
      if (!t) return;
      document.getElementById('mapRouteInfo').innerHTML = `
        <div class="flex justify-between items-center mb-1"><span class="tc-num">${t.trainNumber}</span><span class="badge badge-info">${R.esc(t.trainType)}</span></div>
        <h3 style="font-size:1.1rem;">${R.esc(t.trainName)}</h3>
        <div class="text-sm text-muted mt-1">${t.source} (${t.departureTime}) → ${t.destination} (${t.arrivalTime}) · ${t.distanceKm} km · ${t.duration}</div>
        <div class="flex flex-wrap gap-1 mt-2">${t.stopCodes.map(c => `<span class="badge badge-neutral" style="cursor:pointer;" data-st-chip="${R.esc(c)}">${R.esc(c)}</span>`).join('')}</div>
        <div class="flex gap-2 mt-2">
          <button class="btn btn-secondary btn-sm" id="mapOpenExplorer">Timetable</button>
          <button class="btn btn-primary btn-sm" id="mapBookRoute">Book Route</button>
        </div>`;
      document.getElementById('mapOpenExplorer').onclick = () => { R.state.selectedTrainNo = t.trainNumber; R.navigate('explorer'); };
      document.getElementById('mapBookRoute').onclick = () => {
        R.state.bookingDraft.step = 2; R.state.bookingDraft.trainNumber = t.trainNumber;
        R.state.bookingDraft.from = t.source; R.state.bookingDraft.to = t.destination;
        R.state.bookingDraft.classCode = t.classes[0].code; R.navigate('book');
      };
      container.querySelectorAll('[data-st-chip]').forEach(el => {
        el.onclick = () => showStation(el.dataset.stChip);
      });
    }

    function showStation(code) {
      const s = stMap[code];
      if (!s) return;
      const serving = trains.filter(t => t.stopCodes.includes(code));
      document.getElementById('mapStationInfo').innerHTML = `
        <div class="flex justify-between items-center mb-1">
          <span class="tc-num">${R.esc(s.code)}</span>
          <span class="badge badge-neutral">${R.esc(s.zone)} Zone</span>
        </div>
        <h3 style="font-size:1.1rem;">${R.esc(s.name)}</h3>
        <p class="text-xs text-muted mt-1">${R.esc(s.city)}, ${R.esc(s.state)} · (${s.lat.toFixed(2)}°N, ${s.lon.toFixed(2)}°E)</p>
        <div class="text-xs font-bold mt-2 mb-1">Trains Serving ${R.esc(s.code)} (${serving.length})</div>
        <div class="flex" style="flex-direction:column;gap:6px;">
          ${serving.map(t => `<button class="btn btn-ghost btn-sm" style="justify-content:flex-start;border:1px solid var(--divider);" data-sel-map-t="${t.trainNumber}"><span class="font-mono font-bold">${t.trainNumber}</span> ${R.esc(t.trainName)}</button>`).join('')}
        </div>`;
      container.querySelectorAll('[data-sel-map-t]').forEach(b => {
        b.onclick = () => {
          activeTrainNo = Number(b.dataset.selMapT);
          document.getElementById('mapTrainPick').value = activeTrainNo;
          refreshMap();
        };
      });
    }

    function bindMapInteractions() {
      const svg = document.getElementById('networkSvg');
      let dragging = false, sx = 0, sy = 0;
      svg.onmousedown = (e) => { dragging = true; sx = e.clientX - panX; sy = e.clientY - panY; };
      window.onmousemove = (e) => {
        if (!dragging) return;
        panX = e.clientX - sx; panY = e.clientY - sy;
        const g = document.getElementById('mapTransform');
        if (g) g.setAttribute('transform', `translate(${panX},${panY}) scale(${zoom})`);
      };
      window.onmouseup = () => { dragging = false; };
      container.querySelectorAll('[data-st-code]').forEach(el => {
        el.onclick = (e) => { e.stopPropagation(); showStation(el.dataset.stCode); };
      });
    }

    function refreshMap() {
      document.getElementById('mapContainer').innerHTML = buildSvg();
      bindMapInteractions();
      renderRouteCard();
    }

    renderRouteCard();
    bindMapInteractions();

    document.getElementById('mapTrainPick').onchange = (e) => { activeTrainNo = Number(e.target.value); refreshMap(); };
    document.getElementById('mapToggleLabels').onclick = () => { showLabels = !showLabels; refreshMap(); };
    document.getElementById('mapZoomIn').onclick = () => { zoom = Math.min(2.8, zoom + 0.25); refreshMap(); };
    document.getElementById('mapZoomOut').onclick = () => { zoom = Math.max(0.7, zoom - 0.25); refreshMap(); };
    document.getElementById('mapReset').onclick = () => { zoom = 1; panX = 0; panY = 0; refreshMap(); };
  };
})();
