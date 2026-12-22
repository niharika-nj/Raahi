/* ============================================================================
 * RAAHI Views — Overview Landing Page, Find Trains, Train Explorer
 * ============================================================================ */
(function () {
  const R = window.RAAHI;

  function stationDatalist() {
    return `<datalist id="raahiStations">${R.state.stations.map(s =>
      `<option value="${R.esc(s.code)}">${R.esc(s.name)} — ${R.esc(s.city)}</option>`
    ).join('')}</datalist>`;
  }

  /* --------------------------------------------------------------------------
   * 1. OVERVIEW / LANDING PAGE
   * -------------------------------------------------------------------------- */
  R.views.overview = async function (container) {
    const ov = await R.api.get('/api/overview');
    R.state.overview = ov;
    const m = ov.metrics;
    const sp = R.state.searchParams;

    const popular = [
      { from: 'MMCT', to: 'NDLS', tag: 'Rajdhani Corridor · 1384 km' },
      { from: 'NDLS', to: 'BSB',  tag: 'Vande Bharat · 8h 00m' },
      { from: 'HWH',  to: 'NDLS', tag: 'Eastern Trunk · 1449 km' },
      { from: 'SBC',  to: 'NDLS', tag: 'Deccan Express · 2395 km' }
    ];

    container.innerHTML = `
      ${stationDatalist()}
      <section class="hero">
        <div class="hero-bg"></div>
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <div class="hero-pill">● Pure C Backend · Live File Persistence · Data Structures Lab</div>
          <h1>Your next journey starts here.</h1>
          <p>Discover trains, explore routes, manage reservations, and follow your waiting-list status with a smarter railway reservation experience built on C programming.</p>
          <div class="hero-actions">
            <button class="btn btn-primary btn-lg" data-go="trains">${R.Icons.search} Explore Trains</button>
            <button class="btn btn-secondary btn-lg" style="background:rgba(255,255,255,0.14);color:#fff;border-color:rgba(255,255,255,0.28);" data-go="pnr">${R.Icons.pnr} Track Your Booking</button>
          </div>
        </div>
        <svg class="hero-track-anim" viewBox="0 0 900 22" preserveAspectRatio="none" aria-hidden="true">
          <line x1="0" y1="16" x2="900" y2="16" stroke="rgba(255,255,255,0.28)" stroke-width="2" stroke-dasharray="10 8"/>
          <g>
            <rect x="0" y="6" width="68" height="9" rx="4" fill="#5eead4"/>
            <rect x="10" y="8" width="12" height="4" rx="1" fill="#0b2540"/>
            <rect x="27" y="8" width="12" height="4" rx="1" fill="#0b2540"/>
            <rect x="44" y="8" width="12" height="4" rx="1" fill="#0b2540"/>
            <animateTransform attributeName="transform" type="translate" from="-90 0" to="920 0" dur="9s" repeatCount="indefinite"/>
          </g>
        </svg>
      </section>

      <section class="search-panel">
        <form id="heroSearchForm" class="search-grid">
          <div class="field">
            <label for="hsFrom">From Station</label>
            <input id="hsFrom" class="input" list="raahiStations" placeholder="e.g. NDLS" value="${R.esc(sp.from)}">
          </div>
          <button type="button" id="hsSwap" class="swap-btn" title="Swap Stations" aria-label="Swap Stations">${R.Icons.swap}</button>
          <div class="field">
            <label for="hsTo">To Station</label>
            <input id="hsTo" class="input" list="raahiStations" placeholder="e.g. BSB" value="${R.esc(sp.to)}">
          </div>
          <div class="field">
            <label for="hsDate">Journey Date</label>
            <input id="hsDate" type="date" class="input" value="${R.esc(sp.date)}">
          </div>
          <div class="field">
            <label for="hsClass">Travel Class</label>
            <select id="hsClass" class="select">
              <option value="ALL">All Classes</option>
              <option value="1A">AC First (1A)</option>
              <option value="2A">AC 2-Tier (2A)</option>
              <option value="3A">AC 3-Tier (3A)</option>
              <option value="SL">Sleeper (SL)</option>
              <option value="CC">Chair Car (CC)</option>
              <option value="EC">Exec Chair (EC)</option>
            </select>
          </div>
          <div class="field">
            <label for="hsPax">Passengers</label>
            <select id="hsPax" class="select">
              ${[1,2,3,4,5,6].map(n => `<option value="${n}">${n}</option>`).join('')}
            </select>
          </div>
          <div class="flex gap-1">
            <button type="submit" class="btn btn-primary" style="height:40px;">Search</button>
            <button type="button" id="hsClear" class="btn btn-secondary" style="height:40px;" title="Clear Search">Clear</button>
          </div>
        </form>
      </section>

      <!-- Live Metrics Calculated by C Backend -->
      <section class="grid-6 mb-3">
        <div class="metric-card">
          <div class="metric-top"><span class="metric-label">Total Trains</span><span class="metric-icon">${R.Icons.train}</span></div>
          <div class="metric-value">${m.totalTrains}</div>
          <div class="metric-hint">${m.totalStations} mapped stations</div>
        </div>
        <div class="metric-card">
          <div class="metric-top"><span class="metric-label">Available Seats</span><span class="metric-icon">${R.Icons.seat}</span></div>
          <div class="metric-value">${m.availableSeats}</div>
          <div class="metric-hint">of ${m.totalSeats} coach berths</div>
        </div>
        <div class="metric-card">
          <div class="metric-top"><span class="metric-label">Confirmed</span><span class="metric-icon">${R.Icons.check}</span></div>
          <div class="metric-value">${m.confirmedReservations}</div>
          <div class="metric-hint">Active CNF bookings</div>
        </div>
        <div class="metric-card">
          <div class="metric-top"><span class="metric-label">Waiting List</span><span class="metric-icon">${R.Icons.clock}</span></div>
          <div class="metric-value" style="color:var(--brand-amber);">${m.waitingListCount}</div>
          <div class="metric-hint">FIFO queue depth</div>
        </div>
        <div class="metric-card">
          <div class="metric-top"><span class="metric-label">Cancelled</span><span class="metric-icon">${R.Icons.cancel}</span></div>
          <div class="metric-value">${m.cancelledTickets}</div>
          <div class="metric-hint">Processed in C</div>
        </div>
        <div class="metric-card">
          <div class="metric-top"><span class="metric-label">Passengers</span><span class="metric-icon">${R.Icons.users}</span></div>
          <div class="metric-value">${m.totalPassengers}</div>
          <div class="metric-hint">Linked-list nodes</div>
        </div>
      </section>

      <!-- Popular Routes -->
      <section class="mb-3">
        <div class="flex justify-between items-center mb-2">
          <h2 class="section-title" style="margin:0;">Popular Corridors</h2>
          <button class="btn btn-ghost btn-sm" data-go="map">Open Network Map ${R.Icons.arrowRight}</button>
        </div>
        <div class="grid-4">
          ${popular.map(p => `
            <div class="route-chip-card" data-route="${p.from}:${p.to}">
              <div>
                <div class="route-codes">${p.from} <span class="arrow">→</span> ${p.to}</div>
                <div class="route-names">${R.esc(R.stationName(p.from))} to ${R.esc(R.stationName(p.to))}</div>
                <div class="text-xs text-muted mt-1">${p.tag}</div>
              </div>
              <span style="color:var(--accent-text);">${R.Icons.arrowRight}</span>
            </div>`).join('')}
        </div>
      </section>

      <!-- Featured Trains + Station Dusk Editorial -->
      <section class="grid-2 mb-3">
        <div class="card">
          <div class="flex justify-between items-center mb-2">
            <h2 class="section-title" style="margin:0;">Featured Services</h2>
            <button class="btn btn-ghost btn-sm" data-go="trains">View All</button>
          </div>
          <div class="flex" style="flex-direction:column;gap:10px;">
            ${R.state.trains.slice(0, 4).map(t => `
              <div class="flex justify-between items-center" style="padding:10px 12px;border:1px solid var(--divider);border-radius:var(--radius-sm);cursor:pointer;" data-open-train="${t.trainNumber}">
                <div>
                  <div class="flex items-center gap-1"><span class="tc-num">${t.trainNumber}</span> <strong class="text-sm">${R.esc(t.trainName)}</strong></div>
                  <div class="text-xs text-muted mt-1">${t.source} (${t.departureTime}) → ${t.destination} (${t.arrivalTime}) · ${t.duration}</div>
                </div>
                <span class="badge badge-info">${R.esc(t.trainType)}</span>
              </div>`).join('')}
          </div>
        </div>

        <div class="editorial-card">
          <img src="assets/station-dusk.jpg" alt="Modern railway station platform at dusk">
          <div class="editorial-body">
            <span class="eyebrow" style="background:rgba(45,212,191,0.22);color:#99f6e4;">Live FIFO Queue Demo</span>
            <h3 style="font-size:1.35rem;color:#fff;margin-bottom:6px;">Watch Waiting-List Promotion Happen in Real Time</h3>
            <p class="text-sm" style="color:rgba(241,245,249,0.88);margin-bottom:14px;">Train 22436 Vande Bharat (CC) is pre-filled with confirmed seats and ${R.state.waitingCount} waitlisted passengers in C. Cancel any confirmed seat and watch the FIFO queue auto-promote.</p>
            <div class="flex gap-2 flex-wrap">
              <button class="btn btn-primary btn-sm" data-go="waiting">Open Waiting List Tracker</button>
              <button class="btn btn-secondary btn-sm" style="background:rgba(255,255,255,0.16);color:#fff;border-color:rgba(255,255,255,0.3);" data-go="tests">Run Live Demo Flow</button>
            </div>
          </div>
        </div>
      </section>

      <!-- How RAAHI Works + Data Structures -->
      <section class="grid-2 mb-3">
        <div class="card">
          <h2 class="section-title">How RAAHI Works</h2>
          <div class="grid-2" style="gap:12px;">
            ${[
              ['01', 'Search & Filter', 'Query trains via Linear/Binary Search and sort with Bubble or Selection Sort in C.'],
              ['02', 'Reserve or Waitlist', 'Available berths allocate instantly (CNF). Full coaches enqueue into the FIFO Waiting List.'],
              ['03', 'Cancel & Auto-Promote', 'Cancelling a confirmed ticket releases the seat and promotes the front eligible WL node.'],
              ['04', 'Persist to Disk', 'Every mutation atomically saves to binary .dat files using safe C file handling.']
            ].map(([n, title, desc]) => `
              <div style="padding:12px;border-radius:var(--radius-sm);background:var(--surface-muted);">
                <div class="font-mono text-xs font-bold" style="color:var(--accent-text);">STEP ${n}</div>
                <div class="font-bold text-sm mt-1">${title}</div>
                <p class="text-xs text-muted mt-1">${desc}</p>
              </div>`).join('')}
          </div>
        </div>

        <div class="card">
          <div class="flex justify-between items-center mb-2">
            <h2 class="section-title" style="margin:0;">Data Structures Powering RAAHI</h2>
            <button class="btn btn-ghost btn-sm" data-go="ds-lab">Explore Lab ${R.Icons.arrowRight}</button>
          </div>
          <div class="flex flex-wrap gap-2 mb-2">
            <span class="badge badge-info">Arrays · O(1) Access</span>
            <span class="badge badge-cnf">FIFO Queue · WL Engine</span>
            <span class="badge badge-rac">Linked List · Passengers</span>
            <span class="badge badge-wl">Binary Search · O(log n)</span>
            <span class="badge badge-neutral">Bubble &amp; Selection Sort</span>
            <span class="badge badge-neutral">Structs &amp; File I/O</span>
          </div>
          <h3 class="text-sm font-bold mt-2 mb-1">Recent Backend Activity</h3>
          <div>
            ${(ov.recentActivity || []).slice(0, 4).map(ev => `
              <div class="activity-item" style="padding:8px 0;">
                ${R.statusBadge(ev.status)}
                <div>
                  <div class="text-sm">${R.esc(ev.message)}</div>
                  <div class="text-xs text-muted">${R.esc(ev.timestamp)}</div>
                </div>
              </div>`).join('') || '<p class="text-xs text-muted">No recent events yet.</p>'}
          </div>
        </div>
      </section>
    `;

    // Wire interactions
    container.querySelectorAll('[data-go]').forEach(el => {
      el.onclick = () => R.navigate(el.dataset.go);
    });
    container.querySelectorAll('[data-open-train]').forEach(el => {
      el.onclick = () => {
        R.state.selectedTrainNo = Number(el.dataset.openTrain);
        R.navigate('explorer');
      };
    });
    container.querySelectorAll('[data-route]').forEach(el => {
      el.onclick = () => {
        const [from, to] = el.dataset.route.split(':');
        R.state.searchParams.from = from;
        R.state.searchParams.to = to;
        R.state.searchParams.q = '';
        R.navigate('trains');
      };
    });
    document.getElementById('hsSwap').onclick = () => {
      const f = document.getElementById('hsFrom'), t = document.getElementById('hsTo');
      const tmp = f.value; f.value = t.value; t.value = tmp;
    };
    document.getElementById('hsClear').onclick = () => {
      document.getElementById('hsFrom').value = '';
      document.getElementById('hsTo').value = '';
      document.getElementById('hsClass').value = 'ALL';
      R.state.searchParams.from = ''; R.state.searchParams.to = ''; R.state.searchParams.q = ''; R.state.searchParams.cls = 'ALL';
    };
    document.getElementById('heroSearchForm').onsubmit = (e) => {
      e.preventDefault();
      R.state.searchParams.from = document.getElementById('hsFrom').value.trim().toUpperCase();
      R.state.searchParams.to = document.getElementById('hsTo').value.trim().toUpperCase();
      R.state.searchParams.date = document.getElementById('hsDate').value;
      R.state.searchParams.cls = document.getElementById('hsClass').value;
      R.state.bookingDraft.paxCount = Number(document.getElementById('hsPax').value) || 1;
      R.state.searchParams.q = '';
      R.navigate('trains');
    };
  };

  /* --------------------------------------------------------------------------
   * 2. FIND TRAINS
   * -------------------------------------------------------------------------- */
  R.views.trains = async function (container) {
    const sp = R.state.searchParams;
    const qs = new URLSearchParams({
      from: sp.from || '', to: sp.to || '', q: sp.q || '',
      class: sp.cls || 'ALL', sort: sp.sort || 'number', algo: sp.algo || 'bubble'
    });
    const data = await R.api.get('/api/trains/search?' + qs.toString());

    container.innerHTML = `
      ${stationDatalist()}
      <div class="view-header">
        <div>
          <h1 class="view-title">Find Trains</h1>
          <p class="view-subtitle">Live search &amp; sorting executed by the C backend (${R.esc(data.sortAlgo)} sort: <strong>${data.comparisons}</strong> comparisons, <strong>${data.swaps}</strong> swaps).</p>
        </div>
        <span class="badge badge-info">${data.count} train${data.count === 1 ? '' : 's'} found</span>
      </div>

      <form id="trainFilterForm" class="card mb-3">
        <div class="grid-4" style="gap:12px;">
          <div class="field">
            <label>From Station</label>
            <input id="tfFrom" class="input" list="raahiStations" placeholder="Code e.g. NDLS" value="${R.esc(sp.from)}">
          </div>
          <div class="field">
            <label>To Station</label>
            <input id="tfTo" class="input" list="raahiStations" placeholder="Code e.g. BSB" value="${R.esc(sp.to)}">
          </div>
          <div class="field">
            <label>Train No. / Name</label>
            <input id="tfQuery" class="input" placeholder="e.g. 12951 or Rajdhani" value="${R.esc(sp.q)}">
          </div>
          <div class="field">
            <label>Travel Class</label>
            <select id="tfClass" class="select">
              ${['ALL','1A','2A','3A','SL','CC','EC'].map(c => `<option value="${c}" ${sp.cls===c?'selected':''}>${c==='ALL'?'All Classes':c}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="flex justify-between items-center flex-wrap gap-2 mt-2">
          <div class="flex gap-2 flex-wrap items-center">
            <label class="text-xs font-bold text-muted">Sort By:</label>
            <select id="tfSort" class="select" style="width:auto;padding:6px 10px;">
              <option value="number" ${sp.sort==='number'?'selected':''}>Train Number</option>
              <option value="name" ${sp.sort==='name'?'selected':''}>Train Name</option>
              <option value="dep" ${sp.sort==='dep'?'selected':''}>Departure Time</option>
              <option value="duration" ${sp.sort==='duration'?'selected':''}>Journey Duration</option>
            </select>
            <select id="tfAlgo" class="select" style="width:auto;padding:6px 10px;">
              <option value="bubble" ${sp.algo==='bubble'?'selected':''}>Bubble Sort (C)</option>
              <option value="selection" ${sp.algo==='selection'?'selected':''}>Selection Sort (C)</option>
            </select>
          </div>
          <div class="flex gap-2">
            <button type="button" id="tfReset" class="btn btn-secondary btn-sm">Clear Filters</button>
            <button type="submit" class="btn btn-primary btn-sm">${R.Icons.search} Apply Search</button>
          </div>
        </div>
      </form>

      <div id="trainResults">
        ${data.trains.length === 0 ? `
          <div class="empty-state">
            <h3>No trains matched your criteria</h3>
            <p class="mt-1">Try clearing station filters or searching for NDLS, MMCT, HWH, MAS, SBC, or BSB.</p>
            <button class="btn btn-primary btn-sm mt-2" id="emptyResetBtn">Show All Trains</button>
          </div>` :
        data.trains.map(t => `
          <article class="train-card">
            <div class="tc-top">
              <div>
                <div class="flex items-center gap-1 flex-wrap">
                  <span class="tc-num">${t.trainNumber}</span>
                  <span class="badge badge-info">${R.esc(t.trainType)}</span>
                  <span class="badge badge-neutral">${R.esc(t.runningDays)}</span>
                  ${t.isDemoAdded ? '<span class="badge badge-wl">Demo Record</span>' : '<span class="badge badge-cnf">Verified Schedule</span>'}
                </div>
                <h3 class="tc-name">${R.esc(t.trainName)}</h3>
              </div>
              <div class="text-xs text-muted">${t.distanceKm} km · ${t.stopCount} stops</div>
            </div>

            <div class="tc-schedule">
              <div>
                <div class="tc-time">${R.esc(t.departureTime)}</div>
                <div class="tc-st"><strong>${R.esc(t.source)}</strong> · ${R.esc(t.sourceName)}</div>
              </div>
              <div class="tc-line-wrap">
                <div class="tc-dur">${R.esc(t.duration)}</div>
                <div class="tc-line"></div>
                <div class="text-xs text-muted">Via ${R.esc(t.stopCodes.slice(1, -1).slice(0, 4).join(' · ') || 'Direct')}</div>
              </div>
              <div style="text-align:right;">
                <div class="tc-time">${R.esc(t.arrivalTime)}</div>
                <div class="tc-st"><strong>${R.esc(t.destination)}</strong> · ${R.esc(t.destinationName)}</div>
              </div>
            </div>

            <div class="tc-classes">
              ${t.classes.map(c => `
                <div class="class-pill" data-book-train="${t.trainNumber}" data-book-class="${R.esc(c.code)}" data-from="${R.esc(t.matchedFrom)}" data-to="${R.esc(t.matchedTo)}">
                  <div class="cp-head"><span>${R.esc(c.code)}</span><span>${R.formatINR(c.fare)}</span></div>
                  <div class="cp-status ${c.available > 0 ? 'ok' : 'wl'}">${c.available > 0 ? `AVL ${c.available}` : `WL ${c.wl + 1}`}</div>
                </div>`).join('')}
            </div>

            <div class="tc-foot">
              <div class="text-xs text-muted">Ref: ${t.isDemoAdded ? 'Admin Demo Entry' : `<a href="${R.esc(t.sourceUrl)}" target="_blank" rel="noopener">indianrail.gov.in</a> · Verified ${R.esc(t.lastVerified)}`} &nbsp;(Availability &amp; fares simulated)</div>
              <div class="flex gap-2">
                <button class="btn btn-secondary btn-sm" data-detail="${t.trainNumber}">View Details</button>
                <button class="btn btn-primary btn-sm" data-book-train="${t.trainNumber}" data-book-class="${R.esc(t.classes[0]?.code || '3A')}" data-from="${R.esc(t.matchedFrom)}" data-to="${R.esc(t.matchedTo)}">Book Now</button>
              </div>
            </div>
          </article>`).join('')}
      </div>
    `;

    document.getElementById('trainFilterForm').onsubmit = (e) => {
      e.preventDefault();
      sp.from = document.getElementById('tfFrom').value.trim().toUpperCase();
      sp.to = document.getElementById('tfTo').value.trim().toUpperCase();
      sp.q = document.getElementById('tfQuery').value.trim();
      sp.cls = document.getElementById('tfClass').value;
      sp.sort = document.getElementById('tfSort').value;
      sp.algo = document.getElementById('tfAlgo').value;
      R.views.trains(container);
    };
    const clearFn = () => {
      sp.from = ''; sp.to = ''; sp.q = ''; sp.cls = 'ALL'; sp.sort = 'number'; sp.algo = 'bubble';
      R.views.trains(container);
    };
    document.getElementById('tfReset').onclick = clearFn;
    const emptyBtn = document.getElementById('emptyResetBtn');
    if (emptyBtn) emptyBtn.onclick = clearFn;

    container.querySelectorAll('[data-detail]').forEach(b => {
      b.onclick = () => { R.state.selectedTrainNo = Number(b.dataset.detail); R.navigate('explorer'); };
    });
    container.querySelectorAll('[data-book-train]').forEach(b => {
      b.onclick = () => {
        const d = R.state.bookingDraft;
        d.step = 2;
        d.trainNumber = Number(b.dataset.bookTrain);
        d.classCode = b.dataset.bookClass;
        d.from = b.dataset.from;
        d.to = b.dataset.to;
        d.journeyDate = sp.date;
        R.navigate('book');
      };
    });
  };

  /* --------------------------------------------------------------------------
   * 3. TRAIN EXPLORER (Full Timetable & Route Details)
   * -------------------------------------------------------------------------- */
  R.views.explorer = async function (container) {
    const trainNo = R.state.selectedTrainNo || R.state.trains[0]?.trainNumber || 12951;
    const t = await R.api.get('/api/trains/' + trainNo);

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">Train Explorer</h1>
          <p class="view-subtitle">Complete station-by-station timetable, halt durations, running days, and coach inventory.</p>
        </div>
        <select id="explorerPick" class="select" style="width:auto;min-width:260px;">
          ${R.state.trains.map(tr => `<option value="${tr.trainNumber}" ${tr.trainNumber===t.trainNumber?'selected':''}>${tr.trainNumber} — ${R.esc(tr.trainName)}</option>`).join('')}
        </select>
      </div>

      <div class="card mb-3">
        <div class="flex justify-between items-center flex-wrap gap-2">
          <div>
            <div class="flex items-center gap-1 flex-wrap mb-1">
              <span class="tc-num">${t.trainNumber}</span>
              <span class="badge badge-info">${R.esc(t.trainType)}</span>
              <span class="badge badge-neutral">${R.esc(t.runningDays)}</span>
            </div>
            <h2 style="font-size:1.45rem;">${R.esc(t.trainName)}</h2>
            <p class="text-sm text-muted mt-1">${R.esc(t.sourceName)} (${t.source}) → ${R.esc(t.destinationName)} (${t.destination}) · ${t.distanceKm} km · ${t.duration}</p>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-secondary btn-sm" id="expViewMap">${R.Icons.map} View on Map</button>
            <button class="btn btn-secondary btn-sm" id="expViewSeats">${R.Icons.seat} Coach Layout</button>
            <button class="btn btn-primary btn-sm" id="expBook">${R.Icons.ticket} Book Ticket</button>
          </div>
        </div>

        <div class="tc-classes mt-2">
          ${t.classes.map(c => `
            <div class="class-pill" style="min-width:140px;" data-exp-book-cls="${R.esc(c.code)}">
              <div class="cp-head"><span>${R.esc(c.code)} (${R.esc(c.coach)})</span><span>${R.formatINR(c.fare)}</span></div>
              <div class="cp-status ${c.available > 0 ? 'ok' : 'wl'}">${c.available > 0 ? `AVL ${c.available}/${c.totalSeats}` : `WL ${c.wl + 1} (${c.booked} booked)`}</div>
            </div>`).join('')}
        </div>
      </div>

      <div class="card">
        <h3 class="section-title">Station-by-Station Timetable</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>#</th><th>Code</th><th>Station Name</th><th>Arrival</th><th>Departure</th><th>Halt</th><th>Distance</th><th>Day</th></tr>
            </thead>
            <tbody>
              ${t.stops.map((st, idx) => `
                <tr>
                  <td>${idx + 1}</td>
                  <td><span class="tc-num">${R.esc(st.code)}</span></td>
                  <td><strong>${R.esc(st.name)}</strong></td>
                  <td class="font-mono">${R.esc(st.arrival)}</td>
                  <td class="font-mono">${R.esc(st.departure)}</td>
                  <td>${st.haltMinutes ? st.haltMinutes + ' min' : '—'}</td>
                  <td>${st.distanceKm} km</td>
                  <td>Day ${st.day}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <p class="text-xs text-muted mt-2">Reference source: ${t.isDemoAdded ? 'Admin Demonstration Record' : `<a href="${R.esc(t.sourceUrl)}" target="_blank" rel="noopener">${R.esc(t.sourceUrl)}</a> · Last verified ${R.esc(t.lastVerified)}`}.</p>
      </div>
    `;

    document.getElementById('explorerPick').onchange = (e) => {
      R.state.selectedTrainNo = Number(e.target.value);
      R.views.explorer(container);
    };
    document.getElementById('expViewMap').onclick = () => {
      R.state.lastRoute = { from: t.source, to: t.destination, trainNumber: t.trainNumber };
      R.navigate('map');
    };
    document.getElementById('expViewSeats').onclick = () => {
      R.state.seatView = { trainNumber: t.trainNumber, classCode: t.classes[0]?.code || '3A' };
      R.navigate('seats');
    };
    document.getElementById('expBook').onclick = () => {
      R.state.bookingDraft.step = 2;
      R.state.bookingDraft.trainNumber = t.trainNumber;
      R.state.bookingDraft.from = t.source;
      R.state.bookingDraft.to = t.destination;
      R.state.bookingDraft.classCode = t.classes[0]?.code || '3A';
      R.navigate('book');
    };
    container.querySelectorAll('[data-exp-book-cls]').forEach(el => {
      el.onclick = () => {
        R.state.bookingDraft.step = 2;
        R.state.bookingDraft.trainNumber = t.trainNumber;
        R.state.bookingDraft.from = t.source;
        R.state.bookingDraft.to = t.destination;
        R.state.bookingDraft.classCode = el.dataset.expBookCls;
        R.navigate('book');
      };
    });
  };
})();
