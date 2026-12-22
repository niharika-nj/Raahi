/* ============================================================================
 * RAAHI Academic Modules:
 *  - Data Structures Behind RAAHI (interactive animations)
 *  - Algorithm Explorer (live C backend traces!)
 *  - Under the Hood: C Implementation (real source reader via /api/source)
 *  - Project Report (23 chapters + inline SVG diagrams)
 *  - About RAAHI
 * ============================================================================ */
(function () {
  const R = window.RAAHI;

  /* --------------------------------------------------------------------------
   * 10. DATA STRUCTURES LAB
   * -------------------------------------------------------------------------- */
  R.views['ds-lab'] = async function (container) {
    let activeTab = 'queue';
    let demoArr = [12002, 12009, 12259, 12301, 12424, 12621, 12627, 12801];
    let demoLL = [
      { id: 1001, name: 'Aarav', status: 'CNF' },
      { id: 1002, name: 'Diya', status: 'CNF' },
      { id: 1003, name: 'Priya', status: 'GNWL 1' }
    ];
    let demoQ = [
      { name: 'Priya Joshi', cat: 'GNWL' },
      { name: 'Vikram Rao', cat: 'GNWL' },
      { name: 'Sana Kapoor', cat: 'TQWL' }
    ];
    let msg = 'Try any interactive operation below to see how C memory structures respond.';

    function render() {
      const tabs = [
        ['array', 'Arrays'],
        ['struct', 'Structures'],
        ['linked', 'Linked Lists'],
        ['queue', 'FIFO Queue'],
        ['files', 'File Handling'],
        ['pointers', 'Pointers & Memory']
      ];

      let body = '';
      if (activeTab === 'array') {
        body = `
          <div class="grid-2" style="gap:18px;">
            <div>
              <h3 class="section-title">Contiguous Train Array — O(1) Random Access</h3>
              <p class="text-sm text-muted mb-2">RAAHI stores stations, trains, and seats in contiguous C arrays for cache-friendly lookup and deterministic indexing (<code class="font-mono">trains[i]</code>).</p>
              <div class="flex gap-2 mb-2 flex-wrap">
                <input id="dsArrVal" class="input" type="number" placeholder="Train No. e.g. 12951" style="width:170px;">
                <button class="btn btn-primary btn-sm" id="dsArrAdd">Insert</button>
                <button class="btn btn-secondary btn-sm" id="dsArrPop">Remove Last</button>
                <button class="btn btn-secondary btn-sm" id="dsArrSearch">Search</button>
              </div>
              <div class="array-strip" id="dsArrStrip">
                ${demoArr.map((v, i) => `<div class="array-cell" data-a-idx="${i}"><div class="idx">index [${i}]</div><div class="val">${v}</div><div class="idx">addr +${i * 4}B</div></div>`).join('')}
              </div>
              <div class="text-xs text-muted mt-2"><strong>Time Complexity:</strong> Access O(1) · Search O(n) / O(log n) sorted · Append O(1) · <strong>Space:</strong> O(n)</div>
            </div>
            <div>
              <pre class="code-viewer">${R.highlightC(`/* Fixed contiguous array inside AppState (models.h) */
Train trains[MAX_TRAINS];
int trainCount;

int train_find_index(const AppState *app, int trainNo) {
    for (int i = 0; i < app->trainCount; i++) {
        if (app->trains[i].active &&
            app->trains[i].trainNumber == trainNo)
            return i;
    }
    return -1;
}`)}</pre>
            </div>
          </div>`;
      } else if (activeTab === 'struct') {
        body = `
          <h3 class="section-title">C Structures — Grouping Heterogeneous Railway Records</h3>
          <p class="text-sm text-muted mb-2">Every train, station, seat, passenger, reservation, and cancellation record in RAAHI is a strongly typed C <code class="font-mono">struct</code> serialized cleanly to binary <code class="font-mono">.dat</code> files.</p>
          <div class="grid-3 mb-2">
            ${[
              ['struct Train', 'trainNumber : int\ntrainName : char[96]\nsource / dest : char[12]\nstops[] : TrainStop[36]\nclasses[] : TrainClass[6]', 'trains.dat'],
              ['struct Passenger', 'passengerId : int\nname : char[96]\nage : int\ncurrentStatus : char[24]\nseatNumber : int', 'passengers.dat'],
              ['struct Reservation', 'pnr : int64_t\ntrainNumber : int\npassengerIds[] : int[6]\ntotalFare : int\noverallStatus : char[24]', 'reservations.dat']
            ].map(([title, fields, file]) => `
              <div class="card" style="background:var(--surface-muted);">
                <div class="flex justify-between items-center mb-1"><strong class="font-mono" style="color:var(--accent-text);">${title}</strong><span class="badge badge-neutral">${file}</span></div>
                <pre class="font-mono text-xs" style="margin:0;white-space:pre-wrap;color:var(--text-secondary);">${fields}</pre>
              </div>`).join('')}
          </div>
          <pre class="code-viewer">${R.highlightC(`typedef struct {
    int64_t pnr;
    char bookingId[24];
    int trainNumber;
    char fromCode[MAX_CODE_LEN];
    char toCode[MAX_CODE_LEN];
    char journeyDate[MAX_DATE_LEN];
    int passengerCount;
    int passengerIds[MAX_PASS_PER_BOOK];
    int totalFare;
    char overallStatus[MAX_STATUS_LEN];
} Reservation;`)}</pre>`;
      } else if (activeTab === 'linked') {
        body = `
          <h3 class="section-title">Singly Linked List — Dynamic Passenger Records</h3>
          <p class="text-sm text-muted mb-2">Because total bookings grow dynamically at runtime, RAAHI allocates each <code class="font-mono">PassengerNode</code> on the heap with <code class="font-mono">malloc()</code> and chains them via <code class="font-mono">next</code> pointers. On shutdown, <code class="font-mono">passenger_list_clear()</code> frees every node.</p>
          <div class="flex gap-2 mb-2 flex-wrap">
            <input id="dsLlName" class="input" placeholder="Passenger name" style="width:180px;">
            <button class="btn btn-primary btn-sm" id="dsLlAdd">Insert Tail</button>
            <button class="btn btn-danger btn-sm" id="dsLlDel">Delete Head</button>
          </div>
          <div class="ll-strip">
            <span class="badge badge-info">HEAD</span><span class="queue-arrow">→</span>
            ${demoLL.map(n => `<div class="ll-node"><div class="ll-data">#${n.id} ${R.esc(n.name)}<div class="text-xs text-muted">${n.status}</div></div><div class="ll-next">next →</div></div>`).join('')}
            <span class="badge badge-neutral">NULL</span>
          </div>
          <pre class="code-viewer mt-2">${R.highlightC(`typedef struct PassengerNode {
    Passenger data;
    struct PassengerNode *next;
} PassengerNode;

Passenger *passenger_list_append(PassengerList *list, const Passenger *p) {
    PassengerNode *node = (PassengerNode *)malloc(sizeof(PassengerNode));
    node->data = *p;
    node->next = NULL;
    if (!list->tail) list->head = list->tail = node;
    else { list->tail->next = node; list->tail = node; }
    list->count++;
    return &node->data;
}`)}</pre>`;
      } else if (activeTab === 'queue') {
        body = `
          <h3 class="section-title">FIFO Waiting-List Queue — Enqueue Rear, Dequeue Front</h3>
          <p class="text-sm text-muted mb-2">The core engine of RAAHI! When seats run out, passengers are <strong>enqueued at REAR</strong>. When a confirmed booking cancels, the earliest eligible passenger is <strong>dequeued from FRONT</strong> and promoted to CNF.</p>
          <div class="flex gap-2 mb-2 flex-wrap">
            <input id="dsQName" class="input" placeholder="Passenger name" style="width:180px;">
            <select id="dsQCat" class="select" style="width:auto;"><option>GNWL</option><option>RLWL</option><option>PQWL</option><option>TQWL</option></select>
            <button class="btn btn-primary btn-sm" id="dsQEnq">Enqueue (Rear)</button>
            <button class="btn btn-secondary btn-sm" id="dsQDeq">Promote / Dequeue (Front)</button>
            <button class="btn btn-ghost btn-sm" id="dsQReset">Reset</button>
          </div>
          <div class="queue-track">
            ${demoQ.length === 0 ? '<span class="badge badge-neutral">front = rear = NULL (Queue Empty)</span>' :
              demoQ.map((q, i) => `
                <div class="queue-node ${i===0?'front':''}">
                  <div class="queue-ptr-tag">${i===0?'FRONT':(i===demoQ.length-1?'REAR':'QUEUE NODE')}</div>
                  <div class="font-bold">${R.esc(q.name)}</div>
                  <div class="mt-1">${R.statusBadge(`${q.cat} ${i+1}`)}</div>
                </div>${i < demoQ.length - 1 ? '<span class="queue-arrow">→</span>' : ''}`).join('')}
          </div>
          <pre class="code-viewer mt-2">${R.highlightC(`/* Enqueue O(1) at rear — waiting_list.c */
node->next = NULL;
if (!app->waitingQueue.rear) {
    app->waitingQueue.front = node;
    app->waitingQueue.rear  = node;
} else {
    app->waitingQueue.rear->next = node;
    app->waitingQueue.rear = node;
}
app->waitingQueue.count++;`)}</pre>`;
      } else if (activeTab === 'files') {
        body = `
          <h3 class="section-title">Safe Atomic File Handling in C (<code class="font-mono">.dat</code>)</h3>
          <p class="text-sm text-muted mb-2">Every dataset is stored with a 16-byte <code class="font-mono">FileHeader</code> (magic <code class="font-mono">"RAHI"</code>, schema version, record count, record size). Writes go to <code class="font-mono">*.tmp</code> first, then atomically replace the live <code class="font-mono">.dat</code> file so restarts never corrupt saved bookings.</p>
          <div class="grid-4 mb-2">
            ${['trains.dat','stations.dat','seats.dat','passengers.dat','reservations.dat','waiting_list.dat','cancellations.dat','users.dat'].map(f => `
              <div style="padding:10px 12px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface-muted);">
                <div class="font-mono text-xs font-bold" style="color:var(--accent-text);">data/${f}</div>
                <div class="text-xs text-muted">Binary struct + Header</div>
              </div>`).join('')}
          </div>
          <pre class="code-viewer">${R.highlightC(`/* Atomic persistence pattern in file_manager.c */
FILE *fp = fopen(tmpPath, "wb");
FileHeader hdr = { RAAHI_MAGIC, RAAHI_DATA_VERSION, count, recSize };
fwrite(&hdr, sizeof(hdr), 1, fp);
fwrite(arr, recSize, count, fp);
fclose(fp);
remove(path);
rename(tmpPath, path);`)}</pre>`;
      } else if (activeTab === 'pointers') {
        body = `
          <h3 class="section-title">Pointers &amp; Dynamic Memory Lifecycle</h3>
          <p class="text-sm text-muted mb-2">Pointers link every dynamic <code class="font-mono">PassengerNode</code> and <code class="font-mono">WaitingNode</code>, pass <code class="font-mono">AppState *</code> without copying megabytes on the stack, and allow clean memory reclamation on exit.</p>
          <div class="grid-3 mb-2">
            <div class="card" style="background:var(--surface-muted);"><strong class="font-mono">malloc() / calloc()</strong><p class="text-xs text-muted mt-1">Allocates AppState, StrBuf, PassengerNode, and WaitingNode on the heap.</p></div>
            <div class="card" style="background:var(--surface-muted);"><strong class="font-mono">realloc()</strong><p class="text-xs text-muted mt-1">Grows dynamic JSON response string buffers cleanly without overflow.</p></div>
            <div class="card" style="background:var(--surface-muted);"><strong class="font-mono">free()</strong><p class="text-xs text-muted mt-1">Releases every node on dequeue, clear, shutdown, and HTTP request end.</p></div>
          </div>
          <pre class="code-viewer">${R.highlightC(`void wl_queue_clear(WaitingQueue *q) {
    WaitingNode *cur = q->front;
    while (cur) {
        WaitingNode *next = cur->next;
        free(cur);      /* Prevent memory leaks! */
        cur = next;
    }
    q->front = q->rear = NULL;
    q->count = 0;
}`)}</pre>`;
      }

      container.innerHTML = `
        <div class="view-header">
          <div>
            <h1 class="view-title">The Data Structures Behind RAAHI</h1>
            <p class="view-subtitle">Interactive lab illustrating the exact C data structures powering reservations, seat maps, and waiting lists.</p>
          </div>
        </div>
        <div class="tab-bar">
          ${tabs.map(([id, lbl]) => `<button class="tab-btn ${activeTab===id?'active':''}" data-tab="${id}">${lbl}</button>`).join('')}
        </div>
        <div class="card mb-2" style="padding:10px 16px;background:var(--accent-soft);border-color:var(--accent);font-size:0.84rem;color:var(--accent-text);"><strong>Lab Output:</strong> ${R.esc(msg)}</div>
        <div class="card">${body}</div>
      `;

      container.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { activeTab = b.dataset.tab; render(); }; });

      if (activeTab === 'array') {
        document.getElementById('dsArrAdd').onclick = () => {
          const v = Number(document.getElementById('dsArrVal').value);
          if (!v) return; demoArr.push(v); msg = `Inserted ${v} at index [${demoArr.length-1}] in O(1).`; render();
        };
        document.getElementById('dsArrPop').onclick = () => {
          if (!demoArr.length) return; const v = demoArr.pop(); msg = `Removed ${v} from tail in O(1).`; render();
        };
        document.getElementById('dsArrSearch').onclick = () => {
          const v = Number(document.getElementById('dsArrVal').value);
          const idx = demoArr.indexOf(v);
          msg = idx >= 0 ? `Linear search found ${v} at index [${idx}] after ${idx+1} comparisons.` : `Value ${v} not found (${demoArr.length} comparisons).`;
          render();
          if (idx >= 0) {
            const cell = container.querySelector(`[data-a-idx="${idx}"]`);
            if (cell) cell.classList.add('found');
          }
        };
      } else if (activeTab === 'linked') {
        document.getElementById('dsLlAdd').onclick = () => {
          const name = document.getElementById('dsLlName').value.trim() || 'Guest';
          demoLL.push({ id: 1001 + demoLL.length + Math.floor(Math.random()*20), name, status: 'CNF' });
          msg = `Allocated new PassengerNode via malloc() and linked tail->next.`; render();
        };
        document.getElementById('dsLlDel').onclick = () => {
          if (!demoLL.length) return; const rem = demoLL.shift();
          msg = `Unlinked head (${rem.name}) and released memory with free().`; render();
        };
      } else if (activeTab === 'queue') {
        document.getElementById('dsQEnq').onclick = () => {
          const name = document.getElementById('dsQName').value.trim() || 'New Pax';
          const cat = document.getElementById('dsQCat').value;
          demoQ.push({ name, cat });
          msg = `ENQUEUE: Added ${name} (${cat} ${demoQ.length}) at REAR pointer.`; render();
        };
        document.getElementById('dsQDeq').onclick = () => {
          if (!demoQ.length) { msg = 'Queue underflow — waiting list is empty.'; render(); return; }
          const out = demoQ.shift();
          msg = `DEQUEUE / PROMOTE: ${out.name} removed from FRONT pointer and upgraded to CNF! Remaining positions shifted.`; render();
        };
        document.getElementById('dsQReset').onclick = () => {
          demoQ = [{ name: 'Priya Joshi', cat: 'GNWL' }, { name: 'Vikram Rao', cat: 'GNWL' }, { name: 'Sana Kapoor', cat: 'TQWL' }];
          msg = 'Queue reset to 3 waiting passengers.'; render();
        };
      }
    }
    render();
  };

  /* --------------------------------------------------------------------------
   * 11. ALGORITHM EXPLORER (Live C Traces from /api/algorithms/*)
   * -------------------------------------------------------------------------- */
  R.views.algorithms = async function (container) {
    let searchAlgo = 'binary', sortAlgo = 'selection', sortBy = 'number';
    let targetTrain = 12627;

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">Algorithms Powering RAAHI</h1>
          <p class="view-subtitle">Every trace below is generated live by the actual C backend algorithms (<code class="font-mono">search_sort.c</code>).</p>
        </div>
      </div>

      <div class="card mb-3">
        <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
          <h3 class="section-title" style="margin:0;">Train Searching (Linear vs Binary Search)</h3>
          <div class="flex gap-2 flex-wrap">
            <select id="algSearchType" class="select" style="width:auto;">
              <option value="binary">Binary Search — O(log n)</option>
              <option value="linear">Linear Search — O(n)</option>
            </select>
            <input id="algTarget" type="number" class="input" style="width:130px;" value="${targetTrain}" placeholder="Train No.">
            <button id="algRunSearch" class="btn btn-primary btn-sm">Run Live C Trace</button>
          </div>
        </div>
        <div id="algSearchOut"></div>
      </div>

      <div class="card">
        <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
          <h3 class="section-title" style="margin:0;">Train Sorting (Bubble vs Selection Sort)</h3>
          <div class="flex gap-2 flex-wrap">
            <select id="algSortType" class="select" style="width:auto;">
              <option value="bubble">Bubble Sort — O(n²)</option>
              <option value="selection" selected>Selection Sort — O(n²)</option>
            </select>
            <select id="algSortKey" class="select" style="width:auto;">
              <option value="number">Train Number</option>
              <option value="name">Train Name</option>
              <option value="dep">Departure Time</option>
              <option value="duration">Journey Duration</option>
            </select>
            <button id="algRunSort" class="btn btn-primary btn-sm">Run Live C Sort</button>
          </div>
        </div>
        <div id="algSortOut"></div>
      </div>
    `;

    async function runSearch() {
      searchAlgo = document.getElementById('algSearchType').value;
      targetTrain = Number(document.getElementById('algTarget').value) || 12627;
      const tr = await R.api.get(`/api/algorithms/search?train=${targetTrain}&algo=${searchAlgo}`);
      document.getElementById('algSearchOut').innerHTML = `
        <div class="flex gap-2 flex-wrap mb-2">
          <span class="badge badge-info">${R.esc(tr.algorithm)}</span>
          <span class="badge badge-neutral">Time: ${R.esc(tr.timeComplexity)}</span>
          <span class="badge badge-neutral">Space: ${R.esc(tr.spaceComplexity)}</span>
          <span class="badge ${tr.found?'badge-cnf':'badge-can'}">${tr.found ? `Found at [${tr.foundIndex}] (${tr.comparisons} comps)` : `Not Found (${tr.comparisons} comps)`}</span>
        </div>
        <div class="array-strip mb-2">
          ${tr.array.map(a => `<div class="array-cell ${a.index===tr.foundIndex?'found':''}"><div class="idx">[${a.index}]</div><div class="val">${a.trainNumber}</div><div class="idx">${R.esc(a.trainName.slice(0,12))}</div></div>`).join('')}
        </div>
        <div class="table-wrap"><table><thead><tr><th>Step</th><th>Window [low..high]</th><th>Checked Index</th><th>Value</th><th>Action</th></tr></thead><tbody>
          ${tr.steps.map(s => `<tr><td>${s.step}</td><td class="font-mono">[${s.low}..${s.high}]</td><td class="font-mono">[${s.index}]</td><td class="font-mono font-bold">${s.value}</td><td>${R.esc(s.note)}</td></tr>`).join('')}
        </tbody></table></div>`;
    }

    async function runSort() {
      sortAlgo = document.getElementById('algSortType').value;
      sortBy = document.getElementById('algSortKey').value;
      const sr = await R.api.get(`/api/algorithms/sort?by=${sortBy}&algo=${sortAlgo}`);
      document.getElementById('algSortOut').innerHTML = `
        <div class="flex gap-2 flex-wrap mb-2">
          <span class="badge badge-info">${R.esc(sr.algorithm)}</span>
          <span class="badge badge-neutral">Key: ${R.esc(sr.sortBy)}</span>
          <span class="badge badge-cnf">Comparisons: ${sr.comparisons}</span>
          <span class="badge badge-wl">Swaps: ${sr.swaps}</span>
        </div>
        <div class="table-wrap mb-2"><table><thead><tr><th>Order</th><th>Train No.</th><th>Train Name</th><th>Departure</th><th>Duration</th></tr></thead><tbody>
          ${sr.sorted.map((t, i) => `<tr><td>${i+1}</td><td class="font-mono font-bold">${t.trainNumber}</td><td>${R.esc(t.trainName)}</td><td class="font-mono">${R.esc(t.dep)}</td><td>${Math.floor(t.duration/60)}h ${String(t.duration%60).padStart(2,'0')}m</td></tr>`).join('')}
        </tbody></table></div>
        <div class="text-xs text-muted">Swap Trace (${sr.steps.length} recorded swaps): ${sr.steps.slice(0,8).map(s => R.esc(s.note)).join(' · ') || 'Already sorted — 0 swaps needed!'}</div>`;
    }

    document.getElementById('algRunSearch').onclick = runSearch;
    document.getElementById('algRunSort').onclick = runSort;
    runSearch();
    runSort();
  };

  /* --------------------------------------------------------------------------
   * 12. C IMPLEMENTATION EXPLORER (Real live source from /api/source)
   * -------------------------------------------------------------------------- */
  R.views['c-code'] = async function (container) {
    const list = await R.api.get('/api/source');
    let selected = 'waiting_list.c';

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">Under the Hood: Built with C</h1>
          <p class="view-subtitle">Browse the real, live C source files compiled into this running server (served via allowlisted <code class="font-mono">/api/source</code>).</p>
        </div>
      </div>
      <div class="tab-bar" id="codeTabs">
        ${list.files.map(f => `<button class="tab-btn ${f===selected?'active':''}" data-src-file="${R.esc(f)}">${R.esc(f)}</button>`).join('')}
      </div>
      <div class="card">
        <div class="flex justify-between items-center mb-2">
          <strong class="font-mono" id="codeFileName">Loading…</strong>
          <span class="badge badge-info" id="codeFileSize">0 B</span>
        </div>
        <pre class="code-viewer" id="codeContent">Loading C source…</pre>
      </div>
    `;

    async function loadFile(file) {
      selected = file;
      container.querySelectorAll('[data-src-file]').forEach(b => b.classList.toggle('active', b.dataset.srcFile === file));
      const res = await R.api.get('/api/source?file=' + encodeURIComponent(file));
      document.getElementById('codeFileName').textContent = 'backend/' + res.file;
      document.getElementById('codeFileSize').textContent = `${(res.bytes / 1024).toFixed(1)} KB`;
      document.getElementById('codeContent').innerHTML = R.highlightC(res.code);
    }

    container.querySelectorAll('[data-src-file]').forEach(b => {
      b.onclick = () => loadFile(b.dataset.srcFile);
    });
    loadFile(selected);
  };

  /* --------------------------------------------------------------------------
   * 13. PROJECT REPORT (23 Academic Chapters + Inline SVG Architecture Diagrams)
   * -------------------------------------------------------------------------- */
  R.views.report = function (container) {
    const chapters = [
      ['1. Abstract', 'RAAHI is a full-stack educational Railway Reservation and Waiting List Management System engineered with a pure C HTTP backend (Winsock2/POSIX sockets) and a modern HTML5/CSS3/Vanilla JS interface. It demonstrates Arrays, Structs, Singly Linked Lists, FIFO Queues, Linear/Binary Search, Bubble/Selection Sort, and atomic binary file persistence (.dat).'],
      ['2. Introduction', 'Modern travel portals abstract away the algorithmic foundations of seat allocation and queue fairness. RAAHI bridges practical software UX with core Data Structures and Applications concepts suitable for faculty evaluation and viva demonstration.'],
      ['3. Problem Statement', 'Traditional college C mini-projects run only inside plain black console windows, making it difficult to visualize seat allocation, waiting-list progression, route geography, and algorithmic complexity in real time.'],
      ['4. Objectives', 'Build a genuine C-only backend with zero scripting-language intermediaries; persist all data safely in binary files; provide responsive Light & Dark themes; integrate authentic Indian Railways reference schedules; and demonstrate live FIFO waiting-list promotion.'],
      ['5. Existing System', 'Legacy academic railway simulators rely on menu-driven scanf/printf loops without HTTP networking, interactive seat grids, route maps, or step-by-step algorithm tracing.'],
      ['6. Limitations of Existing System', 'Poor usability during live presentations, no visual verification of queue shifts or sorting swaps, fragile in-memory data lost on restart, and no separation between administrative and passenger actions.'],
      ['7. Proposed System', 'RAAHI introduces a custom lightweight RESTful HTTP/1.1 server written in pure C serving a dual-theme travel-tech SPA. Every booking, cancellation, queue promotion, search, and sort runs directly in compiled C code.'],
      ['8. Software Requirements', 'Compiler: GCC (MinGW-w64 / WinLibs on Windows, GCC/Clang on Linux/macOS). Libraries: Standard C11 + Winsock2 (-lws2_32) on Windows. Browser: Any modern ES6-compatible browser (Chrome, Edge, Firefox).'],
      ['9. Hardware Requirements', 'Minimum 2 GB RAM, 100 MB free disk space, dual-core CPU, and display resolution 1280×720 or mobile viewport 360px+.'],
      ['10. System Architecture', 'Three-layer pure architecture: (1) Responsive Frontend SPA communicating over HTTP/JSON, (2) Native C HTTP Server & Business Logic Engine (train, seat, passenger, waiting_list, booking, search_sort modules), and (3) Atomic Binary File Storage (data/*.dat).'],
      ['11. Module Description', 'Modules: server.c (socket loop & REST router), json_handler.c (safe JSON parser & dynamic StrBuf), file_manager.c (atomic .dat persistence & seeding), train.c (station/train CRUD), seat.c (berth matrix & duplicate prevention), passenger.c (linked list), waiting_list.c (FIFO queue), booking.c (PNR, booking & auto-promotion), search_sort.c (Linear/Binary Search & Bubble/Selection Sort).'],
      ['12. Data Structures Used', 'Contiguous Arrays (stations, trains, seats, reservations, cancellations), C Structures (strongly typed record models), Singly Linked List (dynamic PassengerNode records), FIFO Queue (dynamic WaitingNode list with front/rear pointers), and Dynamic String Buffer (StrBuf with geometric realloc).'],
      ['13. Algorithms Used', 'Linear Search O(n), Binary Search O(log n) on sorted train numbers, Bubble Sort O(n²) with early exit, Selection Sort O(n²) with ≤ n−1 swaps, FIFO Enqueue/Dequeue O(1) at queue ends, and deterministic seat-allocation + duplicate-rejection scan.'],
      ['14. Database / File Organisation', 'Eight binary .dat files with 16-byte FileHeader validation (magic 0x52414849, version, count, recordSize): stations.dat, trains.dat, seats.dat, passengers.dat, reservations.dat, waiting_list.dat, cancellations.dat, users.dat (plus activity.dat). Writes use temp-file + rename for crash safety.'],
      ['15. Implementation Details', 'Zero external C libraries required. Cross-platform socket abstraction compiles cleanly with -std=c11 -O2 -Wall -Wextra on both Windows (Winsock2) and POSIX systems. Session authentication separates local passenger and admin roles using salted FNV-1a password hashing.'],
      ['16. Screenshots & Outputs', 'Capture recommended views for submission: (1) Hero Overview in Light & Dark Mode, (2) Train Search & Explorer Timetable, (3) Coach Seat Layout, (4) Waiting-List FIFO Queue before/after promotion, (5) Interactive Railway Map, (6) Data Structures Lab & C Source Explorer, and (7) Test Centre 12/12 PASS report.'],
      ['17. Testing & Test Cases', 'Covered by the built-in live C test suite (/api/tests/run): valid/invalid train search, confirmed booking, full-coach WL enqueue, cancellation, automatic FIFO promotion, invalid PNR lookup, duplicate seat rejection, invalid age validation, Bubble/Selection sorting verification, and admin train add/delete.'],
      ['18. Results', 'All reservation, persistence, sorting, searching, and waiting-list promotion workflows execute accurately in sub-millisecond C latency and persist cleanly across backend restarts.'],
      ['19. Advantages', 'Genuine pure C backend; visually impressive startup-grade UI; zero third-party server runtimes; live C code explorer and trace visualizers; crash-safe file persistence; complete responsiveness across devices.'],
      ['20. Limitations', 'Uses a simplified FIFO waiting-list model (does not implement full official Indian Railways charting, dynamic pricing, RAC berth splitting, or cross-quota transfer rules). Static reference schedules and simulated fares/availability are used instead of live IRCTC/NTES APIs. Single-threaded accept loop is tailored for academic demos.'],
      ['21. Future Enhancements', 'Multi-threaded request handling, SQLite/B-Tree indexing for large schedules, automated RAC half-berth pairing, PDF ticket generation, and authorised live API integration if credentials become available.'],
      ['22. Conclusion', 'RAAHI demonstrates that classic C programming and fundamental Data Structures can power an engaging, responsive, and reliable modern web application.'],
      ['23. References', 'Indian Railways Official Portal (https://www.indianrail.gov.in/), National Train Enquiry System (https://enquiry.indianrail.gov.in/), Open Government Data Platform India (https://www.data.gov.in/), Kernighan & Ritchie — The C Programming Language, and Cormen et al. — Introduction to Algorithms.']
    ];

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">Project Report</h1>
          <p class="view-subtitle">RAAHI — Railway Reservation and Waiting List Management System Using C Programming (23 Chapters).</p>
        </div>
        <button class="btn btn-primary btn-sm no-print" onclick="window.print()">Print Report</button>
      </div>

      <div class="report-layout">
        <aside class="card report-toc no-print">
          <div class="text-xs font-bold text-muted mb-1">CONTENTS</div>
          ${chapters.map(([t], i) => `<a href="#rep-ch-${i+1}">${R.esc(t)}</a>`).join('')}
        </aside>

        <div class="card">
          <div class="mb-3">
            <h2 style="font-size:1.3rem;">System Architecture Diagram</h2>
            <svg viewBox="0 0 760 175" style="width:100%;height:auto;margin-top:10px;border:1px solid var(--border);border-radius:12px;background:var(--surface-muted);" aria-label="RAAHI Architecture">
              <rect x="20" y="38" width="190" height="96" rx="12" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>
              <text x="115" y="72" text-anchor="middle" fill="var(--text-primary)" font-size="13" font-weight="700">Frontend SPA</text>
              <text x="115" y="92" text-anchor="middle" fill="var(--text-muted)" font-size="10">HTML5 · CSS3 · Vanilla JS</text>
              <text x="115" y="109" text-anchor="middle" fill="var(--text-muted)" font-size="10">Light/Dark · SVG Maps</text>

              <line x1="212" y1="86" x2="282" y2="86" stroke="var(--accent)" stroke-width="2.5"/>
              <text x="247" y="76" text-anchor="middle" fill="var(--accent-text)" font-size="9" font-weight="700">HTTP / JSON</text>

              <rect x="285" y="24" width="210" height="124" rx="12" fill="var(--surface)" stroke="var(--secondary)" stroke-width="2"/>
              <text x="390" y="54" text-anchor="middle" fill="var(--text-primary)" font-size="13" font-weight="700">Pure C Backend Server</text>
              <text x="390" y="74" text-anchor="middle" fill="var(--text-muted)" font-size="10">Winsock2 / POSIX Sockets</text>
              <text x="390" y="92" text-anchor="middle" fill="var(--text-muted)" font-size="10">FIFO Queue · Linked List</text>
              <text x="390" y="110" text-anchor="middle" fill="var(--text-muted)" font-size="10">Binary Search · Selection Sort</text>
              <text x="390" y="128" text-anchor="middle" fill="var(--accent-text)" font-size="9.5" font-weight="700">server.c · booking.c · waiting_list.c</text>

              <line x1="497" y1="86" x2="562" y2="86" stroke="var(--secondary)" stroke-width="2.5"/>
              <text x="530" y="76" text-anchor="middle" fill="var(--text-muted)" font-size="9" font-weight="700">fread / fwrite</text>

              <rect x="565" y="38" width="175" height="96" rx="12" fill="var(--surface)" stroke="var(--brand-emerald)" stroke-width="2"/>
              <text x="652" y="72" text-anchor="middle" fill="var(--text-primary)" font-size="13" font-weight="700">Binary Storage</text>
              <text x="652" y="92" text-anchor="middle" fill="var(--text-muted)" font-size="10">data/*.dat + Header</text>
              <text x="652" y="109" text-anchor="middle" fill="var(--text-muted)" font-size="10">Atomic tmp + rename</text>
            </svg>
          </div>

          ${chapters.map(([title, body], i) => `
            <article class="report-chapter" id="rep-ch-${i+1}">
              <h3>${R.esc(title)}</h3>
              <p>${R.esc(body)}</p>
            </article>`).join('')}
        </div>
      </div>
    `;
  };

  /* --------------------------------------------------------------------------
   * 14. ABOUT RAAHI
   * -------------------------------------------------------------------------- */
  R.views.about = function (container) {
    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">About RAAHI</h1>
          <p class="view-subtitle"><em>"Every journey has a better way."</em> — Data Structures &amp; Applications Mini Project.</p>
        </div>
      </div>
      <div class="grid-2 mb-3">
        <div class="card">
          <h3 class="section-title">Project Vision</h3>
          <p class="text-sm text-muted"><strong>RAAHI</strong> (meaning <em>traveller</em>) reimagines the classic college railway reservation project as a sleek, interactive travel-tech platform powered exclusively by C programming on the backend.</p>
          <p class="text-sm text-muted mt-2">It demonstrates authentic Indian Railways reference corridors paired with transparent local simulations of seat matrices, PNRs, fares, cancellations, and FIFO waiting-list promotions.</p>
        </div>
        <div class="card">
          <h3 class="section-title">Technology Stack</h3>
          <div class="flex flex-wrap gap-2">
            <span class="badge badge-info">C11 Backend Only</span>
            <span class="badge badge-info">Winsock2 / POSIX Sockets</span>
            <span class="badge badge-cnf">Binary File Handling (.dat)</span>
            <span class="badge badge-neutral">HTML5 &amp; CSS3 Variables</span>
            <span class="badge badge-neutral">Vanilla JavaScript (ES6)</span>
            <span class="badge badge-wl">SVG Network Maps</span>
          </div>
          <p class="text-xs text-muted mt-2">Zero Node.js, Python, PHP, Java, Firebase, or Supabase backend dependencies.</p>
        </div>
      </div>
      <div class="card">
        <h3 class="section-title">Academic Disclaimer</h3>
        <p class="text-sm text-muted">RAAHI is strictly an <strong>educational simulation</strong> built to demonstrate C programming, data structures, and algorithms. It is <strong>not</strong> affiliated with Indian Railways or IRCTC, does not process real payments, and does not provide live official PNR or seat availability data.</p>
      </div>
    `;
  };
})();
