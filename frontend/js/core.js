/* ============================================================================
 * RAAHI Frontend Core — API Client, State, Theme, Icons, Modals & Utilities
 * ============================================================================ */
(function () {
  'use strict';

  const API_BASE = (window.RAAHI_API_BASE !== undefined)
    ? window.RAAHI_API_BASE
    : (location.protocol === 'file:' ? 'http://localhost:8080' : '');

  const Icons = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
    train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="3" width="16" height="16" rx="2"/><path d="M4 11h16M12 3v8m-4 8-2 3m12-3 2 3M8 15h.01M16 15h.01"/></svg>',
    ticket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2m0 10v2m0-8v2"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    pnr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7V5a2 2 0 0 1 2-2h2m10 0h2a2 2 0 0 1 2 2v2m0 10v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    seat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 18v-6a5 5 0 0 1 10 0v6"/><path d="M5 18h14a1 1 0 0 1 1 1v2H4v-2a1 1 0 0 1 1-1Z"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    cpu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3m6-3v3M9 20v3m6-3v3M20 9h3m-3 5h3M1 9h3m-3 5h3"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 3l4 4-4 4"/><path d="M20 7H4"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h16"/></svg>',
    arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    cancel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
  };

  const state = {
    view: 'overview',
    stations: [],
    trains: [],
    overview: null,
    waitingCount: 0,
    activity: [],
    searchParams: { from: '', to: '', q: '', date: defaultDate(), cls: 'ALL', sort: 'number', algo: 'bubble' },
    selectedTrainNo: 12951,
    bookingDraft: {
      step: 1,
      trainNumber: 12951,
      from: 'MMCT',
      to: 'NDLS',
      journeyDate: defaultDate(),
      classCode: '3A',
      quota: 'GN',
      paxCount: 1,
      passengers: [{ name: '', age: 25, gender: 'Male', berthPref: 'No Pref', preferredSeat: 0 }],
      contactEmail: '',
      contactPhone: '',
      lastConfirmed: null
    },
    pnrQuery: '',
    seatView: { trainNumber: 22436, classCode: 'CC' },
    auth: {
      token: localStorage.getItem('raahi-token') || '',
      user: JSON.parse(localStorage.getItem('raahi-user') || 'null')
    },
    lastRoute: null
  };

  function defaultDate() {
    const d = new Date(Date.now() + 86400000 * 5);
    return d.toISOString().slice(0, 10);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function statusBadge(status) {
    const s = String(status || '').toUpperCase();
    if (s.startsWith('CNF')) return `<span class="badge badge-cnf">${esc(status)}</span>`;
    if (s.startsWith('RAC')) return `<span class="badge badge-rac">${esc(status)}</span>`;
    if (s.startsWith('CAN')) return `<span class="badge badge-can">${esc(status)}</span>`;
    if (s.includes('WL') || s.startsWith('PARTIAL')) return `<span class="badge badge-wl">${esc(status)}</span>`;
    return `<span class="badge badge-info">${esc(status)}</span>`;
  }

  function formatINR(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  }

  function toast(message, type) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.innerHTML = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(16px)';
      el.style.transition = 'all 220ms ease';
      setTimeout(() => el.remove(), 240);
    }, 4200);
  }

  function showModal(title, bodyHtml, opts) {
    const root = document.getElementById('modalRoot');
    const wide = opts && opts.wide ? ' wide' : '';
    root.innerHTML = `
      <div class="modal-overlay" id="activeModal">
        <div class="modal-box${wide}" role="dialog" aria-modal="true">
          <div class="modal-head">
            <h3>${title}</h3>
            <button class="icon-btn" id="closeModalBtn" aria-label="Close">✕</button>
          </div>
          <div>${bodyHtml}</div>
        </div>
      </div>`;
    const overlay = document.getElementById('activeModal');
    document.getElementById('closeModalBtn').onclick = closeModal;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
  }

  function closeModal() {
    document.getElementById('modalRoot').innerHTML = '';
  }

  async function apiRequest(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (state.auth.token) headers['Authorization'] = 'Bearer ' + state.auth.token;
    const res = await fetch(API_BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { raw: text }; }
    if (!res.ok) {
      throw new Error(data.error || ('Request failed (' + res.status + ')'));
    }
    return data;
  }

  const api = {
    get: (p) => apiRequest('GET', p),
    post: (p, b) => apiRequest('POST', p, b),
    put: (p, b) => apiRequest('PUT', p, b),
    del: (p) => apiRequest('DELETE', p)
  };

  function toggleTheme() {
    const html = document.documentElement;
    html.classList.add('theme-animating');
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    try { localStorage.setItem('raahi-theme', next); } catch (e) {}
    setTimeout(() => html.classList.remove('theme-animating'), 260);
    window.dispatchEvent(new CustomEvent('raahi:theme', { detail: next }));
  }

  function stationOptionsHtml() {
    return state.stations.map(s =>
      `<option value="${esc(s.code)}">${esc(s.name)} (${esc(s.code)}) — ${esc(s.city)}</option>`
    ).join('');
  }

  function stationName(code) {
    const f = state.stations.find(s => s.code === code);
    return f ? f.name : code;
  }

  /* Simple safe C syntax highlighter */
  function highlightC(code) {
    let html = esc(code);
    html = html.replace(/(\/\*[\s\S]*?\*\/|\/\/.*)/g, '<span class="cmt">$1</span>');
    html = html.replace(/("(?:\\.|[^"\\])*")/g, '<span class="str">$1</span>');
    html = html.replace(/\b(int|char|void|double|float|long|short|unsigned|signed|struct|typedef|const|static|volatile|size_t|int64_t|uint32_t|uint64_t|FILE|Station|Train|TrainStop|TrainClass|Seat|Passenger|PassengerNode|PassengerList|Reservation|WaitingEntry|WaitingNode|WaitingQueue|Cancellation|ActivityEvent|User|Session|AppState|StrBuf|FileHeader)\b/g, '<span class="ty">$1</span>');
    html = html.replace(/\b(if|else|for|while|do|switch|case|break|continue|return|sizeof|include|define|ifdef|ifndef|endif|else|NULL)\b/g, '<span class="kw">$1</span>');
    return html;
  }

  window.RAAHI = {
    API_BASE,
    Icons,
    state,
    esc,
    statusBadge,
    formatINR,
    toast,
    showModal,
    closeModal,
    api,
    toggleTheme,
    stationOptionsHtml,
    stationName,
    highlightC,
    navigate: null,
    refreshShellData: null,
    views: {}
  };
})();
