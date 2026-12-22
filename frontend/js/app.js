/* ============================================================================
 * RAAHI Bootstrap — Navigation Router, Sidebar, Notifications, Auth & Splash
 * ============================================================================ */
(function () {
  const R = window.RAAHI;

  const NAV_GROUPS = [
    {
      label: 'Journey',
      items: [
        ['overview', 'Overview', 'home'],
        ['trains', 'Find Trains', 'search'],
        ['explorer', 'Train Explorer', 'train'],
        ['book', 'Book Tickets', 'ticket'],
        ['bookings', 'My Bookings', 'list'],
        ['pnr', 'PNR Status', 'pnr'],
        ['waiting', 'Waiting List Tracker', 'clock', 'wl'],
        ['seats', 'Seat Availability', 'seat'],
        ['map', 'Railway Network Map', 'map']
      ]
    },
    {
      label: 'Data Structures & C',
      items: [
        ['ds-lab', 'Data Structures Lab', 'layers'],
        ['algorithms', 'Algorithm Explorer', 'cpu'],
        ['c-code', 'C Implementation', 'code'],
        ['report', 'Project Report', 'file'],
        ['tests', 'Testing & Demo', 'check']
      ]
    },
    {
      label: 'System',
      items: [
        ['admin', 'Admin Dashboard', 'shield'],
        ['about', 'About RAAHI', 'info']
      ]
    }
  ];

  function renderSidebar() {
    const nav = document.getElementById('sidebarNav');
    nav.innerHTML = NAV_GROUPS.map(g => `
      <div class="nav-group-label">${g.label}</div>
      ${g.items.map(([id, label, icon, badge]) => `
        <button class="nav-item ${R.state.view === id ? 'active' : ''}" data-nav="${id}">
          ${R.Icons[icon] || ''}
          <span>${label}</span>
          ${badge === 'wl' && R.state.waitingCount > 0 ? `<span class="nav-badge">${R.state.waitingCount}</span>` : ''}
        </button>`).join('')}
    `).join('');

    nav.querySelectorAll('[data-nav]').forEach(btn => {
      btn.onclick = () => navigate(btn.dataset.nav);
    });
  }

  function updateAuthChip() {
    const u = R.state.auth.user;
    document.getElementById('userAvatar').textContent = u ? (u.fullName || u.username)[0].toUpperCase() : 'G';
    document.getElementById('userLabel').textContent = u ? (u.role === 'admin' ? 'Admin' : u.fullName.split(' ')[0]) : 'Sign In';
  }

  function openLoginModal(prefillUser) {
    const u = R.state.auth.user;
    if (u && !prefillUser) {
      R.showModal('Account Profile', `
        <div class="flex items-center gap-2 mb-2">
          <div class="avatar" style="width:44px;height:44px;font-size:1.1rem;">${(u.fullName||u.username)[0].toUpperCase()}</div>
          <div><div class="font-bold">${R.esc(u.fullName)}</div><div class="text-xs text-muted">${R.esc(u.username)} · ${R.esc(u.role.toUpperCase())}</div></div>
        </div>
        <p class="text-xs text-muted mb-2">Local academic session authenticated by the C backend.</p>
        <div class="flex gap-2">
          ${u.role === 'admin' ? `<button class="btn btn-secondary btn-sm" id="goAdmModal">Admin Dashboard</button>` : ''}
          <button class="btn btn-danger btn-sm" id="logoutBtn">Sign Out</button>
        </div>`);
      const adm = document.getElementById('goAdmModal');
      if (adm) adm.onclick = () => { R.closeModal(); navigate('admin'); };
      document.getElementById('logoutBtn').onclick = async () => {
        try { await R.api.post('/api/auth/logout', {}); } catch (e) {}
        R.state.auth = { token: '', user: null };
        localStorage.removeItem('raahi-token');
        localStorage.removeItem('raahi-user');
        updateAuthChip();
        R.closeModal();
        R.toast('Signed out.', 'info');
        if (R.state.view === 'admin') navigate('admin');
      };
      return;
    }

    R.showModal('Sign In to RAAHI', `
      <form id="loginForm" class="flex" style="flex-direction:column;gap:12px;">
        <div class="field"><label>Username</label><input id="lgUser" class="input" value="${R.esc(prefillUser || 'traveller')}" required></div>
        <div class="field"><label>Password</label><input id="lgPass" type="password" class="input" value="${prefillUser === 'admin' ? 'raahi@admin' : 'raahi@123'}" required></div>
        <div class="text-xs text-muted" style="padding:8px 10px;border-radius:8px;background:var(--surface-muted);">
          Local Demo Accounts:<br>
          <strong>traveller</strong> / raahi@123 &nbsp;|&nbsp; <strong>admin</strong> / raahi@admin
        </div>
        <button type="submit" class="btn btn-primary">Sign In</button>
      </form>`);
    document.getElementById('loginForm').onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await R.api.post('/api/auth/login', {
          username: document.getElementById('lgUser').value.trim(),
          password: document.getElementById('lgPass').value
        });
        R.state.auth = { token: res.token, user: res.user };
        localStorage.setItem('raahi-token', res.token);
        localStorage.setItem('raahi-user', JSON.stringify(res.user));
        updateAuthChip();
        R.closeModal();
        R.toast(`Welcome, <strong>${R.esc(res.user.fullName)}</strong>!`, 'success');
        if (res.user.role === 'admin') navigate('admin');
      } catch (err) {
        R.toast(R.esc(err.message), 'error');
      }
    };
  }
  window.RAAHI_OPEN_LOGIN = openLoginModal;

  async function refreshShellData() {
    try {
      const [health, stRes, trRes, actRes] = await Promise.all([
        R.api.get('/api/health'),
        R.api.get('/api/stations'),
        R.api.get('/api/trains'),
        R.api.get('/api/activity')
      ]);
      R.state.stations = stRes.stations || [];
      R.state.trains = trRes.trains || [];
      R.state.waitingCount = health.waiting || 0;
      R.state.activity = actRes.events || [];
      document.getElementById('notifCount').textContent = Math.min(R.state.activity.length, 99);
      document.getElementById('backendDot').classList.remove('offline');
      document.getElementById('backendStatusText').textContent = `C Server Live · ${health.trains}T/${health.bookings}B`;
      renderSidebar();
      return true;
    } catch (err) {
      document.getElementById('backendDot').classList.add('offline');
      document.getElementById('backendStatusText').textContent = 'C Backend Offline';
      return false;
    }
  }

  async function navigate(view) {
    if (!R.views[view]) view = 'overview';
    R.state.view = view;
    location.hash = '#' + view;
    renderSidebar();
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');
    document.getElementById('notifPanel').classList.add('hidden');

    const el = document.getElementById('appView');
    el.innerHTML = `<div class="card"><p class="text-sm text-muted">Loading from C backend…</p></div>`;
    try {
      await R.views[view](el);
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (err) {
      el.innerHTML = `
        <div class="empty-state">
          <h3>Could not reach RAAHI C Backend</h3>
          <p class="mt-1">${R.esc(err.message)}</p>
          <p class="text-xs mt-2">Start the compiled C server (<code class="font-mono">raahi_server.exe 8080</code>) and reload.</p>
          <button class="btn btn-primary btn-sm mt-2" onclick="location.reload()">Retry Connection</button>
        </div>`;
    }
  }

  R.navigate = navigate;
  R.refreshShellData = refreshShellData;

  function toggleNotifPanel() {
    const panel = document.getElementById('notifPanel');
    const opening = panel.classList.contains('hidden');
    if (!opening) { panel.classList.add('hidden'); return; }
    panel.innerHTML = `
      <div class="flex justify-between items-center mb-2">
        <strong>Live Activity Feed</strong>
        <button class="btn btn-ghost btn-sm" id="closeNotifBtn">✕</button>
      </div>
      <div>
        ${(R.state.activity || []).slice(0, 12).map(ev => `
          <div class="activity-item">
            ${R.statusBadge(ev.status)}
            <div><div class="text-xs">${R.esc(ev.message)}</div><div class="text-xs text-muted">${R.esc(ev.timestamp)}</div></div>
          </div>`).join('') || '<p class="text-xs text-muted">No recent events.</p>'}
      </div>`;
    panel.classList.remove('hidden');
    document.getElementById('closeNotifBtn').onclick = () => panel.classList.add('hidden');
  }

  async function init() {
    const dateEl = document.getElementById('topbarDate');
    dateEl.textContent = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

    document.getElementById('themeToggle').onclick = R.toggleTheme;
    document.getElementById('authBtn').onclick = () => openLoginModal();
    document.getElementById('notifBtn').onclick = toggleNotifPanel;

    const sb = document.getElementById('sidebar'), bd = document.getElementById('sidebarBackdrop');
    document.getElementById('mobileMenuBtn').onclick = () => { sb.classList.toggle('open'); bd.classList.toggle('open'); };
    bd.onclick = () => { sb.classList.remove('open'); bd.classList.remove('open'); };

    document.querySelectorAll('[data-nav]').forEach(el => {
      el.onclick = (e) => { e.preventDefault(); navigate(el.dataset.nav); };
    });

    document.getElementById('globalSearchForm').onsubmit = (e) => {
      e.preventDefault();
      const val = document.getElementById('globalSearchInput').value.trim();
      if (!val) return;
      if (/^\d{9,11}$/.test(val)) {
        R.state.pnrQuery = val;
        navigate('pnr');
      } else {
        R.state.searchParams.q = val;
        R.state.searchParams.from = '';
        R.state.searchParams.to = '';
        navigate('trains');
      }
    };

    updateAuthChip();
    await refreshShellData();

    const startView = (location.hash || '#overview').replace('#', '');
    await navigate(startView);

    setTimeout(() => {
      document.getElementById('splash').classList.add('hidden');
    }, 280);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
