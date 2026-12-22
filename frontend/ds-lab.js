/* ==========================================================================
   RAAHI — Interactive Data Structures Lab & Algorithm Explorer
   ========================================================================== */

(function() {
  let labArray = [12951, 12002, 12301, 12627, 12621];
  let labLL = [
    { pnr: 45218010, name: 'Aarav', status: 'CNF' },
    { pnr: 45218011, name: 'Priya', status: 'CNF' },
    { pnr: 45218014, name: 'Vikram', status: 'WL 1' }
  ];
  let labQueue = ['WL1: Vikram', 'WL2: Meera', 'WL3: Kabir'];
  let activeDsTab = 'queue';

  window.renderDsLab = function() {
    const root = document.getElementById('dsLabRoot');
    if (!root) return;

    const tabs = [
      { id: 'queue', label: 'FIFO Queue (Waiting List)' },
      { id: 'array', label: 'Arrays (Train Records)' },
      { id: 'struct', label: 'C Structures' },
      { id: 'll', label: 'Linked List (Reservations)' },
      { id: 'search', label: 'Searching (Linear & Binary)' },
      { id: 'sort', label: 'Sorting (Bubble & Selection)' },
      { id: 'file', label: 'File Handling (.dat)' },
      { id: 'pointers', label: 'Pointers & Dynamic Memory' }
    ];

    root.innerHTML = `
      <div class="tabs-bar">
        ${tabs.map(t => `<button class="tab-btn ${activeDsTab === t.id ? 'active' : ''}" onclick="window.switchDsTab('${t.id}')">${t.label}</button>`).join('')}
      </div>
      <div id="dsLabStage"></div>
    `;
    renderDsStage();
  };

  window.switchDsTab = function(id) {
    activeDsTab = id;
    window.renderDsLab();
  };

  function renderDsStage() {
    const stage = document.getElementById('dsLabStage');
    if (!stage) return;

    if (activeDsTab === 'queue') {
      stage.innerHTML = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <h3>FIFO Waiting-List Queue Simulation</h3>
            <span class="badge badge-info">Enqueue O(1) / Dequeue O(n) array shift</span>
          </div>
          <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:14px;">
            New waiting-list passengers enter at the <strong>Rear</strong>. When a confirmed ticket is cancelled, the passenger at the <strong>Front</strong> is dequeued and promoted to <code>CNF</code>.
          </p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
            <input id="dsQueueInput" class="form-control" style="max-width:220px;" placeholder="Passenger name" value="Neha" />
            <button class="btn btn-primary btn-sm" onclick="window.dsQueueEnqueue()">Enqueue (Join WL)</button>
            <button class="btn btn-secondary btn-sm" onclick="window.dsQueueDequeue()">Dequeue (Promote Front)</button>
            <button class="btn btn-secondary btn-sm" onclick="window.dsQueueReset()">Reset Queue</button>
          </div>
          <div class="queue-track">
            ${labQueue.length ? labQueue.map((item, idx) => `
              <div class="queue-node">
                <div style="font-size:0.72rem;color:var(--accent-primary);font-weight:700;">${idx === 0 ? 'FRONT (Next CNF)' : idx === labQueue.length - 1 ? 'REAR' : `Index [${idx}]`}</div>
                <div style="font-weight:700;margin-top:4px;">${item}</div>
              </div>
              ${idx < labQueue.length - 1 ? '<div class="queue-arrow">&larr;</div>' : ''}
            `).join('') : '<div style="color:var(--text-muted);">Queue is empty (Front = -1, Rear = -1)</div>'}
          </div>
          <pre class="code-viewer" style="margin-top:14px;">/* Real C code from backend/waiting_list.c */
int wl_promote_next(int trainNumber, const char* classCode, ...) {
    int frontIdx = -1;
    for (int i = 0; i &lt; g_waiting_count; i++) {
        if (g_waiting_list[i].active &amp;&amp; g_waiting_list[i].trainNumber == trainNumber) {
            frontIdx = i; break; /* FIFO Front */
        }
    }
    if (frontIdx == -1) return 0;
    WaitingNode promoted = g_waiting_list[frontIdx];
    for (int i = frontIdx; i &lt; g_waiting_count - 1; i++) {
        g_waiting_list[i] = g_waiting_list[i + 1]; /* Shift queue */
    }
    g_waiting_count--;
    return 1;
}</pre>
        </div>
      `;
    } else if (activeDsTab === 'array') {
      stage.innerHTML = `
        <div class="card">
          <h3>Contiguous Array of Train Records</h3>
          <p style="font-size:0.88rem;color:var(--text-secondary);margin:8px 0 14px;">
            <code>Train g_trains[MAX_TRAINS]</code> stores train records in contiguous memory for O(1) index access.
          </p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
            <input id="dsArrInput" type="number" class="form-control" style="max-width:160px;" value="12859" />
            <button class="btn btn-primary btn-sm" onclick="window.dsArrAdd()">Insert</button>
            <button class="btn btn-secondary btn-sm" onclick="window.dsArrSearch()">Search</button>
            <button class="btn btn-danger btn-sm" onclick="window.dsArrPop()">Remove Last</button>
          </div>
          <div id="dsArrVis" style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
            ${labArray.map((val, idx) => `
              <div style="padding:12px 16px;border-radius:10px;background:var(--bg-surface-alt);border:1.5px solid var(--border-strong);text-align:center;">
                <div style="font-size:0.72rem;color:var(--text-muted);">Index [${idx}]</div>
                <div style="font-weight:800;font-family:monospace;color:var(--accent-primary);">${val}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (activeDsTab === 'struct') {
      stage.innerHTML = `
        <div class="card">
          <h3>C Structures (<code>struct Train</code>, <code>struct Passenger</code>, <code>struct Reservation</code>)</h3>
          <p style="font-size:0.88rem;color:var(--text-secondary);margin:8px 0 14px;">Structures group heterogeneous fields into a single composite record stored directly in binary <code>.dat</code> files.</p>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;">
            <pre class="code-viewer">struct Train {
  int trainNumber;
  char trainName[80];
  char sourceCode[12];
  char destCode[12];
  int distanceKm;
};</pre>
            <pre class="code-viewer">struct Reservation {
  int pnr;
  int trainNumber;
  int passengerId;
  int seatNumber;
  char status[16];
};</pre>
          </div>
        </div>
      `;
    } else if (activeDsTab === 'll') {
      stage.innerHTML = `
        <div class="card">
          <h3>Singly Linked List (Dynamic Reservation Traversal)</h3>
          <p style="font-size:0.88rem;color:var(--text-secondary);margin:8px 0 14px;">
            In <code>booking.c</code>, <code>booking_build_linked_list()</code> dynamically allocates <code>ReservationLLNode</code> nodes with <code>malloc()</code>, links <code>next</code> pointers, traverses them, and frees memory with <code>free()</code>.
          </p>
          <div style="display:flex;gap:10px;margin-bottom:14px;">
            <button class="btn btn-primary btn-sm" onclick="window.dsLlAppend()">Insert Tail Node</button>
            <button class="btn btn-danger btn-sm" onclick="window.dsLlPop()">Delete Head Node</button>
          </div>
          <div class="queue-track">
            <span class="badge badge-info">HEAD</span><div class="queue-arrow">&rarr;</div>
            ${labLL.map(n => `
              <div class="queue-node">
                <div style="font-size:0.74rem;color:var(--text-muted);">PNR ${n.pnr}</div>
                <div style="font-weight:700;">${n.name} (${n.status})</div>
                <div style="font-size:0.72rem;color:var(--accent-primary);margin-top:4px;">next &rarr;</div>
              </div>
            `).join('<div class="queue-arrow">&rarr;</div>')}
            <div class="queue-arrow">&rarr;</div><span class="badge badge-neutral">NULL</span>
          </div>
        </div>
      `;
    } else if (activeDsTab === 'search') {
      stage.innerHTML = `
        <div class="card">
          <h3>Searching: Linear Search vs Binary Search</h3>
          <p style="font-size:0.88rem;color:var(--text-secondary);margin:8px 0 14px;">
            Implemented in <code>backend/search_sort.c</code>. Linear Search works on any array in <strong>O(n)</strong>; Binary Search requires a sorted array and runs in <strong>O(log n)</strong>.
          </p>
          <pre class="code-viewer">int ss_binary_search_train(const Train* arr, int count, int trainNumber) {
    int low = 0, high = count - 1;
    while (low &lt;= high) {
        int mid = low + (high - low) / 2;
        if (arr[mid].trainNumber == trainNumber) return mid;
        if (arr[mid].trainNumber &lt; trainNumber) low = mid + 1;
        else high = mid - 1;
    }
    return -1;
}</pre>
        </div>
      `;
    } else if (activeDsTab === 'sort') {
      stage.innerHTML = `
        <div class="card">
          <h3>Sorting: Bubble Sort &amp; Selection Sort</h3>
          <p style="font-size:0.88rem;color:var(--text-secondary);margin:8px 0 14px;">
            Both algorithms run in <strong>O(n&sup2;)</strong> time and <strong>O(1)</strong> auxiliary space, sorting <code>Train</code> arrays by number, name, departure time, or distance.
          </p>
          <pre class="code-viewer">void ss_selection_sort_trains(Train* arr, int count, const char* sortBy, int ascending) {
    for (int i = 0; i &lt; count - 1; i++) {
        int bestIdx = i;
        for (int j = i + 1; j &lt; count; j++) {
            int cmp = compare_trains(&amp;arr[j], &amp;arr[bestIdx], sortBy);
            if ((ascending &amp;&amp; cmp &lt; 0) || (!ascending &amp;&amp; cmp &gt; 0)) bestIdx = j;
        }
        if (bestIdx != i) { Train tmp = arr[i]; arr[i] = arr[bestIdx]; arr[bestIdx] = tmp; }
    }
}</pre>
        </div>
      `;
    } else if (activeDsTab === 'file') {
      stage.innerHTML = `
        <div class="card">
          <h3>Binary File Handling in C (<code>.dat</code> Persistence)</h3>
          <p style="font-size:0.88rem;color:var(--text-secondary);margin:8px 0 14px;">
            <code>file_manager.c</code> persists all 8 datasets (<code>trains.dat</code>, <code>stations.dat</code>, <code>seats.dat</code>, <code>passengers.dat</code>, <code>reservations.dat</code>, <code>waiting_list.dat</code>, <code>cancellations.dat</code>, <code>activity.dat</code>) using <code>fopen</code>, <code>fwrite</code>, <code>fread</code>, and <code>fclose</code>.
          </p>
          <pre class="code-viewer">static int save_array(const char* filename, const void* data, size_t elem_size, int count) {
    FILE* fp = fopen(path, "wb");
    if (!fp) return 0;
    fwrite(&amp;count, sizeof(int), 1, fp);
    if (count &gt; 0) fwrite(data, elem_size, (size_t)count, fp);
    fclose(fp);
    return 1;
}</pre>
        </div>
      `;
    } else {
      stage.innerHTML = `
        <div class="card">
          <h3>Pointers &amp; Dynamic Memory Allocation</h3>
          <p style="font-size:0.88rem;color:var(--text-secondary);margin:8px 0 14px;">
            RAAHI uses <code>malloc</code> and <code>realloc</code> for dynamic JSON response buffers (<code>json_handler.c</code>) and dynamic Linked List nodes (<code>booking.c</code>), always paired with <code>free()</code> to prevent memory leaks.
          </p>
        </div>
      `;
    }
  }

  window.dsQueueEnqueue = () => {
    const val = document.getElementById('dsQueueInput').value.trim() || 'Guest';
    labQueue.push(`WL${labQueue.length + 1}: ${val}`);
    renderDsStage();
  };
  window.dsQueueDequeue = () => {
    if (labQueue.length) {
      const promoted = labQueue.shift();
      showToast(`Dequeued & Promoted: ${promoted} -> CNF!`, 'success');
      labQueue = labQueue.map((item, i) => `WL${i + 1}: ${item.split(': ')[1] || item}`);
      renderDsStage();
    }
  };
  window.dsQueueReset = () => { labQueue = ['WL1: Vikram', 'WL2: Meera', 'WL3: Kabir']; renderDsStage(); };
  window.dsArrAdd = () => {
    const v = parseInt(document.getElementById('dsArrInput').value, 10);
    if (v) { labArray.push(v); renderDsStage(); }
  };
  window.dsArrPop = () => { labArray.pop(); renderDsStage(); };
  window.dsArrSearch = () => {
    const v = parseInt(document.getElementById('dsArrInput').value, 10);
    const idx = labArray.indexOf(v);
    showToast(idx >= 0 ? `Found ${v} at Index [${idx}]` : `${v} not found in array`, idx >= 0 ? 'success' : 'error');
  };
  window.dsLlAppend = () => {
    labLL.push({ pnr: 45218020 + labLL.length, name: `Pax${labLL.length + 1}`, status: 'CNF' });
    renderDsStage();
  };
  window.dsLlPop = () => { if (labLL.length) { labLL.shift(); renderDsStage(); } };

  /* Algorithm Explorer */
  window.renderAlgoExplorer = function() {
    const root = document.getElementById('algoExplorerRoot');
    if (!root) return;
    const algos = [
      { name: 'Linear Search', where: 'search_sort.c -> ss_linear_search_train()', time: 'O(n)', space: 'O(1)', desc: 'Scans active train array sequentially to match trainNumber or route.' },
      { name: 'Binary Search', where: 'search_sort.c -> ss_binary_search_train()', time: 'O(log n)', space: 'O(1)', desc: 'Halves search interval on trainNumber-sorted array.' },
      { name: 'Bubble Sort', where: 'search_sort.c -> ss_bubble_sort_trains()', time: 'O(n^2)', space: 'O(1)', desc: 'Swaps adjacent train structs with early-exit flag when already sorted.' },
      { name: 'Selection Sort', where: 'search_sort.c -> ss_selection_sort_trains()', time: 'O(n^2)', space: 'O(1)', desc: 'Selects minimum/maximum train record per pass by number, name, departure, or distance.' },
      { name: 'FIFO Queue Promotion', where: 'waiting_list.c -> wl_promote_next()', time: 'O(n)', space: 'O(1)', desc: 'Dequeues front WL node on seat cancellation and promotes PNR to CNF.' },
      { name: 'Duplicate & Seat Guard', where: 'booking.c -> booking_create()', time: 'O(n)', space: 'O(1)', desc: 'Validates passenger, checks occupied seats, and blocks duplicate active PNRs.' }
    ];
    root.innerHTML = `
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Algorithm</th><th>C Implementation</th><th>Time</th><th>Space</th><th>Purpose in RAAHI</th></tr></thead>
            <tbody>
              ${algos.map(a => `
                <tr>
                  <td><strong>${a.name}</strong></td>
                  <td><code>${a.where}</code></td>
                  <td><span class="badge badge-info">${a.time}</span></td>
                  <td><span class="badge badge-neutral">${a.space}</span></td>
                  <td>${a.desc}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  };
})();
