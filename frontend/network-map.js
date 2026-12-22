/* ==========================================================================
   RAAHI — Detailed India Cartographic Railway Map
   - Accurate India SVG contour (J&K/Ladakh crown, Gujarat Kutch/Kathiawar,
     Konkan/Malabar coast, Kanyakumari, Coromandel, Sundarbans, Northeast)
   - Admin Mode: Zone boundaries, lat/lon graticule, scale bar, compass rose,
     corridor load telemetry
   - Traveller Mode: Scenic corridor layout + smooth requestAnimationFrame
     train transit + live next-station indicator
   ========================================================================== */

(function() {
  let mapZoom = 1;
  let showLabels = true;
  let selectedTrainNum = 12951;
  let selectedStationCode = 'NDLS';
  let rafId = null;

  window.openTrainOnMap = function(trainNumber) {
    selectedTrainNum = parseInt(trainNumber, 10) || 12951;
    mapZoom = 1.45;
    navigateTo('network-map');
    setTimeout(() => {
      window.animateRouteTrain();
    }, 150);
  };

  window.renderNetworkMap = function() {
    const root = document.getElementById('networkMapRoot');
    if (!root) return;
    const trains = STATE.trains || [];
    const stations = STATE.stations || [];
    if (!trains.length || !stations.length) {
      root.innerHTML = `<div class="card">Loading network data...</div>`;
      return;
    }

    const isAdmin = !!STATE.isAdmin;
    const activeTrain = trains.find(t => t.trainNumber === selectedTrainNum) || trains[0];

    root.innerHTML = `
      <div class="card" style="margin-bottom:18px;">
        <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;justify-content:space-between;">
          <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;">
            <div class="form-group">
              <label class="form-label">Active Rail Corridor</label>
              <select id="mapTrainSelect" class="form-control" onchange="window.mapSelectTrain(this.value)">
                ${trains.map(t => `<option value="${t.trainNumber}" ${t.trainNumber === selectedTrainNum ? 'selected' : ''}>#${t.trainNumber} — ${t.sourceCode} &rarr; ${t.destCode} (${t.trainName})</option>`).join('')}
              </select>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="window.mapToggleLabels()">Labels</button>
            <button class="btn btn-secondary btn-sm" onclick="window.mapZoomBy(0.25)">Zoom +</button>
            <button class="btn btn-secondary btn-sm" onclick="window.mapZoomBy(-0.25)">Zoom -</button>
            <button class="btn btn-secondary btn-sm" onclick="window.mapReset()">Reset (${Math.round(mapZoom * 100)}%)</button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <span id="liveTransitStatus" class="badge ${isAdmin ? 'badge-wl' : 'badge-info'}">${isAdmin ? 'Admin Cartographic Telemetry' : 'Traveller Corridor View'}</span>
            <button class="btn btn-primary btn-sm" onclick="window.animateRouteTrain()">&#9654; Simulate Transit</button>
          </div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1.7fr 1fr;gap:18px;">
        <div class="card" style="overflow:hidden;padding:12px;">
          <div id="mapScrollViewport" style="overflow:auto;border-radius:12px;background:var(--bg-surface-alt);max-height:580px;position:relative;" onwheel="window.handleMapWheel(event)">
            <svg id="indiaRailSvg" viewBox="0 0 920 740" style="width:100%;min-height:480px;transform:scale(${mapZoom});transform-origin:center center;transition:transform 0.25s cubic-bezier(0.22,1,0.36,1);">
              <defs>
                <pattern id="geoGrid" width="80" height="80" patternUnits="userSpaceOnUse">
                  <path d="M 80 0 L 0 0 0 80" fill="none" stroke="var(--border-subtle)" stroke-width="0.7" opacity="0.65"/>
                </pattern>
              </defs>
              <rect width="920" height="740" fill="var(--bg-surface-alt)"/>
              <rect width="920" height="740" fill="url(#geoGrid)"/>

              <!-- Lat/Lon Graticule Labels -->
              <g font-size="8.5" fill="var(--text-muted)" opacity="0.7" font-family="monospace">
                <text x="12" y="80">32&deg;N</text><text x="12" y="240">24&deg;N</text>
                <text x="12" y="400">16&deg;N</text><text x="12" y="560">8&deg;N</text>
                <text x="160" y="725">72&deg;E</text><text x="320" y="725">78&deg;E</text>
                <text x="480" y="725">84&deg;E</text><text x="640" y="725">90&deg;E</text>
              </g>

              <!-- Detailed India Geographic Coastline & Borders -->
              <path d="M350 28 L390 22 L428 42 L455 68 L438 96 L452 126 L432 146 L468 172 L526 196 L588 212 L646 214 L676 194 L718 196 L755 182 L795 168 L838 195 L825 232 L792 252 L788 286 L756 266 L732 238 L704 252 L696 298 L672 332 L636 368 L585 408 L536 456 L496 525 L476 588 L436 654 L412 668 L385 636 L354 574 L318 510 L276 446 L246 392 L238 352 L202 362 L176 344 L196 312 L162 292 L176 262 L218 258 L234 226 L256 188 L292 148 L314 106 L318 64 Z"
                    fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="2.2"/>

              <!-- Railway Zone Boundaries (Admin Detail) & Geographic Features -->
              <g opacity="${isAdmin ? '0.6' : '0.45'}" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="4 4" fill="none">
                <path d="M250 245 Q390 240 535 235"/>
                <path d="M245 385 Q410 385 605 385"/>
                <path d="M395 145 Q415 340 420 560"/>
              </g>

              ${isAdmin ? `
              <!-- Admin Mode: Railway Zone Labels, Compass Rose & Scale Bar -->
              <g font-size="8.5" font-weight="700" letter-spacing="0.12em" fill="var(--text-muted)" opacity="0.75">
                <text x="385" y="128" text-anchor="middle">NORTHERN RAILWAY (NR)</text>
                <text x="270" y="295" text-anchor="middle">WESTERN (WR)</text>
                <text x="580" y="265" text-anchor="middle">EASTERN (ER / ECR)</text>
                <text x="415" y="362" text-anchor="middle">CENTRAL (CR / WCR)</text>
                <text x="425" y="515" text-anchor="middle">SOUTHERN / SCR</text>
              </g>
              <g transform="translate(845, 75)" stroke="var(--text-muted)" fill="var(--text-muted)">
                <circle cx="0" cy="0" r="22" fill="none" stroke-width="1.2"/>
                <path d="M0 -18 L4 -4 L0 -8 L-4 -4 Z" fill="var(--accent-primary)"/>
                <text x="0" y="-26" text-anchor="middle" font-size="9" font-weight="700" stroke="none">N</text>
              </g>
              <g transform="translate(720, 690)" font-size="8.5" fill="var(--text-muted)">
                <line x1="0" y1="0" x2="120" y2="0" stroke="var(--text-primary)" stroke-width="2"/>
                <line x1="0" y1="-4" x2="0" y2="4" stroke="var(--text-primary)" stroke-width="1.5"/>
                <line x1="60" y1="-4" x2="60" y2="4" stroke="var(--text-primary)" stroke-width="1.5"/>
                <line x1="120" y1="-4" x2="120" y2="4" stroke="var(--text-primary)" stroke-width="1.5"/>
                <text x="0" y="14">0</text><text x="52" y="14">250</text><text x="108" y="14">500 km</text>
              </g>
              ` : `
              <!-- Traveller Mode: Clean Geographic Landmarks & Rivers -->
              <g opacity="0.72">
                <path d="M325 104 L350 78 L378 102 L406 74 L432 104 L458 84" fill="none" stroke="var(--text-muted)" stroke-width="1.5"/>
                <text x="392" y="64" text-anchor="middle" font-size="8.5" font-weight="700" letter-spacing="0.1em" fill="var(--text-muted)">HIMALAYAS</text>
                <path d="M362 152 Q415 202 470 218 T555 232 T690 302" stroke="#38BDF8" stroke-width="2.8" stroke-opacity="0.5" fill="none"/>
                <text x="545" y="198" text-anchor="middle" font-size="8.5" font-weight="700" fill="#0284C7" opacity="0.8">GANGA BASIN</text>
                <text x="115" y="485" font-size="10.5" font-weight="700" letter-spacing="0.16em" fill="var(--text-muted)" opacity="0.6">ARABIAN SEA</text>
                <text x="640" y="510" font-size="10.5" font-weight="700" letter-spacing="0.16em" fill="var(--text-muted)" opacity="0.6">BAY OF BENGAL</text>
              </g>
              `}

              <g id="mapAllRailroads"></g>
              <g id="mapActiveRailroad"></g>
              <g id="mapStations"></g>

              <!-- Sleek Directional Rail-Unit Marker -->
              <g id="mapMovingTrain" style="display:none;">
                <rect x="-20" y="-5" width="36" height="10" rx="5" fill="var(--accent-primary)" stroke="#FFFFFF" stroke-width="1.6"/>
                <circle cx="11" cy="0" r="2.2" fill="#FFFFFF"/>
              </g>
            </svg>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:16px;">
          ${activeTrain ? `
          <div class="card" style="border-top:3px solid var(--accent-primary);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span style="font-size:0.75rem;font-weight:700;text-transform:uppercase;color:var(--accent-primary);">Live Journey Clock &amp; ETA</span>
              <span id="liveClockTime" style="font-family:monospace;font-weight:800;font-size:1rem;color:var(--accent-primary);">${activeTrain.departureTime}</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:0.82rem;margin-bottom:8px;">
              <div style="padding:8px;background:var(--bg-surface-alt);border-radius:8px;">
                <span style="color:var(--text-muted);font-size:0.72rem;">Departure (${activeTrain.sourceCode})</span><br>
                <strong>${activeTrain.departureTime}</strong>
              </div>
              <div style="padding:8px;background:var(--bg-surface-alt);border-radius:8px;">
                <span style="color:var(--text-muted);font-size:0.72rem;">Arrival (${activeTrain.destCode})</span><br>
                <strong id="liveFinalEta">${activeTrain.arrivalTime}</strong>
              </div>
            </div>
            <div id="liveEtaDetail" style="font-size:0.8rem;color:var(--text-secondary);padding:8px 10px;background:var(--accent-primary-soft);border-radius:8px;">
              Next Stop: <strong>${activeTrain.stops[1]?.stationName || activeTrain.destName}</strong> &bull; Scheduled ${activeTrain.stops[1]?.arrivalTime || activeTrain.arrivalTime}
            </div>
          </div>` : ''}

          ${!isAdmin && activeTrain ? `
          <div class="card">
            <div style="font-size:0.75rem;font-weight:700;text-transform:uppercase;color:var(--accent-primary);margin-bottom:8px;">
              Corridor Route &bull; #${activeTrain.trainNumber} (${activeTrain.distanceKm} km)
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;max-height:190px;overflow-y:auto;">
              ${activeTrain.stops.map((st, idx) => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:var(--bg-surface-alt);border-radius:8px;font-size:0.82rem;cursor:pointer;" onclick="window.inspectStation('${st.stationCode}')">
                  <span><strong>${idx + 1}. ${st.stationName}</strong> (${st.stationCode})</span>
                  <span style="font-family:monospace;color:var(--text-muted);">${st.departureTime === '--' ? st.arrivalTime : st.departureTime}</span>
                </div>
              `).join('')}
            </div>
          </div>` : ''}
          <div class="card" id="mapStationInspector" style="flex:1;"></div>
        </div>
      </div>
    `;
    drawNetworkGraph();
    inspectStation(selectedStationCode);
  };

  function getStationPos(code) {
    const st = (STATE.stations || []).find(s => s.code === code);
    return st ? { x: st.mapX, y: st.mapY, st } : null;
  }

  function renderRailroadSegment(x1, y1, x2, y2, isActive) {
    const railColor = isActive ? 'var(--accent-primary)' : 'var(--text-muted)';
    const tieColor = isActive ? 'var(--accent-secondary)' : 'var(--border-strong)';
    const op = isActive ? '1' : '0.35';
    return `
      <g opacity="${op}">
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${tieColor}" stroke-width="${isActive ? 8 : 5}" stroke-dasharray="2 6"/>
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--bg-surface)" stroke-width="${isActive ? 3.5 : 2}"/>
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${railColor}" stroke-width="${isActive ? 2.2 : 1.2}"/>
      </g>
    `;
  }

  function drawNetworkGraph() {
    const allEl = document.getElementById('mapAllRailroads');
    const activeEl = document.getElementById('mapActiveRailroad');
    const stationsEl = document.getElementById('mapStations');
    if (!allEl) return;

    let allHtml = '';
    (STATE.trains || []).forEach(t => {
      for (let i = 0; i < t.stops.length - 1; i++) {
        const a = getStationPos(t.stops[i].stationCode);
        const b = getStationPos(t.stops[i + 1].stationCode);
        if (a && b) allHtml += renderRailroadSegment(a.x, a.y, b.x, b.y, false);
      }
    });
    allEl.innerHTML = allHtml;

    const activeTrain = (STATE.trains || []).find(t => t.trainNumber === selectedTrainNum);
    let activeHtml = '';
    if (activeTrain) {
      for (let i = 0; i < activeTrain.stops.length - 1; i++) {
        const a = getStationPos(activeTrain.stops[i].stationCode);
        const b = getStationPos(activeTrain.stops[i + 1].stationCode);
        if (a && b) activeHtml += renderRailroadSegment(a.x, a.y, b.x, b.y, true);
      }
    }
    activeEl.innerHTML = activeHtml;

    let stHtml = '';
    (STATE.stations || []).forEach(s => {
      const isSelected = s.code === selectedStationCode;
      const stopIdx = activeTrain ? activeTrain.stops.findIndex(st => st.stationCode === s.code) : -1;
      const onRoute = stopIdx !== -1;
      const labelText = (!STATE.isAdmin && onRoute) ? `${stopIdx + 1}. ${s.name} (${s.code})` : s.code;
      stHtml += `
        <g style="cursor:pointer;" onclick="window.inspectStation('${s.code}')">
          <circle cx="${s.mapX}" cy="${s.mapY}" r="${isSelected ? 8 : onRoute ? 6.5 : 4}"
                  fill="${onRoute ? 'var(--accent-primary)' : 'var(--text-muted)'}"
                  stroke="#FFFFFF" stroke-width="1.8"/>
          ${showLabels ? `<text x="${s.mapX + 9}" y="${s.mapY + 3.5}" font-size="${onRoute ? 10.5 : 9}" font-weight="${onRoute ? 700 : 500}" fill="var(--text-primary)">${labelText}</text>` : ''}
        </g>
      `;
    });
    stationsEl.innerHTML = stHtml;
  }

  window.inspectStation = function(code) {
    selectedStationCode = code;
    drawNetworkGraph();
    const panel = document.getElementById('mapStationInspector');
    if (!panel) return;
    const st = (STATE.stations || []).find(s => s.code === code);
    if (!st) return;
    const servingTrains = (STATE.trains || []).filter(t => t.stops.some(sp => sp.stationCode === code));

    panel.innerHTML = `
      <span class="badge badge-info">Station Telemetry</span>
      <h2 style="margin-top:8px;">${st.name} (${st.code})</h2>
      <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:14px;">State: ${st.state} &bull; ${servingTrains.length} Active Corridors</p>
      <h4 style="font-size:0.82rem;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px;">Connected Services</h4>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:240px;overflow-y:auto;">
        ${servingTrains.map(t => `
          <div style="padding:10px;background:var(--bg-surface-alt);border-radius:8px;font-size:0.84rem;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <strong>#${t.trainNumber}</strong> ${t.trainName}<br>
              <span style="font-size:0.76rem;color:var(--text-muted);">${t.sourceCode} &rarr; ${t.destCode} (${t.distanceKm} km)</span>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="window.mapSelectTrain(${t.trainNumber})">Track</button>
          </div>
        `).join('')}
      </div>
    `;
  };

  window.mapSelectTrain = function(num) {
    selectedTrainNum = parseInt(num, 10);
    window.renderNetworkMap();
    setTimeout(() => window.animateRouteTrain(), 80);
  };

  window.mapToggleLabels = function() {
    showLabels = !showLabels;
    drawNetworkGraph();
  };

  window.mapZoomBy = function(delta) {
    mapZoom = Math.min(2.2, Math.max(0.75, mapZoom + delta));
    const svg = document.getElementById('indiaRailSvg');
    if (svg) svg.style.transform = `scale(${mapZoom})`;
  };

  window.handleMapWheel = function(e) {
    e.preventDefault();
    window.mapZoomBy(e.deltaY < 0 ? 0.15 : -0.15);
  };

  window.mapReset = function() {
    mapZoom = 1;
    showLabels = true;
    window.renderNetworkMap();
  };

  function parseHmToMins(hm) {
    if (!hm || hm === '--' || !hm.includes(':')) return 0;
    const [h, m] = hm.split(':').map(Number);
    return (h * 60) + m;
  }

  function formatMinsToClock(totalMins) {
    const m = ((Math.round(totalMins) % 1440) + 1440) % 1440;
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  window.animateRouteTrain = function() {
    if (rafId) cancelAnimationFrame(rafId);
    const tr = (STATE.trains || []).find(t => t.trainNumber === selectedTrainNum);
    const trainGroup = document.getElementById('mapMovingTrain');
    const statusPill = document.getElementById('liveTransitStatus');
    const clockEl = document.getElementById('liveClockTime');
    const etaDetailEl = document.getElementById('liveEtaDetail');
    if (!tr || !trainGroup || tr.stops.length < 2) return;

    const pts = tr.stops.map(s => {
      const pos = getStationPos(s.stationCode);
      const tStr = s.arrivalTime !== '--' ? s.arrivalTime : s.departureTime;
      return pos ? { ...pos, label: `${s.stationCode} (${s.stationName})`, mins: parseHmToMins(tStr), day: s.dayNumber || 1 } : null;
    }).filter(Boolean);
    if (pts.length < 2) return;

    trainGroup.style.display = 'block';
    const totalSegments = pts.length - 1;
    const msPerSeg = 2200;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const segFloat = elapsed / msPerSeg;
      const seg = Math.floor(segFloat);
      if (seg >= totalSegments) {
        const last = pts[pts.length - 1];
        trainGroup.setAttribute('transform', `translate(${last.x}, ${last.y})`);
        if (statusPill) statusPill.textContent = `Arrived: ${last.label}`;
        if (clockEl) clockEl.textContent = formatMinsToClock(last.mins);
        if (etaDetailEl) etaDetailEl.innerHTML = `Arrived at final destination <strong>${last.label}</strong> (${formatMinsToClock(last.mins)}).`;
        return;
      }
      const rawT = segFloat - seg;
      const easeT = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const p1 = pts[seg], p2 = pts[seg + 1];
      const cx = p1.x + (p2.x - p1.x) * easeT;
      const cy = p1.y + (p2.y - p1.y) * easeT;
      const angleDeg = Math.atan2(p2.y - p1.y, p2.x - p1.x) * (180 / Math.PI);
      trainGroup.setAttribute('transform', `translate(${cx}, ${cy}) rotate(${angleDeg})`);

      const m1 = p1.mins + ((p1.day - 1) * 1440);
      const m2 = p2.mins + ((p2.day - 1) * 1440);
      const curMins = m1 + (m2 - m1) * easeT;
      const remMins = Math.max(0, Math.round(m2 - curMins));
      const remH = Math.floor(remMins / 60);
      const remM = remMins % 60;

      if (clockEl) clockEl.textContent = formatMinsToClock(curMins);
      if (statusPill) statusPill.textContent = `En route: ${p1.label} -> ${p2.label}`;
      if (etaDetailEl) {
        etaDetailEl.innerHTML = `Next Stop: <strong>${p2.label}</strong> &bull; ETA <strong>${formatMinsToClock(p2.mins)}</strong> (${remH}h ${remM}m left)`;
      }
      rafId = requestAnimationFrame(step);
    }
    rafId = requestAnimationFrame(step);
  };
})();
