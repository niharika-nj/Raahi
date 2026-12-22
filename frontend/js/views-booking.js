/* ============================================================================
 * RAAHI Views — Book Tickets, My Bookings, PNR Status, Waiting List, Seats
 * ============================================================================ */
(function () {
  const R = window.RAAHI;

  function renderPrintableTicket(b) {
    return `
      <div class="ticket-card">
        <div class="ticket-head">
          <div>
            <div style="font-size:0.74rem;letter-spacing:0.12em;text-transform:uppercase;color:#99f6e4;">RAAHI E-Reservation Slip (Academic Simulation)</div>
            <div style="font-family:var(--font-display);font-size:1.35rem;font-weight:700;margin-top:2px;">${b.trainNumber} · ${R.esc(b.trainName)}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:0.74rem;color:#ccfbf1;">PNR NUMBER</div>
            <div style="font-family:var(--font-mono);font-size:1.4rem;font-weight:700;">${b.pnr}</div>
          </div>
        </div>
        <div class="ticket-body">
          <div class="grid-4 mb-2" style="gap:12px;">
            <div><div class="text-xs text-muted">FROM</div><div class="font-bold">${R.esc(b.from)} · ${R.esc(b.fromName)}</div></div>
            <div><div class="text-xs text-muted">TO</div><div class="font-bold">${R.esc(b.to)} · ${R.esc(b.toName)}</div></div>
            <div><div class="text-xs text-muted">JOURNEY DATE</div><div class="font-bold">${R.esc(b.journeyDate)}</div></div>
            <div><div class="text-xs text-muted">CLASS / QUOTA</div><div class="font-bold">${R.esc(b.classCode)} / ${R.esc(b.quota)}</div></div>
          </div>
          <div class="table-wrap mb-2">
            <table>
              <thead><tr><th>#</th><th>Passenger Name</th><th>Age / Gender</th><th>Coach / Seat</th><th>Initial</th><th>Current Status</th></tr></thead>
              <tbody>
                ${b.passengers.map((p, i) => `
                  <tr>
                    <td>${i + 1}</td>
                    <td><strong>${R.esc(p.name)}</strong></td>
                    <td>${p.age} / ${R.esc(p.gender)}</td>
                    <td class="font-mono">${p.seatNumber > 0 ? `${R.esc(p.coach)}-${p.seatNumber}` : 'WL Queue'}</td>
                    <td>${R.statusBadge(p.initialStatus)}</td>
                    <td>${R.statusBadge(p.currentStatus)}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
          <div class="flex justify-between items-center flex-wrap gap-2">
            <div class="text-xs text-muted">Booking ID: <strong>${R.esc(b.bookingId)}</strong> · Booked: ${R.esc(b.bookedAt)}</div>
            <div class="text-sm">Base: ${R.formatINR(b.baseFarePerPax)} × ${b.passengerCount} + GST ${R.formatINR(b.taxAmount)} = <strong style="color:var(--accent-text);font-size:1.05rem;">${R.formatINR(b.totalFare)}</strong></div>
          </div>
        </div>
      </div>`;
  }

  /* --------------------------------------------------------------------------
   * 4. BOOK TICKETS (Multi-step Workflow)
   * -------------------------------------------------------------------------- */
  R.views.book = async function (container) {
    const d = R.state.bookingDraft;
    const trainObj = R.state.trains.find(t => t.trainNumber === d.trainNumber) || R.state.trains[0];
    if (!trainObj) {
      container.innerHTML = `<div class="empty-state"><h3>No trains available</h3></div>`;
      return;
    }
    d.trainNumber = trainObj.trainNumber;
    if (!trainObj.classes.some(c => c.code === d.classCode)) {
      d.classCode = trainObj.classes[0].code;
    }
    if (!d.from) d.from = trainObj.source;
    if (!d.to) d.to = trainObj.destination;

    const seatData = await R.api.get(`/api/seats?train=${d.trainNumber}&class=${encodeURIComponent(d.classCode)}`);
    const clsObj = trainObj.classes.find(c => c.code === d.classCode);

    // Sync passenger array length
    while (d.passengers.length < d.paxCount) {
      d.passengers.push({ name: '', age: 25, gender: 'Male', berthPref: 'No Pref', preferredSeat: 0 });
    }
    if (d.passengers.length > d.paxCount) d.passengers.length = d.paxCount;

    const steps = [
      [1, 'Select Train'],
      [2, 'Journey & Class'],
      [3, 'Passengers & Seats'],
      [4, 'Review & Confirm'],
      [5, 'Confirmation']
    ];

    let stepBody = '';

    if (d.step === 1) {
      stepBody = `
        <div class="card">
          <h3 class="section-title">Step 1: Choose Your Train</h3>
          <div class="grid-2" style="gap:12px;">
            ${R.state.trains.map(t => `
              <div class="route-chip-card" style="${t.trainNumber===d.trainNumber?'border-color:var(--accent);background:var(--accent-soft);':''}" data-pick-train="${t.trainNumber}">
                <div>
                  <div class="flex items-center gap-1"><span class="tc-num">${t.trainNumber}</span><strong>${R.esc(t.trainName)}</strong></div>
                  <div class="text-xs text-muted mt-1">${t.source} (${t.departureTime}) → ${t.destination} (${t.arrivalTime}) · ${t.duration}</div>
                </div>
                <span class="badge badge-info">${R.esc(t.trainType)}</span>
              </div>`).join('')}
          </div>
          <div class="flex justify-between mt-3">
            <span></span>
            <button class="btn btn-primary" id="bkNext1">Continue ${R.Icons.arrowRight}</button>
          </div>
        </div>`;
    } else if (d.step === 2) {
      const stopOptions = trainObj.stopCodes.map(c => `<option value="${R.esc(c)}">${R.esc(R.stationName(c))} (${R.esc(c)})</option>`).join('');
      stepBody = `
        <div class="card">
          <h3 class="section-title">Step 2: Journey Date, Segment &amp; Class — ${trainObj.trainNumber} ${R.esc(trainObj.trainName)}</h3>
          <div class="grid-3" style="gap:14px;">
            <div class="field"><label>Boarding Station</label><select id="bkFrom" class="select">${stopOptions}</select></div>
            <div class="field"><label>Destination Station</label><select id="bkTo" class="select">${stopOptions}</select></div>
            <div class="field"><label>Journey Date</label><input id="bkDate" type="date" class="input" value="${R.esc(d.journeyDate)}"></div>
            <div class="field">
              <label>Travel Class</label>
              <select id="bkClass" class="select">
                ${trainObj.classes.map(c => `<option value="${R.esc(c.code)}" ${c.code===d.classCode?'selected':''}>${R.esc(c.code)} (${R.esc(c.coach)}) — ${R.formatINR(c.fare)} · ${c.available>0?`AVL ${c.available}`:`WL ${c.wl+1}`}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>Quota (Academic WL Tag)</label>
              <select id="bkQuota" class="select">
                <option value="GN" ${d.quota==='GN'?'selected':''}>General (GNWL)</option>
                <option value="TQ" ${d.quota==='TQ'?'selected':''}>Tatkal (TQWL)</option>
                <option value="RL" ${d.quota==='RL'?'selected':''}>Remote Location (RLWL)</option>
                <option value="PQ" ${d.quota==='PQ'?'selected':''}>Pooled Quota (PQWL)</option>
              </select>
            </div>
            <div class="field">
              <label>Passenger Count</label>
              <select id="bkPaxCount" class="select">
                ${[1,2,3,4,5,6].map(n => `<option value="${n}" ${n===d.paxCount?'selected':''}>${n} Passenger${n>1?'s':''}</option>`).join('')}
              </select>
            </div>
          </div>
          ${seatData.available === 0 ? `<div class="mt-2" style="padding:12px;border-radius:var(--radius-sm);background:var(--brand-amber-soft);color:var(--brand-amber);font-size:0.85rem;"><strong>Heads up:</strong> Coach ${R.esc(clsObj.coach)} currently has 0 available seats. Booking now will enqueue passengers into the C <strong>FIFO Waiting List Queue</strong>!</div>` : ''}
          <div class="flex justify-between mt-3">
            <button class="btn btn-secondary" id="bkPrev2">← Back</button>
            <button class="btn btn-primary" id="bkNext2">Enter Passenger Details ${R.Icons.arrowRight}</button>
          </div>
        </div>`;
    } else if (d.step === 3) {
      const availSeats = seatData.seats.filter(s => s.status === 'AVAILABLE');
      stepBody = `
        <div class="card">
          <h3 class="section-title">Step 3: Passenger Details &amp; Seat Preference</h3>
          <div class="flex" style="flex-direction:column;gap:14px;">
            ${d.passengers.map((p, idx) => `
              <div style="padding:14px;border:1px solid var(--border);border-radius:var(--radius-md);background:var(--surface-muted);">
                <div class="font-bold text-sm mb-1">Passenger ${idx + 1}</div>
                <div class="grid-4" style="gap:10px;">
                  <div class="field"><label>Full Name *</label><input class="input" data-px-name="${idx}" placeholder="e.g. Rohan Sharma" value="${R.esc(p.name)}"></div>
                  <div class="field"><label>Age (1–120) *</label><input type="number" min="1" max="120" class="input" data-px-age="${idx}" value="${p.age}"></div>
                  <div class="field"><label>Gender</label>
                    <select class="select" data-px-gender="${idx}">
                      ${['Male','Female','Other'].map(g => `<option ${p.gender===g?'selected':''}>${g}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field"><label>Berth / Seat Preference</label>
                    <select class="select" data-px-seat="${idx}">
                      <option value="0">Auto-assign best available</option>
                      ${availSeats.map(s => `<option value="${s.seatNumber}" ${Number(p.preferredSeat)===s.seatNumber?'selected':''}>${R.esc(s.coach)}-${s.seatNumber} (${R.esc(s.berthType)})</option>`).join('')}
                    </select>
                  </div>
                </div>
              </div>`).join('')}
          </div>
          <div class="grid-2 mt-2" style="gap:12px;">
            <div class="field"><label>Contact Email</label><input id="bkEmail" type="email" class="input" placeholder="traveller@raahi.local" value="${R.esc(d.contactEmail)}"></div>
            <div class="field"><label>Contact Phone</label><input id="bkPhone" class="input" placeholder="9876543210" value="${R.esc(d.contactPhone)}"></div>
          </div>
          <div class="flex justify-between mt-3">
            <button class="btn btn-secondary" id="bkPrev3">← Back</button>
            <button class="btn btn-primary" id="bkNext3">Review Booking ${R.Icons.arrowRight}</button>
          </div>
        </div>`;
    } else if (d.step === 4) {
      const sub = clsObj.fare * d.paxCount;
      const tax = Math.floor((sub * 5) / 100);
      const total = sub + tax;
      stepBody = `
        <div class="card">
          <h3 class="section-title">Step 4: Review &amp; Confirm Reservation</h3>
          <div class="grid-2 mb-2" style="gap:16px;">
            <div style="padding:16px;border-radius:var(--radius-md);background:var(--surface-muted);">
              <div class="text-xs text-muted">JOURNEY SUMMARY</div>
              <div class="font-bold mt-1">${trainObj.trainNumber} · ${R.esc(trainObj.trainName)}</div>
              <div class="text-sm mt-1">${R.esc(d.from)} (${R.esc(R.stationName(d.from))}) → ${R.esc(d.to)} (${R.esc(R.stationName(d.to))})</div>
              <div class="text-sm text-muted mt-1">Date: <strong>${R.esc(d.journeyDate)}</strong> · Class: <strong>${R.esc(d.classCode)}</strong> · Quota: <strong>${R.esc(d.quota)}</strong></div>
            </div>
            <div style="padding:16px;border-radius:var(--radius-md);background:var(--surface-muted);">
              <div class="text-xs text-muted">SIMULATED FARE BREAKDOWN</div>
              <div class="flex justify-between text-sm mt-1"><span>Base Fare (${R.formatINR(clsObj.fare)} × ${d.paxCount})</span><span>${R.formatINR(sub)}</span></div>
              <div class="flex justify-between text-sm mt-1"><span>Simulated GST (5%)</span><span>${R.formatINR(tax)}</span></div>
              <div class="flex justify-between font-bold mt-1" style="border-top:1px solid var(--border);padding-top:6px;"><span>Total Payable</span><span style="color:var(--accent-text);">${R.formatINR(total)}</span></div>
            </div>
          </div>
          <div class="table-wrap mb-3">
            <table>
              <thead><tr><th>#</th><th>Name</th><th>Age</th><th>Gender</th><th>Seat Request</th></tr></thead>
              <tbody>
                ${d.passengers.map((p, i) => `<tr><td>${i+1}</td><td><strong>${R.esc(p.name)}</strong></td><td>${p.age}</td><td>${R.esc(p.gender)}</td><td>${p.preferredSeat>0?`${R.esc(clsObj.coach)}-${p.preferredSeat}`:'Auto-assign / WL'}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
          <div class="flex justify-between">
            <button class="btn btn-secondary" id="bkPrev4">← Edit Passengers</button>
            <button class="btn btn-primary btn-lg" id="bkConfirmBtn">${R.Icons.check} Confirm Booking in C Backend</button>
          </div>
        </div>`;
    } else if (d.step === 5 && d.lastConfirmed) {
      stepBody = `
        <div class="mb-2 flex justify-between items-center flex-wrap gap-2 no-print">
          <div class="flex items-center gap-2">
            <span class="badge badge-cnf">Booking Processed</span>
            <span class="text-sm text-muted">Persisted atomically to reservations.dat, passengers.dat &amp; seats.dat</span>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-secondary btn-sm" onclick="window.print()">Print Ticket</button>
            <button class="btn btn-secondary btn-sm" id="bkTrackPnr">Track PNR</button>
            <button class="btn btn-primary btn-sm" id="bkAnother">Book Another</button>
          </div>
        </div>
        ${renderPrintableTicket(d.lastConfirmed)}`;
    }

    container.innerHTML = `
      <div class="view-header no-print">
        <div>
          <h1 class="view-title">Book Tickets</h1>
          <p class="view-subtitle">End-to-end reservation processed by the pure C server with duplicate-seat checks &amp; automatic WL enqueue.</p>
        </div>
      </div>
      <div class="stepper no-print">
        ${steps.map(([n, lbl]) => `<div class="step-item ${d.step===n?'active':(d.step>n?'done':'')}">${d.step>n?'✓':n}. ${lbl}</div>`).join('')}
      </div>
      ${stepBody}
    `;

    // Bind step handlers
    if (d.step === 1) {
      container.querySelectorAll('[data-pick-train]').forEach(el => {
        el.onclick = () => {
          const tNo = Number(el.dataset.pickTrain);
          const tr = R.state.trains.find(x => x.trainNumber === tNo);
          d.trainNumber = tNo; d.from = tr.source; d.to = tr.destination; d.classCode = tr.classes[0].code;
          R.views.book(container);
        };
      });
      document.getElementById('bkNext1').onclick = () => { d.step = 2; R.views.book(container); };
    } else if (d.step === 2) {
      const fSel = document.getElementById('bkFrom'), tSel = document.getElementById('bkTo');
      if (trainObj.stopCodes.includes(d.from)) fSel.value = d.from;
      if (trainObj.stopCodes.includes(d.to)) tSel.value = d.to;
      document.getElementById('bkClass').onchange = (e) => { d.classCode = e.target.value; R.views.book(container); };
      document.getElementById('bkPrev2').onclick = () => { d.step = 1; R.views.book(container); };
      document.getElementById('bkNext2').onclick = () => {
        d.from = fSel.value; d.to = tSel.value;
        d.journeyDate = document.getElementById('bkDate').value;
        d.classCode = document.getElementById('bkClass').value;
        d.quota = document.getElementById('bkQuota').value;
        d.paxCount = Number(document.getElementById('bkPaxCount').value) || 1;
        if (trainObj.stopCodes.indexOf(d.from) >= trainObj.stopCodes.indexOf(d.to)) {
          R.toast('Destination station must come after boarding station along the route.', 'error');
          return;
        }
        d.step = 3; R.views.book(container);
      };
    } else if (d.step === 3) {
      document.getElementById('bkPrev3').onclick = () => { d.step = 2; R.views.book(container); };
      document.getElementById('bkNext3').onclick = () => {
        const names = container.querySelectorAll('[data-px-name]');
        for (let i = 0; i < d.paxCount; i++) {
          const name = names[i].value.trim();
          const age = Number(container.querySelector(`[data-px-age="${i}"]`).value);
          const gender = container.querySelector(`[data-px-gender="${i}"]`).value;
          const preferredSeat = Number(container.querySelector(`[data-px-seat="${i}"]`).value) || 0;
          if (name.length < 2) { R.toast(`Enter valid name for Passenger ${i+1}.`, 'error'); return; }
          if (!(age >= 1 && age <= 120)) { R.toast(`Age for Passenger ${i+1} must be 1–120.`, 'error'); return; }
          d.passengers[i] = { name, age, gender, berthPref: 'No Pref', preferredSeat };
        }
        d.contactEmail = document.getElementById('bkEmail').value.trim();
        d.contactPhone = document.getElementById('bkPhone').value.trim();
        d.step = 4; R.views.book(container);
      };
    } else if (d.step === 4) {
      document.getElementById('bkPrev4').onclick = () => { d.step = 3; R.views.book(container); };
      document.getElementById('bkConfirmBtn').onclick = async () => {
        try {
          const btn = document.getElementById('bkConfirmBtn');
          btn.disabled = true; btn.textContent = 'Processing in C…';
          const created = await R.api.post('/api/bookings', {
            trainNumber: d.trainNumber,
            from: d.from,
            to: d.to,
            journeyDate: d.journeyDate,
            classCode: d.classCode,
            quota: d.quota,
            contactEmail: d.contactEmail,
            contactPhone: d.contactPhone,
            passengers: d.passengers
          });
          d.lastConfirmed = created;
          d.step = 5;
          await R.refreshShellData();
          R.toast(`Booking created! PNR <strong>${created.pnr}</strong> — ${R.esc(created.overallStatus)}`, 'success');
          R.views.book(container);
        } catch (err) {
          R.toast(R.esc(err.message), 'error');
          const btn = document.getElementById('bkConfirmBtn');
          if (btn) { btn.disabled = false; btn.textContent = 'Confirm Booking in C Backend'; }
        }
      };
    } else if (d.step === 5) {
      document.getElementById('bkTrackPnr').onclick = () => {
        R.state.pnrQuery = String(d.lastConfirmed.pnr);
        R.navigate('pnr');
      };
      document.getElementById('bkAnother').onclick = () => {
        d.step = 1; d.lastConfirmed = null; d.passengers = [{ name: '', age: 25, gender: 'Male', berthPref: 'No Pref', preferredSeat: 0 }];
        R.views.book(container);
      };
    }
  };

  /* --------------------------------------------------------------------------
   * 5. MY BOOKINGS (List, View Ticket & Cancel with WL Promotion)
   * -------------------------------------------------------------------------- */
  R.views.bookings = async function (container) {
    const res = await R.api.get('/api/bookings');
    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">My Bookings</h1>
          <p class="view-subtitle">All reservations stored in <code class="font-mono">reservations.dat</code>. Cancelling a confirmed booking automatically triggers C FIFO waiting-list promotion.</p>
        </div>
        <button class="btn btn-primary btn-sm" id="mbNewBtn">${R.Icons.ticket} New Booking</button>
      </div>

      ${res.bookings.length === 0 ? `<div class="empty-state"><h3>No bookings yet</h3><p class="mt-1">Create your first reservation to see it stored here.</p></div>` : `
      <div class="table-wrap">
        <table>
          <thead><tr><th>PNR</th><th>Train</th><th>Route</th><th>Date</th><th>Class</th><th>Pax</th><th>Fare</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${res.bookings.map(b => `
              <tr>
                <td class="font-mono font-bold">${b.pnr}</td>
                <td><strong>${b.trainNumber}</strong><div class="text-xs text-muted">${R.esc(b.trainName)}</div></td>
                <td>${R.esc(b.from)} → ${R.esc(b.to)}</td>
                <td>${R.esc(b.journeyDate)}</td>
                <td><span class="badge badge-neutral">${R.esc(b.classCode)}</span></td>
                <td>${b.passengerCount}</td>
                <td>${R.formatINR(b.totalFare)}</td>
                <td>${R.statusBadge(b.overallStatus)}</td>
                <td>
                  <div class="flex gap-1">
                    <button class="btn btn-secondary btn-sm" data-view-pnr="${b.pnr}">Ticket</button>
                    ${!b.cancelled ? `<button class="btn btn-danger btn-sm" data-cancel-pnr="${b.pnr}">Cancel</button>` : ''}
                  </div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`}
    `;

    document.getElementById('mbNewBtn').onclick = () => { R.state.bookingDraft.step = 1; R.navigate('book'); };
    container.querySelectorAll('[data-view-pnr]').forEach(btn => {
      btn.onclick = () => {
        const b = res.bookings.find(x => String(x.pnr) === btn.dataset.viewPnr);
        R.showModal(`Ticket Details · PNR ${b.pnr}`, renderPrintableTicket(b) +
          `<div class="flex justify-between mt-2 no-print"><span class="text-xs text-muted">Status refreshed live from C</span><button class="btn btn-primary btn-sm" onclick="window.print()">Print</button></div>`, { wide: true });
      };
    });
    container.querySelectorAll('[data-cancel-pnr]').forEach(btn => {
      btn.onclick = () => {
        const pnr = Number(btn.dataset.cancelPnr);
        const b = res.bookings.find(x => x.pnr === pnr);
        R.showModal(`Cancel PNR ${pnr}?`, `
          <p class="text-sm text-muted mb-2">Cancelling <strong>${R.esc(b.trainNumber)} ${R.esc(b.trainName)}</strong> (${R.esc(b.classCode)}) will release occupied seat(s) and automatically promote the front eligible passenger(s) from the FIFO waiting list.</p>
          <div class="field mb-2"><label>Reason (optional)</label><input id="cancelReason" class="input" value="Change of travel plans"></div>
          <div class="flex justify-between gap-2">
            <button class="btn btn-secondary" onclick="RAAHI.closeModal()">Keep Booking</button>
            <button class="btn btn-danger" id="confirmCancelBtn">Confirm Cancellation</button>
          </div>`);
        document.getElementById('confirmCancelBtn').onclick = async () => {
          try {
            const reason = document.getElementById('cancelReason').value.trim();
            const cRes = await R.api.post('/api/bookings/cancel', { pnr, reason });
            R.closeModal();
            await R.refreshShellData();
            if (cRes.promotedCount > 0) {
              const names = cRes.promotions.map(p => `${R.esc(p.passengerName)} → ${R.esc(p.coach)}-${p.seatNumber}`).join(', ');
              R.toast(`PNR ${pnr} cancelled. <strong>${cRes.promotedCount} WL promoted:</strong> ${names}`, 'success');
            } else {
              R.toast(`PNR ${pnr} cancelled cleanly.`, 'success');
            }
            R.views.bookings(container);
          } catch (err) {
            R.toast(R.esc(err.message), 'error');
          }
        };
      };
    });
  };

  /* --------------------------------------------------------------------------
   * 6. PNR STATUS TRACKER (Internal RAAHI Tracker)
   * -------------------------------------------------------------------------- */
  R.views.pnr = async function (container) {
    const allRes = await R.api.get('/api/bookings');
    const samplePnrs = allRes.bookings.slice(0, 5);
    let resultHtml = '';

    if (R.state.pnrQuery) {
      try {
        const b = await R.api.get('/api/pnr/' + encodeURIComponent(R.state.pnrQuery));
        const st = b.overallStatus;
        const isCan = b.cancelled;
        const isCnf = st.startsWith('CNF');
        resultHtml = `
          <div class="card mb-2">
            <div class="flex justify-between items-center flex-wrap gap-2 mb-1">
              <h3 class="section-title" style="margin:0;">Status Timeline</h3>
              ${R.statusBadge(st)}
            </div>
            <div class="timeline">
              <div class="tl-step done"><div class="tl-dot">1</div><div class="text-xs font-bold">Booking Created</div><div class="text-xs text-muted">${R.esc(b.bookedAt.slice(0,10))}</div></div>
              <div class="tl-step done"><div class="tl-dot">2</div><div class="text-xs font-bold">C Backend Verified</div><div class="text-xs text-muted">PNR Generated</div></div>
              <div class="tl-step ${isCan?'cancel':(isCnf?'done':'warn')}"><div class="tl-dot">${isCan?'✕':(isCnf?'✓':'WL')}</div><div class="text-xs font-bold">${R.esc(st)}</div><div class="text-xs text-muted">${isCan?'Released':'Current Status'}</div></div>
            </div>
          </div>
          ${renderPrintableTicket(b)}`;
      } catch (err) {
        resultHtml = `<div class="empty-state"><h3>PNR Not Found</h3><p class="mt-1">${R.esc(err.message)}</p></div>`;
      }
    }

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">PNR Status Tracker</h1>
          <p class="view-subtitle">Internal RAAHI booking-status tracker (local academic simulation — not live official IRCTC/NTES PNR enquiry).</p>
        </div>
      </div>

      <div class="card mb-3">
        <form id="pnrForm" class="input-row">
          <div class="field" style="flex:1;min-width:220px;">
            <label for="pnrInput">Enter RAAHI 10-Digit PNR</label>
            <input id="pnrInput" class="input font-mono" placeholder="e.g. 8824001001" value="${R.esc(R.state.pnrQuery)}">
          </div>
          <button type="submit" class="btn btn-primary" style="height:40px;">${R.Icons.search} Check Status</button>
        </form>
        <div class="flex gap-1 flex-wrap mt-2 items-center">
          <span class="text-xs text-muted">Try active PNRs:</span>
          ${samplePnrs.map(b => `<button class="btn btn-ghost btn-sm font-mono" data-quick-pnr="${b.pnr}">${b.pnr} (${R.esc(b.overallStatus)})</button>`).join('')}
        </div>
      </div>

      ${resultHtml || `<div class="empty-state"><h3>Enter a PNR above</h3><p class="mt-1">Select any quick-pick PNR or paste your booking confirmation number to view its timeline.</p></div>`}
    `;

    document.getElementById('pnrForm').onsubmit = (e) => {
      e.preventDefault();
      R.state.pnrQuery = document.getElementById('pnrInput').value.trim();
      R.views.pnr(container);
    };
    container.querySelectorAll('[data-quick-pnr]').forEach(btn => {
      btn.onclick = () => { R.state.pnrQuery = btn.dataset.quickPnr; R.views.pnr(container); };
    });
  };

  /* --------------------------------------------------------------------------
   * 7. WAITING LIST TRACKER (Animated FIFO Queue)
   * -------------------------------------------------------------------------- */
  R.views.waiting = async function (container) {
    const [wlData, bData] = await Promise.all([
      R.api.get('/api/waiting-list'),
      R.api.get('/api/bookings')
    ]);
    const cnfBookings = bData.bookings.filter(b => !b.cancelled && b.overallStatus.startsWith('CNF'));

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">Waiting List Tracker</h1>
          <p class="view-subtitle">Simplified FIFO Queue implemented in C using a dynamically allocated linked list (<code class="font-mono">front → ... → rear</code>).</p>
        </div>
        <span class="badge badge-wl">${wlData.count} passenger${wlData.count===1?'':'s'} waiting</span>
      </div>

      <!-- Visual Queue Pipeline -->
      <div class="card mb-3">
        <div class="flex justify-between items-center flex-wrap gap-2 mb-1">
          <h3 class="section-title" style="margin:0;">Live FIFO Queue Pipeline</h3>
          <button class="btn btn-primary btn-sm" id="wlDemoPromoteBtn">Simulate Cancellation &amp; Auto-Promote Next WL</button>
        </div>
        <p class="text-xs text-muted mb-1">When a confirmed seat is released, <code class="font-mono">wl_dequeue_eligible()</code> promotes the earliest eligible node from <strong>FRONT</strong> and shifts remaining queue positions.</p>

        ${wlData.queue.length === 0 ? `<div class="empty-state mt-2"><h3>Queue is empty (front == NULL, rear == NULL)</h3><p class="mt-1">Book more passengers on a full coach (like 22436 CC) to watch FIFO enqueueing.</p></div>` : `
        <div class="queue-track">
          ${wlData.queue.map((q, idx) => `
            <div class="queue-node ${idx === 0 ? 'front' : ''}">
              <div class="queue-ptr-tag">${idx === 0 ? 'FRONT · NEXT OUT' : (idx === wlData.queue.length - 1 ? 'REAR · LAST IN' : `NODE #${idx + 1}`)}</div>
              <div class="font-bold">${R.esc(q.passengerName)}</div>
              <div class="text-xs text-muted font-mono">PNR ${q.pnr}</div>
              <div class="text-xs mt-1">${q.trainNumber} · ${R.esc(q.classCode)}</div>
              <div class="flex items-center gap-1 mt-1">
                ${R.statusBadge(`${q.wlCategory} ${q.currentPosition}`)}
                <span class="text-xs text-muted">init: ${q.initialPosition}</span>
              </div>
            </div>
            ${idx < wlData.queue.length - 1 ? '<div class="queue-arrow">→</div>' : ''}
          `).join('')}
        </div>`}
      </div>

      <div class="grid-2 mb-3">
        <div class="card">
          <h3 class="section-title">Queue Records Table</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>PNR</th><th>Passenger</th><th>Train</th><th>Class</th><th>Init</th><th>Current</th></tr></thead>
              <tbody>
                ${wlData.queue.map(q => `
                  <tr>
                    <td class="font-mono">${q.pnr}</td>
                    <td><strong>${R.esc(q.passengerName)}</strong></td>
                    <td>${q.trainNumber}</td>
                    <td>${R.esc(q.classCode)}</td>
                    <td>${R.esc(q.wlCategory)} ${q.initialPosition}</td>
                    <td>${R.statusBadge(`${q.wlCategory} ${q.currentPosition}`)}</td>
                  </tr>`).join('') || '<tr><td colspan="6" class="text-muted">No waiting-list records.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <h3 class="section-title">Railway Waiting-List Categories</h3>
          <p class="text-xs text-muted mb-2">Terminology explained for academic context. RAAHI models promotion using a simplified FIFO queue rather than full Indian Railways chart/quota algorithms.</p>
          <div class="flex" style="flex-direction:column;gap:8px;">
            ${[
              ['CNF', 'Confirmed', 'badge-cnf', 'Guaranteed berth/seat allocated in coach inventory.'],
              ['RAC', 'Reservation Against Cancellation', 'badge-rac', 'Shared berth allowing boarding; upgrades to CNF on cancellation.'],
              ['GNWL', 'General Waiting List', 'badge-wl', 'Passengers booking from origin station (highest confirmation priority).'],
              ['RLWL', 'Remote Location WL', 'badge-wl', 'Bookings from intermediate stations sharing a separate quota pool.'],
              ['PQWL', 'Pooled Quota WL', 'badge-wl', 'Shared quota between smaller intermediate stations.'],
              ['TQWL', 'Tatkal Waiting List', 'badge-wl', 'Last-minute Tatkal quota waiting list.']
            ].map(([code, name, cls, desc]) => `
              <div class="flex gap-2 items-center" style="font-size:0.83rem;">
                <span class="badge ${cls}" style="min-width:56px;justify-content:center;">${code}</span>
                <div><strong>${name}:</strong> <span class="text-muted">${desc}</span></div>
              </div>`).join('')}
          </div>
        </div>
      </div>
    `;

    document.getElementById('wlDemoPromoteBtn').onclick = async () => {
      if (wlData.queue.length === 0) {
        R.toast('No passengers in the waiting list yet.', 'error');
        return;
      }
      const target = wlData.queue[0];
      const eligibleCnf = cnfBookings.find(b => b.trainNumber === target.trainNumber && b.classCode === target.classCode);
      if (!eligibleCnf) {
        R.toast(`No confirmed booking left to cancel on ${target.trainNumber} ${target.classCode}.`, 'error');
        return;
      }
      try {
        const res = await R.api.post('/api/bookings/cancel', { pnr: eligibleCnf.pnr, reason: 'Live WL FIFO promotion demo' });
        await R.refreshShellData();
        const promotedNames = (res.promotions || []).map(p => `<strong>${R.esc(p.passengerName)}</strong> → ${R.esc(p.coach)}-${p.seatNumber}`).join(', ');
        R.toast(`Cancelled PNR ${eligibleCnf.pnr}! Promoted: ${promotedNames || 'None'}`, 'success');
        R.views.waiting(container);
      } catch (err) {
        R.toast(R.esc(err.message), 'error');
      }
    };
  };

  /* --------------------------------------------------------------------------
   * 8. SEAT AVAILABILITY & COACH EXPLORER
   * -------------------------------------------------------------------------- */
  R.views.seats = async function (container) {
    const sv = R.state.seatView;
    const trainObj = R.state.trains.find(t => t.trainNumber === sv.trainNumber) || R.state.trains[0];
    if (!trainObj) return;
    sv.trainNumber = trainObj.trainNumber;
    if (!trainObj.classes.some(c => c.code === sv.classCode)) {
      sv.classCode = trainObj.classes[0].code;
    }
    const data = await R.api.get(`/api/seats?train=${sv.trainNumber}&class=${encodeURIComponent(sv.classCode)}`);
    let selectedSeat = null;

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">Seat Availability &amp; Coach Explorer</h1>
          <p class="view-subtitle">Interactive berth matrix synced directly with <code class="font-mono">seats.dat</code>. Only classes operating on the selected train are shown.</p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <select id="svTrain" class="select" style="width:auto;">
            ${R.state.trains.map(t => `<option value="${t.trainNumber}" ${t.trainNumber===sv.trainNumber?'selected':''}>${t.trainNumber} — ${R.esc(t.trainName)}</option>`).join('')}
          </select>
          <select id="svClass" class="select" style="width:auto;">
            ${trainObj.classes.map(c => `<option value="${R.esc(c.code)}" ${c.code===sv.classCode?'selected':''}>${R.esc(c.code)} (Coach ${R.esc(c.coach)})</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="grid-3 mb-3">
        <div class="metric-card"><div class="metric-label">Available Seats</div><div class="metric-value" style="color:var(--brand-emerald);">${data.available}</div></div>
        <div class="metric-card"><div class="metric-label">Booked / Occupied</div><div class="metric-value" style="color:var(--brand-rose);">${data.booked}</div></div>
        <div class="metric-card"><div class="metric-label">Coach Total</div><div class="metric-value">${data.seats.length}</div></div>
      </div>

      <div class="grid-2" style="grid-template-columns:1.5fr 1fr;">
        <div class="card">
          <div class="seat-legend">
            <span class="legend-item"><span class="legend-dot" style="background:var(--brand-emerald-soft);border-color:var(--brand-emerald);"></span> Available</span>
            <span class="legend-item"><span class="legend-dot" style="background:var(--brand-rose-soft);border-color:var(--brand-rose);"></span> Booked</span>
            <span class="legend-item"><span class="legend-dot" style="background:var(--brand-teal);border-color:var(--brand-teal);"></span> Selected</span>
          </div>
          <div class="coach-shell">
            <div class="text-xs font-mono text-muted mb-2">COACH ${R.esc(data.seats[0]?.coach || '--')} · CLASS ${R.esc(sv.classCode)} · ${R.esc(trainObj.trainName)}</div>
            <div class="coach-grid">
              ${data.seats.map(s => `
                <button class="seat-block ${s.status==='AVAILABLE'?'available':'booked'}" data-seat-no="${s.seatNumber}" ${s.status!=='AVAILABLE'?'title="Occupied"':''}>
                  <span class="s-no">${R.esc(s.coach)}-${s.seatNumber}</span>
                  <span class="s-berth">${R.esc(s.berthType)}</span>
                  <span class="s-state">${s.status==='AVAILABLE'?'FREE':'BOOKED'}</span>
                </button>`).join('')}
            </div>
          </div>
        </div>

        <div class="card" id="seatInspector">
          <h3 class="section-title">Seat Inspector</h3>
          <p class="text-sm text-muted">Click any berth in the coach layout to inspect its allocation, berth type, or start a booking directly for that seat.</p>
        </div>
      </div>
    `;

    document.getElementById('svTrain').onchange = (e) => { sv.trainNumber = Number(e.target.value); R.views.seats(container); };
    document.getElementById('svClass').onchange = (e) => { sv.classCode = e.target.value; R.views.seats(container); };

    container.querySelectorAll('[data-seat-no]').forEach(btn => {
      btn.onclick = () => {
        const sNo = Number(btn.dataset.seatNo);
        const s = data.seats.find(x => x.seatNumber === sNo);
        container.querySelectorAll('.seat-block.selected').forEach(el => { el.classList.remove('selected'); el.classList.add('available'); });
        if (s.status === 'AVAILABLE') {
          btn.classList.remove('available'); btn.classList.add('selected');
          selectedSeat = s;
        }
        document.getElementById('seatInspector').innerHTML = `
          <h3 class="section-title">Seat ${R.esc(s.coach)}-${s.seatNumber}</h3>
          <div class="flex gap-2 items-center mb-2">${R.statusBadge(s.status === 'AVAILABLE' ? 'CNF READY' : 'BOOKED')}<span class="badge badge-neutral">${R.esc(s.berthType)}</span></div>
          <p class="text-sm text-muted mb-2">${s.status === 'AVAILABLE'
            ? 'This berth is free and ready to be reserved. Duplicate seat allocation is blocked by the C backend.'
            : `Allocated to <strong>${R.esc(s.passengerName || 'Passenger')}</strong> (PNR <span class="font-mono">${s.pnr}</span>).`}</p>
          ${s.status === 'AVAILABLE' ? `<button class="btn btn-primary btn-sm" id="bookThisSeatBtn">Book Seat ${R.esc(s.coach)}-${s.seatNumber}</button>` :
            `<button class="btn btn-secondary btn-sm" id="inspectPnrBtn">Track PNR ${s.pnr}</button>`}
        `;
        const bBtn = document.getElementById('bookThisSeatBtn');
        if (bBtn) bBtn.onclick = () => {
          const d = R.state.bookingDraft;
          d.step = 3; d.trainNumber = sv.trainNumber; d.classCode = sv.classCode;
          d.from = trainObj.source; d.to = trainObj.destination; d.paxCount = 1;
          d.passengers = [{ name: '', age: 25, gender: 'Male', berthPref: 'No Pref', preferredSeat: s.seatNumber }];
          R.navigate('book');
        };
        const pBtn = document.getElementById('inspectPnrBtn');
        if (pBtn) pBtn.onclick = () => { R.state.pnrQuery = String(s.pnr); R.navigate('pnr'); };
      };
    });
  };
})();
