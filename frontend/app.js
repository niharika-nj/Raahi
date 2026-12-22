/* ==========================================================================
   RAAHI — Core Frontend Application (Connected to Pure C HTTP Backend)
   ========================================================================== */

const API_BASE = window.RAAHI_API_BASE || '';

const STATE = {
  trains: [],
  stations: [],
  bookings: [],
  waitingList: [],
  activity: [],
  stats: {},
  bookingFilter: 'ALL',
  selectedSeatForBooking: 0,
  isAdmin: false
};

/* ---------------- Theme Management ---------------- */
function updateThemeUI(theme) {
  const iconEl = document.getElementById('themeIcon');
  const labelEl = document.getElementById('themeLabel');
  if (!iconEl || !labelEl) return;
  if (theme === 'dark') {
    iconEl.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
    labelEl.textContent = 'Light';
  } else {
    iconEl.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
    labelEl.textContent = 'Dark';
  }
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('raahi-theme', next);
  updateThemeUI(next);
}

/* ---------------- Toast & Modal ---------------- */
function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => { el.remove(); }, 4500);
}

function openModal(html) {
  document.getElementById('appModalBody').innerHTML = html;
  document.getElementById('appModal').classList.add('open');
}

function closeModal() {
  document.getElementById('appModal').classList.remove('open');
}

/* ---------------- API Helper ---------------- */
async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json();
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

/* ---------------- Navigation ---------------- */
function toggleSidebar(open) {
  const sb = document.getElementById('sidebar');
  if (open) sb.classList.add('open');
  else sb.classList.remove('open');
}

function navigateTo(pageId) {
  document.querySelectorAll('.section-page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById(`page-${pageId}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === pageId);
  });
  toggleSidebar(false);
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (pageId === 'overview') refreshOverview();
  if (pageId === 'find-trains') executeTrainSearch();
  if (pageId === 'train-explorer') renderTrainExplorer();
  if (pageId === 'book-tickets') initBookingForm();
  if (pageId === 'my-bookings') loadBookings();
  if (pageId === 'waiting-list') loadWaitingListSection();
  if (pageId === 'seat-availability') initSeatExplorer();
  if (pageId === 'network-map' && window.renderNetworkMap) window.renderNetworkMap();
  if (pageId === 'ds-lab' && window.renderDsLab) window.renderDsLab();
  if (pageId === 'algo-explorer' && window.renderAlgoExplorer) window.renderAlgoExplorer();
  if (pageId === 'c-implementation') loadCSource('main.c');
  if (pageId === 'project-report' && window.renderProjectReport) window.renderProjectReport();
  if (pageId === 'test-centre' && window.renderTestCentre) window.renderTestCentre();
  if (pageId === 'admin-console') renderAdminConsole();
  if (pageId === 'admin-audit') renderAdminAudit();
  if (pageId === 'admin-fleet') renderAdminFleet();
}

/* ---------------- Initial Bootstrap ---------------- */
async function initApp() {
  document.body.setAttribute('data-role', 'traveller');
  updateThemeUI(document.documentElement.getAttribute('data-theme') || 'light');
  document.getElementById('currentDateBadge').textContent = new Date().toLocaleDateString('en-IN', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
  });
  const defaultDate = '2026-12-28';
  const hd = document.getElementById('homeDate');
  const bd = document.getElementById('bookDate');
  if (hd) hd.value = defaultDate;
  if (bd) bd.value = defaultDate;

  try {
    const health = await apiFetch('/api/health');
    document.getElementById('backendStatusPill').classList.remove('offline');
    const svc = (health.service || '').includes('Bridge') ? 'Backend Online (Local Bridge)' : 'C Backend Connected';
    document.getElementById('backendStatusText').textContent = svc;
    await Promise.all([loadStations(), loadTrains(), refreshOverview()]);
  } catch (err) {
    document.getElementById('backendStatusPill').classList.add('offline');
    document.getElementById('backendStatusText').textContent = 'C Backend Offline';
    showToast(`Could not reach C backend: ${err.message}`, 'error');
  } finally {
    setTimeout(() => {
      document.getElementById('loadingScreen').classList.add('hidden');
    }, 350);
  }
}

async function loadStations() {
  const data = await apiFetch('/api/stations');
  STATE.stations = data.stations || [];
  const dl = document.getElementById('stationsDatalist');
  if (dl) {
    dl.innerHTML = STATE.stations.map(s => `<option value="${s.code}">${s.name} (${s.code})</option>`).join('');
  }
}

async function loadTrains() {
  const data = await apiFetch('/api/trains');
  STATE.trains = data.trains || [];
}

async function refreshOverview() {
  try {
    const [stats, actData] = await Promise.all([
      apiFetch('/api/stats'),
      apiFetch('/api/activity')
    ]);
    STATE.stats = stats;
    STATE.activity = actData.activity || [];
    renderOverviewMetrics();
    renderPopularRoutes();
    renderOverviewActivity();
  } catch (e) { /* handled */ }
}

function renderOverviewMetrics() {
  const s = STATE.stats;
  const items = [
    { label: 'Total Trains', val: s.totalTrains ?? 0, foot: 'Reference schedules' },
    { label: 'Available Seats', val: s.availableSeats ?? 0, foot: 'Across active coaches' },
    { label: 'Confirmed Bookings', val: s.confirmedBookings ?? 0, foot: 'Status: CNF' },
    { label: 'Waiting List', val: s.waitingListCount ?? 0, foot: 'FIFO Queue active' },
    { label: 'Cancelled Tickets', val: s.cancelledTickets ?? 0, foot: 'Recorded in store' },
    { label: 'Registered Passengers', val: s.totalPassengers ?? 0, foot: 'Active passenger records' }
  ];
  const totalRes = Math.max(1, (s.confirmedBookings || 0) + (s.waitingListCount || 0) + (s.cancelledTickets || 0));
  const cnfPct = Math.round(((s.confirmedBookings || 0) / totalRes) * 100);
  const wlPct = Math.round(((s.waitingListCount || 0) / totalRes) * 100);
  const canPct = Math.max(0, 100 - cnfPct - wlPct);

  document.getElementById('overviewMetricsGrid').innerHTML = items.map(it => `
    <div class="metric-card">
      <div class="metric-label">${it.label}</div>
      <div class="metric-value">${it.val}</div>
      <div class="metric-foot">${it.foot}</div>
    </div>
  `).join('') + `
    <div class="metric-card" style="grid-column:span 2;min-width:260px;">
      <div class="metric-label">Live Reservation Distribution</div>
      <div style="display:flex;height:14px;border-radius:99px;overflow:hidden;background:var(--bg-surface-alt);margin:8px 0;">
        <div style="width:${cnfPct}%;background:var(--status-cnf);" title="CNF ${cnfPct}%"></div>
        <div style="width:${wlPct}%;background:var(--status-wl);" title="WL ${wlPct}%"></div>
        <div style="width:${canPct}%;background:var(--status-can);" title="CAN ${canPct}%"></div>
      </div>
      <div style="display:flex;gap:14px;flex-wrap:wrap;font-size:0.78rem;color:var(--text-secondary);">
        <span><strong style="color:var(--status-cnf);">&#9679; CNF:</strong> ${cnfPct}%</span>
        <span><strong style="color:var(--status-wl);">&#9679; WL:</strong> ${wlPct}%</span>
        <span><strong style="color:var(--status-can);">&#9679; CAN:</strong> ${canPct}%</span>
      </div>
    </div>
  `;
}

function renderPopularRoutes() {
  const top = STATE.trains.slice(0, 4);
  document.getElementById('popularRoutesList').innerHTML = top.map(t => `
    <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--bg-surface-alt);border-radius:10px;gap:10px;">
      <div>
        <div style="font-weight:700;font-size:0.9rem;">${t.sourceCode} &rarr; ${t.destCode} <span style="color:var(--accent-primary);font-family:monospace;">#${t.trainNumber}</span></div>
        <div style="font-size:0.78rem;color:var(--text-muted);">${t.trainName} &bull; ${t.duration}</div>
      </div>
      <button class="btn btn-secondary btn-sm" onclick="quickBookTrain(${t.trainNumber})">Book</button>
    </div>
  `).join('');
}

function renderOverviewActivity() {
  const list = STATE.activity.slice(0, 5);
  const el = document.getElementById('overviewActivityFeed');
  if (!list.length) {
    el.innerHTML = `<div style="color:var(--text-muted);font-size:0.86rem;">No activity recorded yet.</div>`;
    return;
  }
  el.innerHTML = list.map(ev => {
    const badgeCls = ev.status === 'CNF' ? 'badge-cnf' : ev.status === 'WL' ? 'badge-wl' : ev.status === 'CAN' ? 'badge-can' : 'badge-info';
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 12px;background:var(--bg-surface-alt);border-radius:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="badge ${badgeCls}">${ev.status}</span>
          <span style="font-size:0.86rem;">${ev.description}</span>
        </div>
        <span style="font-size:0.75rem;color:var(--text-muted);font-family:monospace;">${ev.timestamp}</span>
      </div>
    `;
  }).join('');
}

/* ---------------- Home Search Actions ---------------- */
function swapHomeStations() {
  const f = document.getElementById('homeFrom');
  const t = document.getElementById('homeTo');
  const tmp = f.value; f.value = t.value; t.value = tmp;
}
function clearHomeSearch() {
  document.getElementById('homeFrom').value = '';
  document.getElementById('homeTo').value = '';
  document.getElementById('homeClass').value = '';
}
function searchFromHome() {
  document.getElementById('searchFrom').value = document.getElementById('homeFrom').value;
  document.getElementById('searchTo').value = document.getElementById('homeTo').value;
  document.getElementById('searchClass').value = document.getElementById('homeClass').value;
  navigateTo('find-trains');
}
function handleGlobalQuickSearch() {
  const q = document.getElementById('globalQuickSearch').value.trim();
  if (!q) return;
  if (/^\d{7,}$/.test(q)) {
    document.getElementById('pnrLookupInput').value = q;
    navigateTo('pnr-status');
    lookupPnr();
  } else {
    document.getElementById('searchQuery').value = q;
    navigateTo('find-trains');
  }
}

/* ---------------- Find Trains & Train Explorer ---------------- */
async function executeTrainSearch() {
  const from = document.getElementById('searchFrom').value.trim();
  const to = document.getElementById('searchTo').value.trim();
  const q = document.getElementById('searchQuery').value.trim();
  const cls = document.getElementById('searchClass').value;
  const algo = document.getElementById('searchAlgo').value;
  const sortBy = document.getElementById('sortTrainsBy').value;

  const container = document.getElementById('findTrainsResults');
  try {
    let trains = [];
    if (from || to || q || cls) {
      const params = new URLSearchParams({ from, to, q, class: cls, algo });
      const res = await apiFetch(`/api/trains/search?${params.toString()}`);
      trains = res.trains || [];
    } else {
      const params = new URLSearchParams();
      if (sortBy) params.set('sort', sortBy);
      const res = await apiFetch(`/api/trains?${params.toString()}`);
      trains = res.trains || [];
    }

    if (!trains.length) {
      container.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;padding:36px;">
        <h3>No matching trains found</h3>
        <p style="color:var(--text-muted);margin-top:6px;">Try clearing filters or searching another Indian Railways corridor.</p>
      </div>`;
      return;
    }

    container.innerHTML = trains.map(t => {
      const typeCls = t.trainType === 'Rajdhani' ? 'badge-rajdhani' : t.trainType === 'Vande Bharat' ? 'badge-vandebharat' : t.trainType === 'Shatabdi' ? 'badge-shatabdi' : 'badge-superfast';
      return `
      <div class="train-card">
        <div class="train-card-head">
          <div>
            <span class="train-num">#${t.trainNumber}</span>
            <h3 style="font-size:1.05rem;font-weight:700;margin-top:6px;">${t.trainName}</h3>
          </div>
          <span class="badge ${t.isDemoData ? 'badge-wl' : typeCls}">${t.isDemoData ? 'Demo Entry' : t.trainType}</span>
        </div>
        <div class="train-route-row">
          <div>
            <div style="font-weight:800;font-size:1.1rem;">${t.departureTime}</div>
            <div style="font-size:0.8rem;color:var(--text-secondary);">${t.sourceName} (${t.sourceCode})</div>
          </div>
          <div class="route-line">
            <span>${t.duration}</span>
            <div class="route-bar"></div>
            <span>${t.distanceKm} km</span>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:800;font-size:1.1rem;">${t.arrivalTime}</div>
            <div style="font-size:0.8rem;color:var(--text-secondary);">${t.destName} (${t.destCode})</div>
          </div>
        </div>
        <div style="font-size:0.8rem;color:var(--text-muted);">
          Runs: <strong>${t.runningDays}</strong> &bull; Stops: <strong>${t.stops.length}</strong> &bull; Total Avail: <strong>${t.availableSeats}</strong>
        </div>
        <div class="class-chips">
          ${t.classes.map(c => `<span class="class-chip">${c.code}: ${c.availableSeats > 0 ? `<span style="color:var(--status-cnf)">${c.availableSeats} Avail</span>` : `<span style="color:var(--status-wl)">WL</span>`} &bull; &#8377;${c.baseFare}</span>`).join('')}
        </div>
        <div style="display:flex;gap:10px;margin-top:auto;">
          <button class="btn btn-secondary btn-sm" style="flex:1;" onclick="openTrainDetailsModal(${t.trainNumber})">View Timetable</button>
          <button class="btn btn-primary btn-sm" style="flex:1;" onclick="quickBookTrain(${t.trainNumber})">Book Now</button>
        </div>
      </div>
    `;
    }).join('');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function resetTrainSearch() {
  document.getElementById('searchFrom').value = '';
  document.getElementById('searchTo').value = '';
  document.getElementById('searchQuery').value = '';
  document.getElementById('searchClass').value = '';
  document.getElementById('sortTrainsBy').value = '';
  executeTrainSearch();
}

async function openTrainDetailsModal(trainNumber) {
  try {
    const data = await apiFetch(`/api/trains/${trainNumber}`);
    const t = data.train;
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
        <div>
          <span class="train-num">#${t.trainNumber}</span>
          <h2 style="margin-top:6px;">${t.trainName}</h2>
          <p style="font-size:0.84rem;color:var(--text-muted);">${t.sourceName} (${t.sourceCode}) &rarr; ${t.destName} (${t.destCode}) &bull; ${t.distanceKm} km &bull; ${t.runningDays}</p>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="closeModal()">Close</button>
      </div>
      <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:14px;">
        Reference Source: <a href="${t.sourceUrl}" target="_blank" rel="noopener" style="color:var(--accent-primary);">${t.sourceUrl}</a> &bull; Verified: ${t.lastVerified}
      </div>
      <div class="table-wrap" style="margin-bottom:16px;">
        <table>
          <thead><tr><th>#</th><th>Station</th><th>Arr</th><th>Dep</th><th>Halt</th><th>Dist</th><th>Day</th></tr></thead>
          <tbody>
            ${t.stops.map((st, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td><strong>${st.stationName}</strong> (${st.stationCode})</td>
                <td>${st.arrivalTime}</td>
                <td>${st.departureTime}</td>
                <td>${st.haltMinutes}m</td>
                <td>${st.distanceKm} km</td>
                <td>Day ${st.dayNumber}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button class="btn btn-primary" onclick="closeModal();quickBookTrain(${t.trainNumber})">Book Ticket on #${t.trainNumber}</button>
      </div>
    `);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function renderTrainExplorer() {
  await loadTrains();
  const root = document.getElementById('trainExplorerList');
  root.innerHTML = STATE.trains.map(t => `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <div>
          <span class="train-num">#${t.trainNumber}</span>
          <strong style="font-size:1.1rem;margin-left:8px;">${t.trainName}</strong>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-secondary btn-sm" onclick="openTrainDetailsModal(${t.trainNumber})">Full Timetable</button>
          <button class="btn btn-primary btn-sm" onclick="quickBookTrain(${t.trainNumber})">Book</button>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:18px;font-size:0.86rem;color:var(--text-secondary);margin-bottom:10px;">
        <span><strong>Route:</strong> ${t.sourceCode} (${t.departureTime}) &rarr; ${t.destCode} (${t.arrivalTime})</span>
        <span><strong>Duration:</strong> ${t.duration}</span>
        <span><strong>Running Days:</strong> ${t.runningDays}</span>
        <span><strong>Source:</strong> ${t.isDemoData ? 'Admin Demo' : 'Indian Railways Reference'} (${t.lastVerified})</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        ${t.stops.map((st, idx) => `<span class="badge badge-neutral">${st.stationCode} (${st.departureTime === '--' ? st.arrivalTime : st.departureTime})</span>${idx < t.stops.length - 1 ? '<span style="color:var(--accent-primary);">&rarr;</span>' : ''}`).join('')}
      </div>
    </div>
  `).join('');
}

/* ---------------- Booking Workflow ---------------- */
function quickBookTrain(trainNumber, classCode = '', seatNum = 0) {
  STATE.selectedSeatForBooking = seatNum;
  navigateTo('book-tickets');
  setTimeout(() => {
    const sel = document.getElementById('bookTrainSelect');
    if (sel) {
      sel.value = String(trainNumber);
      onBookTrainChange(classCode, seatNum);
    }
  }, 50);
}

async function initBookingForm() {
  await loadTrains();
  const sel = document.getElementById('bookTrainSelect');
  const prevVal = sel.value;
  sel.innerHTML = STATE.trains.map(t => `<option value="${t.trainNumber}">#${t.trainNumber} — ${t.trainName} (${t.sourceCode}&rarr;${t.destCode})</option>`).join('');
  if (prevVal && STATE.trains.some(t => String(t.trainNumber) === prevVal)) {
    sel.value = prevVal;
  }
  onBookTrainChange();
}

function onBookTrainChange(preselectClass = '', preselectSeat = 0) {
  const tnum = parseInt(document.getElementById('bookTrainSelect').value, 10);
  const tr = STATE.trains.find(t => t.trainNumber === tnum);
  const clsSel = document.getElementById('bookClassSelect');
  if (!tr) return;
  clsSel.innerHTML = tr.classes.map(c => `<option value="${c.code}">${c.code} — ${c.label} (${c.availableSeats} avail, &#8377;${c.baseFare})</option>`).join('');
  if (preselectClass && tr.classes.some(c => c.code === preselectClass)) {
    clsSel.value = preselectClass;
  }
  onBookClassChange(preselectSeat);
}

async function onBookClassChange(preselectSeat = 0) {
  const tnum = parseInt(document.getElementById('bookTrainSelect').value, 10);
  const cls = document.getElementById('bookClassSelect').value;
  const tr = STATE.trains.find(t => t.trainNumber === tnum);
  const clsObj = tr?.classes.find(c => c.code === cls);
  const seatSel = document.getElementById('bookSeatSelect');

  try {
    const data = await apiFetch(`/api/seats?train=${tnum}&class=${encodeURIComponent(cls)}`);
    const availSeats = (data.seats || []).filter(s => !s.isBooked);
    seatSel.innerHTML = `<option value="0">${availSeats.length ? 'Auto-Assign Best Available' : 'Coach Full — Join FIFO Waiting List'}</option>` +
      availSeats.map(s => `<option value="${s.seatNumber}">${s.coach} / Seat ${s.seatNumber} (${s.berthType})</option>`).join('');
    if (preselectSeat > 0) seatSel.value = String(preselectSeat);

    const summary = document.getElementById('bookingSummaryBox');
    summary.innerHTML = `
      <strong>Summary (Simulated):</strong> Train <strong>#${tnum}</strong> (${cls}) &bull;
      Available Seats: <strong>${availSeats.length}</strong> &bull;
      Estimated Fare: <strong>&#8377;${clsObj ? clsObj.baseFare : 0}</strong>
      ${availSeats.length === 0 ? '<div style="color:var(--status-wl);margin-top:4px;font-weight:600;">Coach is full. Submitting will enqueue passenger into the FIFO Waiting List.</div>' : ''}
    `;
  } catch (e) { /* ignore */ }
}

async function submitBooking(e) {
  e.preventDefault();
  const payload = {
    trainNumber: parseInt(document.getElementById('bookTrainSelect').value, 10),
    classCode: document.getElementById('bookClassSelect').value,
    journeyDate: document.getElementById('bookDate').value,
    seatNumber: parseInt(document.getElementById('bookSeatSelect').value, 10) || 0,
    passengerName: document.getElementById('bookName').value.trim(),
    age: parseInt(document.getElementById('bookAge').value, 10),
    gender: document.getElementById('bookGender').value,
    berthPref: document.getElementById('bookBerthPref').value,
    contact: document.getElementById('bookContact').value.trim(),
    wlCategory: document.getElementById('bookWlCategory').value
  };

  try {
    const res = await apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const b = res.booking;
    showToast(`Reservation processed! PNR ${b.pnr} (${b.status})`, 'success');
    renderBookingConfirmation(b);
    await Promise.all([loadTrains(), refreshOverview()]);
    onBookClassChange();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderBookingConfirmation(b) {
  const badgeCls = b.status === 'CNF' ? 'badge-cnf' : 'badge-wl';
  document.getElementById('bookingConfirmationPanel').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <h3 style="font-size:1.1rem;font-weight:800;">E-Ticket Confirmation (Simulated)</h3>
      <span class="badge ${badgeCls}">${b.status}</span>
    </div>
    <div style="padding:16px;border:1.5px dashed var(--border-strong);border-radius:12px;background:var(--bg-surface-alt);display:flex;flex-direction:column;gap:8px;font-size:0.88rem;">
      <div style="display:flex;justify-content:space-between;"><span>PNR Number:</span><strong style="font-family:monospace;font-size:1rem;color:var(--accent-primary);">${b.pnr}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>Booking ID:</span><strong>#${b.bookingId}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>Train:</span><strong>#${b.trainNumber} ${b.trainName}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>Route &amp; Date:</span><strong>${b.sourceCode} &rarr; ${b.destCode} (${b.journeyDate})</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>Passenger:</span><strong>${b.passengerName} (${b.passengerAge} / ${b.passengerGender})</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>Allocation:</span><strong>${b.status === 'CNF' ? `${b.coach} / Seat ${b.seatNumber} (${b.berthAllocated})` : `${b.berthAllocated} (Queue)`}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>Simulated Fare:</span><strong>&#8377;${b.fare}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>Timestamp:</span><span>${b.bookedAt}</span></div>
    </div>
    <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;">
      <button class="btn btn-secondary btn-sm" onclick="window.print()">Print Ticket</button>
      <button class="btn btn-primary btn-sm" onclick="document.getElementById('pnrLookupInput').value='${b.pnr}';navigateTo('pnr-status');lookupPnr();">Track PNR</button>
      <button class="btn btn-secondary btn-sm" onclick="window.openTrainOnMap(${b.trainNumber})">View Scenic Route Map</button>
    </div>
  `;
}

/* ---------------- My Bookings & Cancellation ---------------- */
async function loadBookings() {
  try {
    const data = await apiFetch('/api/bookings');
    STATE.bookings = data.bookings || [];
    renderBookingsTable();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function filterBookings(status, btn) {
  STATE.bookingFilter = status;
  btn.parentElement.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderBookingsTable();
}

function renderBookingsTable() {
  const rows = STATE.bookings.filter(b => STATE.bookingFilter === 'ALL' || b.status === STATE.bookingFilter);
  const tbody = document.getElementById('bookingsTableBody');
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:24px;">No reservations match this filter.</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.slice().reverse().map(b => {
    const badgeCls = b.status === 'CNF' ? 'badge-cnf' : b.status === 'WL' ? 'badge-wl' : 'badge-can';
    const alloc = b.status === 'CNF' ? `${b.coach}/${b.seatNumber} (${b.berthAllocated})` : b.status === 'WL' ? b.berthAllocated : 'Cancelled';
    return `
      <tr>
        <td><strong style="font-family:monospace;">${b.pnr}</strong></td>
        <td>#${b.trainNumber}<br><span style="font-size:0.75rem;color:var(--text-muted);">${b.sourceCode}&rarr;${b.destCode}</span></td>
        <td><strong>${b.passengerName}</strong><br><span style="font-size:0.75rem;color:var(--text-muted);">${b.passengerAge}y, ${b.passengerGender}</span></td>
        <td>${b.journeyDate}</td>
        <td>${b.classCode}</td>
        <td>${alloc}</td>
        <td><span class="badge ${badgeCls}">${b.status}</span></td>
        <td>&#8377;${b.fare}</td>
        <td style="display:flex;gap:6px;flex-wrap:wrap;">
          ${b.status !== 'CAN' ? `<button class="btn btn-danger btn-sm" onclick="cancelBooking(${b.pnr})">Cancel</button>` : `<span style="font-size:0.75rem;color:var(--text-muted);">Closed</span>`}
          <button class="btn btn-secondary btn-sm" onclick="window.openTrainOnMap(${b.trainNumber})">Map</button>
        </td>
      </tr>
    `;
  }).join('');
}

async function cancelBooking(pnr) {
  try {
    const res = await apiFetch('/api/bookings/cancel', {
      method: 'POST',
      body: JSON.stringify({ pnr })
    });
    const c = res.cancellation;
    if (c.promotedPnr > 0) {
      showToast(`PNR ${pnr} cancelled! Auto-promoted PNR ${c.promotedPnr} (${c.promotedName}) to CNF ${c.coach}/${c.seatNumber}!`, 'success');
    } else {
      showToast(`PNR ${pnr} cancelled successfully.`, 'info');
    }
    await Promise.all([loadBookings(), loadTrains(), refreshOverview()]);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ---------------- PNR Status ---------------- */
async function lookupPnr() {
  const pnr = document.getElementById('pnrLookupInput').value.trim();
  const out = document.getElementById('pnrResultCard');
  if (!pnr) {
    showToast('Enter a PNR number to look up.', 'error');
    return;
  }
  try {
    const data = await apiFetch(`/api/pnr/${encodeURIComponent(pnr)}`);
    const b = data.booking;
    const badgeCls = b.status === 'CNF' ? 'badge-cnf' : b.status === 'WL' ? 'badge-wl' : 'badge-can';
    out.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px;">
          <div>
            <span class="badge badge-info">Internal RAAHI Simulated PNR</span>
            <h2 style="margin-top:6px;">PNR ${b.pnr} &mdash; ${b.passengerName}</h2>
          </div>
          <span class="badge ${badgeCls}" style="font-size:0.9rem;padding:6px 14px;">${b.status}</span>
        </div>
        <!-- Status Timeline -->
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px;background:var(--bg-surface-alt);border-radius:12px;margin-bottom:16px;font-size:0.84rem;">
          <span class="badge badge-cnf">1. Booking Created</span>
          <span>&rarr;</span>
          <span class="badge badge-cnf">2. C Engine Processed</span>
          <span>&rarr;</span>
          <span class="badge ${badgeCls}">3. ${b.status === 'CNF' ? `Confirmed (${b.coach}/${b.seatNumber})` : b.status === 'WL' ? `Waiting List (${b.berthAllocated})` : 'Cancelled'}</span>
        </div>
        <div class="form-grid" style="font-size:0.88rem;">
          <div><span style="color:var(--text-muted);">Train:</span><br><strong>#${b.trainNumber} ${b.trainName}</strong></div>
          <div><span style="color:var(--text-muted);">Journey:</span><br><strong>${b.sourceCode} &rarr; ${b.destCode} on ${b.journeyDate}</strong></div>
          <div><span style="color:var(--text-muted);">Class &amp; Allocation:</span><br><strong>${b.classCode} &bull; ${b.status === 'CNF' ? `${b.coach} / Seat ${b.seatNumber} (${b.berthAllocated})` : b.berthAllocated}</strong></div>
          <div><span style="color:var(--text-muted);">Last Updated:</span><br><strong>${b.updatedAt}</strong></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px;">
          <button class="btn btn-secondary btn-sm" onclick="lookupPnr()">Refresh Status</button>
          ${b.status !== 'CAN' ? `<button class="btn btn-danger btn-sm" onclick="cancelBooking(${b.pnr}).then(lookupPnr)">Cancel Ticket</button>` : ''}
        </div>
      </div>
    `;
  } catch (err) {
    out.innerHTML = `<div class="card" style="border-left:4px solid var(--status-can);"><strong>Not Found:</strong> ${err.message}</div>`;
  }
}

/* ---------------- Waiting List Tracker ---------------- */
async function loadWaitingListSection() {
  try {
    const data = await apiFetch('/api/waiting-list');
    STATE.waitingList = data.waitingList || [];
    const visual = document.getElementById('liveQueueVisual');
    const tbody = document.getElementById('waitingListTableBody');

    if (!STATE.waitingList.length) {
      visual.innerHTML = `<div style="padding:18px;color:var(--text-muted);">FIFO Queue is currently empty. Book a full coach (e.g. Train 12951 Class 1A) to enqueue passengers!</div>`;
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:20px;">No passengers in waiting list.</td></tr>`;
      return;
    }

    visual.innerHTML = STATE.waitingList.map((w, idx) => `
      <div class="queue-node">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span class="badge badge-wl">${w.wlCategory} #${w.currentPosition}</span>
          <span style="font-size:0.74rem;font-family:monospace;color:var(--text-muted);">#${w.trainNumber} ${w.classCode}</span>
        </div>
        <div style="font-weight:700;font-size:0.92rem;">${w.passengerName}</div>
        <div style="font-size:0.76rem;color:var(--text-muted);">PNR: ${w.pnr}</div>
      </div>
      ${idx < STATE.waitingList.length - 1 ? '<div class="queue-arrow">&larr;</div>' : ''}
    `).join('');

    tbody.innerHTML = STATE.waitingList.map(w => `
      <tr>
        <td><strong style="font-family:monospace;">${w.pnr}</strong></td>
        <td>#${w.trainNumber}</td>
        <td>${w.classCode}</td>
        <td><strong>${w.passengerName}</strong></td>
        <td><span class="badge badge-wl">${w.wlCategory}</span></td>
        <td>WL ${w.initialPosition}</td>
        <td><strong>WL ${w.currentPosition}</strong></td>
        <td style="font-size:0.8rem;color:var(--text-muted);">${w.enqueuedAt}</td>
      </tr>
    `).join('');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ---------------- Seat Availability & Coach Explorer ---------------- */
async function initSeatExplorer() {
  await loadTrains();
  const sel = document.getElementById('seatTrainSelect');
  if (!sel.options.length) {
    sel.innerHTML = STATE.trains.map(t => `<option value="${t.trainNumber}">#${t.trainNumber} — ${t.trainName}</option>`).join('');
  }
  onSeatTrainChange();
}

function onSeatTrainChange() {
  const tnum = parseInt(document.getElementById('seatTrainSelect').value, 10);
  const tr = STATE.trains.find(t => t.trainNumber === tnum);
  const clsSel = document.getElementById('seatClassSelect');
  if (!tr) return;
  clsSel.innerHTML = tr.classes.map(c => `<option value="${c.code}">${c.code} — ${c.label}</option>`).join('');
  loadSeatMap();
}

async function loadSeatMap() {
  const tnum = parseInt(document.getElementById('seatTrainSelect').value, 10);
  const cls = document.getElementById('seatClassSelect').value;
  const container = document.getElementById('seatCoachContainer');
  try {
    const data = await apiFetch(`/api/seats?train=${tnum}&class=${encodeURIComponent(cls)}`);
    const seats = data.seats || [];
    const avail = seats.filter(s => !s.isBooked).length;
    const renderTile = (s) => `
      <div class="seat-tile ${s.isBooked ? 'booked' : 'available'}" onclick="handleSeatClick(${tnum}, '${cls}', ${s.seatNumber}, ${s.isBooked}, '${s.coach}', '${s.berthType}', ${s.pnr}, '${(s.passengerName || '').replace(/'/g, '')}')">
        <div style="font-size:0.68rem;opacity:0.8;">${s.coach}</div>
        <div style="font-weight:800;font-size:1rem;">${s.seatNumber}</div>
        <div style="font-size:0.7rem;font-weight:700;">${s.berthType}</div>
      </div>
    `;
    let baysHtml = '';
    for (let i = 0; i < seats.length; i += 4) {
      const group = seats.slice(i, i + 4);
      const main = group.slice(0, 3).map(renderTile).join('');
      const side = group[3] ? renderTile(group[3]) : '<div></div>';
      baysHtml += `<div class="coach-bay">${main}<div class="coach-aisle">AISLE</div>${side}</div>`;
    }
    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div><strong>Train #${tnum} &bull; Class ${cls}</strong> <span class="badge badge-neutral">Compartment Bay View</span></div>
        <div>Available: <strong style="color:var(--status-cnf);">${avail}</strong> / ${seats.length}</div>
      </div>
      <div class="coach-shell">${baysHtml}</div>
    `;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function handleSeatClick(tnum, cls, seatNum, isBooked, coach, berth, pnr, paxName) {
  if (isBooked) {
    showToast(`Seat ${coach}/${seatNum} (${berth}) is booked by ${paxName} (PNR ${pnr}).`, 'info');
    return;
  }
  quickBookTrain(tnum, cls, seatNum);
  showToast(`Selected ${coach}/Seat ${seatNum} (${berth}) on Train #${tnum}. Complete passenger details to book.`, 'success');
}

/* ---------------- C Implementation Source Code Explorer ---------------- */
async function loadCSource(filename, btn) {
  if (btn) {
    document.querySelectorAll('#cSourceTabs .tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
  document.getElementById('cSourceFilename').textContent = `backend/${filename}`;
  const viewer = document.getElementById('cSourceCodeViewer');
  try {
    const data = await apiFetch(`/api/source/${encodeURIComponent(filename)}`);
    viewer.textContent = data.code;
  } catch (err) {
    viewer.textContent = `// Error loading ${filename}: ${err.message}`;
  }
}

/* ---------------- Activity Modal & Auth Modal ---------------- */
async function openActivityModal() {
  await refreshOverview();
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h2>Live System Activity Feed</h2>
      <button class="btn btn-secondary btn-sm" onclick="closeModal()">Close</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;max-height:60vh;overflow-y:auto;">
      ${STATE.activity.map(ev => `
        <div style="padding:10px 12px;background:var(--bg-surface-alt);border-radius:10px;font-size:0.85rem;">
          <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
            <span class="badge ${ev.status === 'CNF' ? 'badge-cnf' : ev.status === 'WL' ? 'badge-wl' : ev.status === 'CAN' ? 'badge-can' : 'badge-info'}">${ev.eventType} &bull; ${ev.status}</span>
            <span style="font-size:0.75rem;color:var(--text-muted);font-family:monospace;">${ev.timestamp}</span>
          </div>
          <div>${ev.description}</div>
        </div>
      `).join('')}
    </div>
  `);
}

function openAuthModal() {
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h2>RAAHI Role Switcher (Academic Demo)</h2>
      <button class="btn btn-secondary btn-sm" onclick="closeModal()">Close</button>
    </div>
    <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:16px;">
      Switch between Traveller view and Administrator view for academic demonstration.
    </p>
    <div style="display:flex;gap:10px;">
      <button class="btn btn-secondary" style="flex:1;" onclick="setRole(false)">Traveller Mode</button>
      <button class="btn btn-primary" style="flex:1;" onclick="setRole(true)">Admin Mode</button>
    </div>
  `);
}

function setRole(isAdmin) {
  closeModal();
  const overlay = document.getElementById('roleTransitionOverlay');
  const svgEl = document.getElementById('roleTransitionSvg');
  const titleEl = document.getElementById('roleTransitionTitle');
  const subEl = document.getElementById('roleTransitionSub');
  const chipsEl = document.getElementById('roleTransitionChips');

  svgEl.innerHTML = `
    <svg viewBox="0 0 64 64" width="52" height="52" fill="none">
      <circle cx="32" cy="32" r="28" stroke="${isAdmin ? '#D97706' : '#0D9488'}" stroke-width="3" stroke-dasharray="120 45" stroke-linecap="round">
        <animateTransform attributeName="transform" type="rotate" from="0 32 32" to="360 32 32" dur="0.9s" repeatCount="indefinite"/>
      </circle>
      <circle cx="32" cy="32" r="8" fill="${isAdmin ? '#D97706' : '#0D9488'}"/>
    </svg>`;
  titleEl.textContent = isAdmin ? 'Administrator Operations Console' : 'Traveller Booking Portal';
  subEl.textContent = isAdmin ? 'Loading internal telemetry, passenger registry & audit logs...' : 'Loading train search, coach bays & PNR status...';
  chipsEl.innerHTML = isAdmin
    ? `<span class="badge badge-wl">Internal Telemetry</span><span class="badge badge-info">Passenger Registry</span><span class="badge badge-neutral">Audit Logs</span>`
    : `<span class="badge badge-cnf">Train Search</span><span class="badge badge-info">Coach Bays</span><span class="badge badge-neutral">PNR Tracker</span>`;

  overlay.classList.add('active');

  setTimeout(() => {
    STATE.isAdmin = isAdmin;
    document.body.setAttribute('data-role', isAdmin ? 'admin' : 'traveller');
    document.getElementById('userRoleLabel').textContent = isAdmin ? 'Admin Mode' : 'Traveller Mode';

    document.querySelectorAll('#sidebarNav [data-role-scope]').forEach(el => {
      const scope = el.getAttribute('data-role-scope');
      const visible = scope === 'both' || (isAdmin && scope === 'admin') || (!isAdmin && scope === 'traveller');
      el.style.display = visible ? '' : 'none';
    });

    navigateTo(isAdmin ? 'admin-console' : 'overview');
    setTimeout(() => {
      overlay.classList.remove('active');
      showToast(`Switched to ${isAdmin ? 'Administrator' : 'Traveller'} mode.`, 'info');
    }, 340);
  }, 620);
}

/* ---------------- Admin Console ---------------- */
async function renderAdminConsole() {
  const root = document.getElementById('adminConsoleRoot');
  if (!STATE.isAdmin) {
    root.innerHTML = `
      <div class="card" style="text-align:center;padding:36px;">
        <h3>Administrator Access Required</h3>
        <p style="color:var(--text-muted);margin:10px 0 18px;">Ordinary traveller accounts do not expose admin controls. Enable Admin Mode for faculty evaluation.</p>
        <button class="btn btn-primary" onclick="setRole(true)">Enable Admin Mode</button>
      </div>
    `;
    return;
  }

  const [internal] = await Promise.all([
    apiFetch('/api/admin/internal'),
    loadTrains(),
    refreshOverview()
  ]);
  const totalSeats = internal.storage.seats || 1;
  const bookedSeats = totalSeats - (STATE.stats.availableSeats ?? 0);
  const utilPct = Math.round((bookedSeats / totalSeats) * 100);

  root.innerHTML = `
    <div class="metrics-grid">
      <div class="metric-card"><div class="metric-label">Active Fleet</div><div class="metric-value">${STATE.stats.totalTrains ?? 0}</div><div class="metric-foot">${internal.storage.stations} stations</div></div>
      <div class="metric-card"><div class="metric-label">Seat Utilization</div><div class="metric-value">${utilPct}%</div><div class="metric-foot">${bookedSeats} / ${totalSeats} booked</div></div>
      <div class="metric-card"><div class="metric-label">Simulated Revenue</div><div class="metric-value">&#8377;${(internal.simulatedRevenue || 0).toLocaleString('en-IN')}</div><div class="metric-foot">Confirmed fare total</div></div>
      <div class="metric-card"><div class="metric-label">Waiting List Queue</div><div class="metric-value">${STATE.stats.waitingListCount ?? 0}</div><div class="metric-foot">FIFO nodes active</div></div>
      <div class="metric-card"><div class="metric-label">Cancellations</div><div class="metric-value">${internal.cancellations.length}</div><div class="metric-foot">Audit log entries</div></div>
      <div class="metric-card"><div class="metric-label">Passenger Registry</div><div class="metric-value">${internal.passengers.length}</div><div class="metric-foot">Internal records</div></div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:18px;margin-bottom:18px;">
      <div class="card">
        <h3 style="margin-bottom:12px;">Internal Class Occupancy &amp; Revenue</h3>
        <div class="table-wrap" style="max-height:280px;overflow-y:auto;">
          <table>
            <thead><tr><th>Train</th><th>Class</th><th>Booked/Total</th><th>Util %</th><th>Revenue (Sim.)</th></tr></thead>
            <tbody>
              ${internal.occupancy.map(o => `
                <tr>
                  <td><strong>#${o.trainNumber}</strong></td>
                  <td>${o.classCode}</td>
                  <td>${o.booked} / ${o.total}</td>
                  <td><span class="badge ${o.pct >= 80 ? 'badge-can' : o.pct > 0 ? 'badge-wl' : 'badge-neutral'}">${o.pct}%</span></td>
                  <td>&#8377;${o.revenue.toLocaleString('en-IN')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:12px;">Internal Passenger Registry (Admin Only)</h3>
        <div class="table-wrap" style="max-height:280px;overflow-y:auto;">
          <table>
            <thead><tr><th>Pax ID</th><th>Name</th><th>Age</th><th>Gender</th></tr></thead>
            <tbody>
              ${internal.passengers.length ? internal.passengers.map(p => `
                <tr>
                  <td style="font-family:monospace;">#${p.passengerId}</td>
                  <td><strong>${p.name}</strong></td>
                  <td>${p.age}</td>
                  <td>${p.gender}</td>
                </tr>
              `).join('') : '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:18px;">No passenger records yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px;margin-bottom:18px;">
      <div class="card">
        <h3 style="margin-bottom:12px;">Cancellation &amp; FIFO Promotion Audit Log</h3>
        <div class="table-wrap" style="max-height:220px;overflow-y:auto;">
          <table>
            <thead><tr><th>ID</th><th>Cancelled PNR</th><th>Train</th><th>Promoted PNR</th><th>Timestamp</th></tr></thead>
            <tbody>
              ${internal.cancellations.length ? internal.cancellations.map(c => `
                <tr>
                  <td>#${c.cancellationId}</td>
                  <td style="font-family:monospace;">${c.pnr} (${c.passengerName})</td>
                  <td>#${c.trainNumber}</td>
                  <td>${c.promotedPnr ? `<span class="badge badge-cnf">${c.promotedPnr} (${c.promotedName})</span>` : '<span style="color:var(--text-muted);">None</span>'}</td>
                  <td style="font-size:0.78rem;color:var(--text-muted);">${c.cancelledAt}</td>
                </tr>
              `).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:18px;">No cancellations recorded.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:12px;">Data Store Record Counts</h3>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;font-size:0.84rem;">
          ${Object.entries(internal.storage).map(([k, v]) => `
            <div style="padding:10px;background:var(--bg-surface-alt);border-radius:8px;display:flex;justify-content:space-between;">
              <span><code>${k}.dat</code></span><strong>${v}</strong>
            </div>
          `).join('')}
        </div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px;margin-bottom:20px;">
      <div class="card">
        <h3 style="margin-bottom:12px;">Add Demonstration Train</h3>
        <form onsubmit="adminAddTrain(event)">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Train # (5 digits)</label><input id="admTrainNum" type="number" class="form-control" placeholder="12903" required /></div>
            <div class="form-group"><label class="form-label">Train Name</label><input id="admTrainName" class="form-control" placeholder="Golden Temple Mail" required /></div>
            <div class="form-group"><label class="form-label">Source Code</label><input id="admSrc" class="form-control" placeholder="MMCT" required /></div>
            <div class="form-group"><label class="form-label">Dest Code</label><input id="admDst" class="form-control" placeholder="NDLS" required /></div>
            <div class="form-group"><label class="form-label">Departure</label><input id="admDep" class="form-control" value="18:45" /></div>
            <div class="form-group"><label class="form-label">Arrival</label><input id="admArr" class="form-control" value="13:55" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="margin-top:14px;width:100%;">Add Train to Fleet</button>
        </form>
      </div>
      <div class="card">
        <h3 style="margin-bottom:12px;">Fleet Control &amp; State Reset</h3>
        <div style="max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">
          ${STATE.trains.map(t => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:var(--bg-surface-alt);border-radius:8px;font-size:0.84rem;">
              <span><strong>#${t.trainNumber}</strong> ${t.trainName}</span>
              <button class="btn btn-danger btn-sm" onclick="adminDeleteTrain(${t.trainNumber})">Remove</button>
            </div>
          `).join('')}
        </div>
        <button class="btn btn-secondary" style="width:100%;" onclick="adminResetDemo()">Clear All Bookings &amp; Reset State</button>
      </div>
    </div>
  `;
}

async function renderAdminAudit() {
  const root = document.getElementById('adminAuditRoot');
  if (!root || !STATE.isAdmin) return;
  const [internal, act] = await Promise.all([apiFetch('/api/admin/internal'), apiFetch('/api/activity')]);
  root.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:18px;margin-bottom:18px;">
      <div class="card">
        <h3 style="margin-bottom:12px;">Internal Passenger Registry (${internal.passengers.length})</h3>
        <div class="table-wrap" style="max-height:320px;overflow-y:auto;">
          <table>
            <thead><tr><th>Pax ID</th><th>Name</th><th>Age</th><th>Gender</th></tr></thead>
            <tbody>
              ${internal.passengers.length ? internal.passengers.map(p => `
                <tr><td style="font-family:monospace;">#${p.passengerId}</td><td><strong>${p.name}</strong></td><td>${p.age}</td><td>${p.gender}</td></tr>
              `).join('') : '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:18px;">No passenger records yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
      <div class="card">
        <h3 style="margin-bottom:12px;">Cancellation &amp; FIFO Promotion Audit (${internal.cancellations.length})</h3>
        <div class="table-wrap" style="max-height:320px;overflow-y:auto;">
          <table>
            <thead><tr><th>ID</th><th>Cancelled PNR</th><th>Train</th><th>Promoted PNR</th><th>Time</th></tr></thead>
            <tbody>
              ${internal.cancellations.length ? internal.cancellations.map(c => `
                <tr>
                  <td>#${c.cancellationId}</td>
                  <td style="font-family:monospace;">${c.pnr} (${c.passengerName})</td>
                  <td>#${c.trainNumber}</td>
                  <td>${c.promotedPnr ? `<span class="badge badge-cnf">${c.promotedPnr} (${c.promotedName})</span>` : 'None'}</td>
                  <td style="font-size:0.78rem;color:var(--text-muted);">${c.cancelledAt}</td>
                </tr>
              `).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:18px;">No cancellations recorded.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <div class="card">
      <h3 style="margin-bottom:12px;">System Event Audit Trail</h3>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:260px;overflow-y:auto;">
        ${(act.activity || []).map(ev => `
          <div style="padding:10px 12px;background:var(--bg-surface-alt);border-radius:8px;display:flex;justify-content:space-between;gap:12px;font-size:0.84rem;">
            <div><span class="badge badge-info">${ev.eventType}</span> ${ev.description}</div>
            <span style="font-family:monospace;font-size:0.76rem;color:var(--text-muted);">${ev.timestamp}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

async function renderAdminFleet() {
  const root = document.getElementById('adminFleetRoot');
  if (!root || !STATE.isAdmin) return;
  await loadTrains();
  root.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px;">
      <div class="card">
        <h3 style="margin-bottom:12px;">Register New Train</h3>
        <form onsubmit="adminAddTrain(event)">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Train # (5 digits)</label><input id="admTrainNum" type="number" class="form-control" placeholder="12903" required /></div>
            <div class="form-group"><label class="form-label">Train Name</label><input id="admTrainName" class="form-control" placeholder="Golden Temple Mail" required /></div>
            <div class="form-group"><label class="form-label">Source Code</label><input id="admSrc" class="form-control" placeholder="MMCT" required /></div>
            <div class="form-group"><label class="form-label">Dest Code</label><input id="admDst" class="form-control" placeholder="NDLS" required /></div>
            <div class="form-group"><label class="form-label">Departure</label><input id="admDep" class="form-control" value="18:45" /></div>
            <div class="form-group"><label class="form-label">Arrival</label><input id="admArr" class="form-control" value="13:55" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="margin-top:14px;width:100%;">Add Train to Fleet</button>
        </form>
      </div>
      <div class="card">
        <h3 style="margin-bottom:12px;">Active Fleet (${STATE.trains.length} Trains)</h3>
        <div style="max-height:260px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">
          ${STATE.trains.map(t => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:var(--bg-surface-alt);border-radius:8px;font-size:0.84rem;">
              <span><strong>#${t.trainNumber}</strong> ${t.trainName}</span>
              <button class="btn btn-danger btn-sm" onclick="adminDeleteTrain(${t.trainNumber}).then(renderAdminFleet)">Remove</button>
            </div>
          `).join('')}
        </div>
        <button class="btn btn-secondary" style="width:100%;" onclick="adminResetDemo()">Clear All Bookings &amp; Reset State</button>
      </div>
    </div>
  `;
}

async function adminAddTrain(e) {
  e.preventDefault();
  try {
    await apiFetch('/api/admin/trains', {
      method: 'POST',
      body: JSON.stringify({
        trainNumber: parseInt(document.getElementById('admTrainNum').value, 10),
        trainName: document.getElementById('admTrainName').value.trim(),
        sourceCode: document.getElementById('admSrc').value.trim().toUpperCase(),
        destCode: document.getElementById('admDst').value.trim().toUpperCase(),
        departureTime: document.getElementById('admDep').value.trim(),
        arrivalTime: document.getElementById('admArr').value.trim(),
        a3Seats: 12, a2Seats: 8, ccSeats: 12
      })
    });
    showToast('Train added and persisted to trains.dat!', 'success');
    renderAdminConsole();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminDeleteTrain(tnum) {
  try {
    await apiFetch(`/api/admin/trains/${tnum}`, { method: 'DELETE' });
    showToast(`Train #${tnum} removed.`, 'info');
    renderAdminConsole();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminResetDemo() {
  try {
    await apiFetch('/api/admin/reset', { method: 'POST' });
    showToast('All bookings cleared to clean state!', 'success');
    await Promise.all([loadTrains(), refreshOverview()]);
    if (document.getElementById('page-admin-console').classList.contains('active')) renderAdminConsole();
    if (document.getElementById('page-admin-audit').classList.contains('active')) renderAdminAudit();
    if (document.getElementById('page-admin-fleet').classList.contains('active')) renderAdminFleet();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function runDemoSimulation() {
  try {
    const res = await apiFetch('/api/demo/seed', { method: 'POST' });
    showToast(res.message || 'Demo simulation data loaded!', 'success');
    await Promise.all([loadTrains(), refreshOverview()]);
    if (document.getElementById('page-my-bookings').classList.contains('active')) loadBookings();
    if (document.getElementById('page-waiting-list').classList.contains('active')) loadWaitingListSection();
    if (document.getElementById('page-seat-availability').classList.contains('active')) loadSeatMap();
    if (document.getElementById('page-admin-console').classList.contains('active')) renderAdminConsole();
    if (document.getElementById('page-admin-audit').classList.contains('active')) renderAdminAudit();
    if (document.getElementById('page-admin-fleet').classList.contains('active')) renderAdminFleet();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

window.addEventListener('DOMContentLoaded', initApp);
