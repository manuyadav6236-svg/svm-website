/* ==========================================================================
   Saraswati Vidya Mandir — Host-Only Teachers' Attendance System
   --------------------------------------------------------------------------
   SECURITY & HARDWARE SEPARATION NOTICE:
   1. Host detection (localhost / ?host=1 / localStorage 'svm_host_machine' /
      3-tap school logo toggle) is a CLIENT-SIDE UI VISIBILITY GATE ONLY.
      It is NOT secure authentication. Replace isHostAuthorized() with a real
      server-side session/token verification endpoint before production use.
   2. Face-recognition controls (#simulateScanBtn & window.markFaceAttendance)
      are SIMULATION / INTEGRATION HOOKS ONLY. No live camera or biometric
      hardware terminal is connected in this static frontend.
   ========================================================================== */

(function () {
  'use strict';

  const hostAttBtn = document.getElementById('hostAttBtn');
  const brandLogo = document.getElementById('brandLogo');
  const pageMount = document.getElementById('attPageMount');
  const hostOnlyNavItems = document.querySelectorAll('.host-only-nav, .host-only-block');

  function showToast(msg) {
    if (window.svmShowToast) {
      window.svmShowToast(msg);
      return;
    }
    const toast = document.getElementById('attToast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(window._svmToastTimer);
    window._svmToastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  /* ------------------------------------------------------------------------
     1. Client-Side Host Visibility Adapter (Replaceable with Server Auth)
     ------------------------------------------------------------------------ */
  function isHostAuthorized() {
    const host = window.location.hostname;
    const params = new URLSearchParams(window.location.search);
    if (params.get('host') === '1') {
      try {
        localStorage.setItem('svm_host_machine', 'true');
      } catch (_) {}
    }
    const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '';
    let isSavedHost = false;
    try {
      isSavedHost = localStorage.getItem('svm_host_machine') === 'true';
    } catch (_) {}
    return isLocalHost || isSavedHost;
  }

  function syncHostVisibility() {
    const authorized = isHostAuthorized();
    hostAttBtn?.classList.toggle('visible', authorized);
    hostOnlyNavItems.forEach((el) => el.classList.toggle('visible', authorized));
    return authorized;
  }

  // Preserved function name for backwards compatibility
  function checkHostComputer() {
    return syncHostVisibility();
  }

  checkHostComputer();

  /* ------------------------------------------------------------------------
     2. Teachers Directory & Attendance Persistence
     ------------------------------------------------------------------------ */
  const teachers = [
    { id: 'T01', name: 'R. K. Sharma', dept: 'Principal' },
    { id: 'T02', name: 'S. Mohanty', dept: 'Maths' },
    { id: 'T03', name: 'A. Tripathy', dept: 'Physics' },
    { id: 'T04', name: 'P. Das', dept: 'Chemistry' },
    { id: 'T05', name: 'M. Agarwal', dept: 'English' },
    { id: 'T06', name: 'N. Behera', dept: 'Biology' },
    { id: 'T07', name: 'D. Panda', dept: 'Computer' },
    { id: 'T08', name: 'K. Sahu', dept: 'Hindi' },
    { id: 'T09', name: 'V. Mishra', dept: 'Social Sc.' },
    { id: 'T10', name: 'R. Verma', dept: 'Sanskrit' }
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthsConfig = {
    dec: {
      label: 'December 2026 Register',
      storageKey: 'svm_att_dec2026',
      daysInMonth: 31,
      startDow: 2,
      sundays: [6, 13, 20, 27],
      activeDay: 7,
      prefillDays: 7
    },
    nov: {
      label: 'November 2026 Register',
      storageKey: 'svm_att_nov2026',
      daysInMonth: 30,
      startDow: 0,
      sundays: [1, 8, 15, 22, 29],
      activeDay: 30,
      prefillDays: 30
    }
  };

  function loadMonthStore(monthKey) {
    const cfg = monthsConfig[monthKey] || monthsConfig.dec;
    let store = {};
    try {
      store = JSON.parse(localStorage.getItem(cfg.storageKey) || '{}');
    } catch (_) {
      store = {};
    }

    teachers.forEach((t, idx) => {
      if (!store[t.id]) {
        store[t.id] = {};
        for (let d = 1; d <= cfg.prefillDays; d++) {
          if (cfg.sundays.includes(d)) continue;
          const isAbsent =
            monthKey === 'dec'
              ? (idx === 2 && d === 3) || (idx === 5 && d === 2) || (idx === 7 && d === 5) || (idx === 4 && d === 7)
              : (idx === 1 && d === 12) || (idx === 6 && d === 19) || (idx === 8 && d === 25);
          store[t.id][d] = isAbsent ? 'A' : 'P';
        }
      }
    });
    return store;
  }

  let stores = {
    dec: loadMonthStore('dec'),
    nov: loadMonthStore('nov')
  };
  let savedData = stores.dec;

  function saveAttendance(monthKey) {
    const cfg = monthsConfig[monthKey] || monthsConfig.dec;
    try {
      localStorage.setItem(cfg.storageKey, JSON.stringify(stores[monthKey]));
    } catch (_) {}
  }

  function buildTableMarkup(monthKey) {
    const cfg = monthsConfig[monthKey] || monthsConfig.dec;
    const store = stores[monthKey];

    let html = '<thead><tr><th class="col-sno">#</th><th class="col-name">Teacher</th>';
    for (let d = 1; d <= cfg.daysInMonth; d++) {
      const dow = dayNames[(cfg.startDow + d - 1) % 7];
      html += `<th class="day-col">${d}<small>${dow}</small></th>`;
    }
    html += '</tr></thead><tbody>';

    teachers.forEach((t, i) => {
      html += `<tr><td class="col-sno">${i + 1}</td><td class="col-name" title="${t.name} (${t.dept})"><span class="t-name">${t.name}</span><span class="t-sub">${t.dept}</span></td>`;
      for (let d = 1; d <= cfg.daysInMonth; d++) {
        if (cfg.sundays.includes(d)) {
          html += '<td class="att-cell sun">S</td>';
        } else {
          const val = store[t.id][d] || '';
          if (val === 'P') {
            html += `<td class="att-cell" data-tid="${t.id}" data-day="${d}" title="${t.name} - Day ${d}: Present"><span class="badge-p">✔</span></td>`;
          } else if (val === 'A') {
            html += `<td class="att-cell" data-tid="${t.id}" data-day="${d}" title="${t.name} - Day ${d}: Absent"><span class="badge-a">✘</span></td>`;
          } else {
            html += `<td class="att-cell future" data-tid="${t.id}" data-day="${d}" title="${t.name} - Day ${d}: Unmarked">·</td>`;
          }
        }
      }
      html += '</tr>';
    });
    html += '</tbody>';
    return html;
  }

  function getSummaryText(monthKey) {
    const cfg = monthsConfig[monthKey] || monthsConfig.dec;
    const store = stores[monthKey];
    let present = 0;
    let absent = 0;
    teachers.forEach((t) => {
      const val = store[t.id]?.[cfg.activeDay];
      if (val === 'P') present++;
      if (val === 'A') absent++;
    });
    const unmarked = teachers.length - present - absent;
    return `Day ${cfg.activeDay}: ${present} Present · ${absent} Absent · ${unmarked} Unmarked (Tap cell to edit)`;
  }

  function bindTableCellHandlers(tableEl, monthKey, onUpdated) {
    const store = stores[monthKey];
    tableEl.querySelectorAll('.att-cell[data-tid]').forEach((cell) => {
      cell.addEventListener('click', () => {
        const tid = cell.dataset.tid;
        const day = Number(cell.dataset.day);
        const curr = store[tid][day] || '';
        store[tid][day] = curr === 'P' ? 'A' : curr === 'A' ? '' : 'P';
        saveAttendance(monthKey);
        onUpdated();
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. Modal Register (Available via Host Button on All Pages)
     ------------------------------------------------------------------------ */
  function ensureAttendanceModalDOM() {
    let modal = document.getElementById('attModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'attModal';
    modal.className = 'att-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'attHeading');
    modal.innerHTML = `
      <div class="att-sheet">
        <div class="att-head">
          <div class="att-title">
            <h3 id="attHeading">Teachers' Attendance Register (Host View)</h3>
            <p id="attSubtitle">Saraswati Vidya Mandir, Rourkela · December 2026 Register</p>
          </div>
          <div class="att-controls">
            <select class="att-select" id="monthSelect" aria-label="Select Month">
              <option value="dec" selected>December 2026</option>
              <option value="nov">November 2026</option>
            </select>
            <button class="att-scan-btn" id="simulateScanBtn" type="button">📷 Simulate Face Scan</button>
            <a class="att-scan-btn" href="attendance.html" style="background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);">Full Page ↗</a>
            <button class="modal-close-btn att-close" id="closeAttBtn" type="button" aria-label="Close Register">×</button>
          </div>
        </div>
        <div class="att-demo-note">
          <strong>Demo / Integration Mode:</strong> Host access is controlled via client-side <code>localStorage</code> for demonstration only, and face scan buttons simulate the <code>window.markFaceAttendance()</code> integration hook. Connect server-side auth &amp; biometric hardware before production use.
        </div>
        <div class="att-bar">
          <div class="att-legend">
            <span><span class="badge-p">✔</span> Present</span>
            <span><span class="badge-a">✘</span> Absent</span>
            <span class="att-summary" id="attSummary"></span>
          </div>
          <div class="att-status" id="faceSyncStatus">● Face Hook Ready (Demo Simulation)</div>
        </div>
        <div class="att-table-wrap">
          <table class="att-table" id="attTable"></table>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    return modal;
  }

  let attModal = null;
  let attTable = null;
  let monthSelect = null;
  let attSubtitle = null;
  let attSummary = null;
  let closeAttBtn = null;
  let simulateScanBtn = null;
  let closeTimer = null;

  if (hostAttBtn) {
    attModal = ensureAttendanceModalDOM();
    attTable = document.getElementById('attTable');
    monthSelect = document.getElementById('monthSelect');
    attSubtitle = document.getElementById('attSubtitle');
    attSummary = document.getElementById('attSummary');
    closeAttBtn = document.getElementById('closeAttBtn');
    simulateScanBtn = document.getElementById('simulateScanBtn');
  }

  function getActiveModalMonth() {
    return monthSelect && monthsConfig[monthSelect.value] ? monthSelect.value : 'dec';
  }

  function renderAttendanceTable() {
    if (!attTable) return;
    const monthKey = getActiveModalMonth();
    const cfg = monthsConfig[monthKey];
    if (attSubtitle) attSubtitle.textContent = `Saraswati Vidya Mandir, Rourkela · ${cfg.label}`;
    attTable.innerHTML = buildTableMarkup(monthKey);
    if (attSummary) attSummary.textContent = getSummaryText(monthKey);
    bindTableCellHandlers(attTable, monthKey, renderAttendanceTable);
  }

  function openAttModal() {
    if (!attModal || !isHostAuthorized()) return;
    clearTimeout(closeTimer);
    attModal.classList.remove('is-closing');
    renderAttendanceTable();
    attModal.classList.add('open');
    window.svmSyncBodyScrollLock?.();
    closeAttBtn?.focus({ preventScroll: true });
  }

  function closeAttModal() {
    if (!attModal || !attModal.classList.contains('open') || attModal.classList.contains('is-closing')) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      attModal.classList.remove('open');
      window.svmSyncBodyScrollLock?.();
      return;
    }
    attModal.classList.add('is-closing');
    window.svmSyncBodyScrollLock?.();
    closeTimer = setTimeout(() => {
      attModal.classList.remove('open', 'is-closing');
      window.svmSyncBodyScrollLock?.();
    }, 260);
  }

  hostAttBtn?.addEventListener('click', openAttModal);
  closeAttBtn?.addEventListener('click', closeAttModal);
  attModal?.addEventListener('click', (e) => {
    if (e.target === attModal) closeAttModal();
  });
  monthSelect?.addEventListener('change', renderAttendanceTable);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && attModal?.classList.contains('open')) {
      closeAttModal();
    }
  });

  /* ------------------------------------------------------------------------
     4. Dedicated Protected Attendance Page Renderer (attendance.html)
     ------------------------------------------------------------------------ */
  let pageMonthKey = 'dec';

  function renderProtectedAttendancePage() {
    if (!pageMount) return;

    if (!isHostAuthorized()) {
      pageMount.innerHTML = `
        <div class="att-gate">
          <div class="att-gate-icon" aria-hidden="true">🔒</div>
          <span class="eyebrow" style="margin-bottom:12px;">Host-Only Protected Area</span>
          <h2>Teachers' Attendance Register</h2>
          <p>The Teachers' Attendance Register is hidden from normal public visitors by default. If you are on a school host device, activate Host Terminal Mode below (or tap the school logo <strong>3 times</strong> on any page).</p>
          <p style="font-size:12.5px;">Note: Client-side host activation uses browser <code>localStorage</code> for demonstration only; production deployments should enforce server-side staff authentication.</p>
          <div class="hero-actions" style="justify-content:center;">
            <button class="btn" id="activateHostPageBtn" type="button">🔓 Activate Host Terminal (Demo)</button>
            <a class="btn secondary" href="index.html">Return to Home ↗</a>
          </div>
        </div>
      `;
      const activateBtn = document.getElementById('activateHostPageBtn');
      activateBtn?.addEventListener('click', () => {
        try {
          localStorage.setItem('svm_host_machine', 'true');
        } catch (_) {}
        syncHostVisibility();
        renderProtectedAttendancePage();
        showToast('Host Computer Activated · Attendance Menu Enabled');
      });
      return;
    }

    const cfg = monthsConfig[pageMonthKey] || monthsConfig.dec;
    pageMount.innerHTML = `
      <div class="att-page-card">
        <div class="att-head">
          <div class="att-title">
            <h3>Teachers' Attendance Register — ${cfg.label}</h3>
            <p>Host Terminal Authorized (Client-Side Demo Gate) · Saraswati Vidya Mandir, Rourkela</p>
          </div>
          <div class="att-controls">
            <select class="att-select" id="pageMonthSelect" aria-label="Select Month">
              <option value="dec" ${pageMonthKey === 'dec' ? 'selected' : ''}>December 2026</option>
              <option value="nov" ${pageMonthKey === 'nov' ? 'selected' : ''}>November 2026</option>
            </select>
            <button class="att-scan-btn" id="pageSimulateScanBtn" type="button">📷 Simulate Face Scan</button>
            <button class="att-scan-btn" id="pageResetAttBtn" type="button" style="background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);">Reset Demo Data</button>
            <button class="att-scan-btn" id="pageLockHostBtn" type="button" style="background:rgba(239,128,107,0.26);border:1px solid rgba(239,128,107,0.45);">🔒 Lock Host View</button>
          </div>
        </div>
        <div class="att-demo-note">
          <strong>Simulation &amp; Security Notice:</strong> Face-scan synchronization uses the simulated <code>window.markFaceAttendance()</code> JavaScript hook (no live biometric camera connected). Host visibility uses browser <code>localStorage</code> and should be backed by server-side authentication in production.
        </div>
        <div class="att-bar">
          <div class="att-legend">
            <span><span class="badge-p">✔</span> Present</span>
            <span><span class="badge-a">✘</span> Absent</span>
            <span class="att-summary" id="pageAttSummary">${getSummaryText(pageMonthKey)}</span>
          </div>
          <div class="att-status">● Face Hook Ready (Demo Simulation)</div>
        </div>
        <div class="att-table-wrap">
          <table class="att-table" id="pageAttTable">${buildTableMarkup(pageMonthKey)}</table>
        </div>
      </div>
    `;

    const pageTable = document.getElementById('pageAttTable');
    const pageMonthSel = document.getElementById('pageMonthSelect');
    const pageSimBtn = document.getElementById('pageSimulateScanBtn');
    const pageResetBtn = document.getElementById('pageResetAttBtn');
    const pageLockBtn = document.getElementById('pageLockHostBtn');

    if (pageTable) {
      bindTableCellHandlers(pageTable, pageMonthKey, renderProtectedAttendancePage);
    }
    pageMonthSel?.addEventListener('change', () => {
      pageMonthKey = monthsConfig[pageMonthSel.value] ? pageMonthSel.value : 'dec';
      renderProtectedAttendancePage();
    });
    pageSimBtn?.addEventListener('click', () => {
      const target = teachers.find((t) => savedData[t.id][7] !== 'P') || teachers[0];
      pageMonthKey = 'dec';
      window.markFaceAttendance(target.id, 7);
    });
    pageResetBtn?.addEventListener('click', () => {
      try {
        localStorage.removeItem('svm_att_dec2026');
        localStorage.removeItem('svm_att_nov2026');
      } catch (_) {}
      stores = { dec: loadMonthStore('dec'), nov: loadMonthStore('nov') };
      savedData = stores.dec;
      renderProtectedAttendancePage();
      if (attModal?.classList.contains('open')) renderAttendanceTable();
      showToast('Attendance demo records restored to defaults');
    });
    pageLockBtn?.addEventListener('click', () => {
      try {
        localStorage.removeItem('svm_host_machine');
      } catch (_) {}
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname === '') {
        showToast('Host view stays active on localhost (public domains stay locked)');
        return;
      }
      syncHostVisibility();
      renderProtectedAttendancePage();
      showToast('Host Menu Hidden');
    });
  }

  renderProtectedAttendancePage();

  /* ------------------------------------------------------------------------
     5. Preserved 3-Tap School Logo Mechanism
     ------------------------------------------------------------------------ */
  if (brandLogo) {
    let logoTaps = 0;
    let logoTapTimer;
    brandLogo.addEventListener('click', (e) => {
      logoTaps++;
      clearTimeout(logoTapTimer);
      logoTapTimer = setTimeout(() => {
        logoTaps = 0;
      }, 700);

      if (logoTaps === 3) {
        e.preventDefault();
        logoTaps = 0;
        let active = false;
        try {
          active = localStorage.getItem('svm_host_machine') === 'true';
        } catch (_) {}

        if (!active) {
          try {
            localStorage.setItem('svm_host_machine', 'true');
          } catch (_) {}
          syncHostVisibility();
          renderProtectedAttendancePage();
          showToast('Host Computer Activated · Attendance Menu Enabled');
        } else {
          try {
            localStorage.removeItem('svm_host_machine');
          } catch (_) {}
          syncHostVisibility();
          renderProtectedAttendancePage();
          if (attModal?.classList.contains('open')) closeAttModal();
          showToast('Host Menu Hidden');
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. Preserved Face-Attendance Integration Hooks (Simulation Layer)
     ------------------------------------------------------------------------ */
  window.markFaceAttendance = function (teacherId, day = 7) {
    if (!savedData[teacherId]) return false;
    savedData[teacherId][day] = 'P';
    saveAttendance('dec');
    if (monthSelect && monthSelect.value !== 'dec') {
      monthSelect.value = 'dec';
    }
    if (attModal?.classList.contains('open')) renderAttendanceTable();
    if (pageMount) renderProtectedAttendancePage();
    const t = teachers.find((x) => x.id === teacherId);
    if (t) showToast(`✔ Simulated Face Hook Matched: ${t.name} (Day ${day})`);
    return true;
  };

  simulateScanBtn?.addEventListener('click', () => {
    const target = teachers.find((t) => savedData[t.id][7] !== 'P') || teachers[0];
    window.markFaceAttendance(target.id, 7);
  });

  // Mobile & Desktop 3-lines drawer Host & Developer Controls
  function handleOpenAttAction() {
    window.svmCloseMenu?.();
    openAttModal();
  }

  function handleSimScanAction() {
    const target = teachers.find((t) => savedData[t.id][7] !== 'P') || teachers[0];
    window.markFaceAttendance(target.id, 7);
  }

  function handleResetDemoAction() {
    try {
      localStorage.removeItem('svm_att_dec2026');
      localStorage.removeItem('svm_att_nov2026');
    } catch (_) {}
    stores = { dec: loadMonthStore('dec'), nov: loadMonthStore('nov') };
    savedData = stores.dec;
    if (attModal?.classList.contains('open')) renderAttendanceTable();
    renderProtectedAttendancePage();
    showToast('Attendance demo records reset');
  }

  function handleLockHostAction() {
    try {
      localStorage.removeItem('svm_host_machine');
    } catch (_) {}
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname === '') {
      showToast('Host view stays active on localhost (public domains stay locked)');
      return;
    }
    syncHostVisibility();
    renderProtectedAttendancePage();
    if (attModal?.classList.contains('open')) closeAttModal();
    window.svmCloseMenu?.();
    showToast('Host Menu Hidden');
  }

  document.getElementById('drawerOpenAttBtn')?.addEventListener('click', handleOpenAttAction);
  document.getElementById('drawerSimScanBtn')?.addEventListener('click', handleSimScanAction);
  document.getElementById('drawerResetDemoBtn')?.addEventListener('click', handleResetDemoAction);
  document.getElementById('drawerLockHostBtn')?.addEventListener('click', handleLockHostAction);

  document.querySelectorAll?.('[data-svm-action="open-att"]').forEach((el) => el.addEventListener('click', handleOpenAttAction));
  document.querySelectorAll?.('[data-svm-action="sim-scan"]').forEach((el) => el.addEventListener('click', handleSimScanAction));
  document.querySelectorAll?.('[data-svm-action="reset-demo"]').forEach((el) => el.addEventListener('click', handleResetDemoAction));
  document.querySelectorAll?.('[data-svm-action="lock-host"]').forEach((el) => el.addEventListener('click', handleLockHostAction));

  window.closeAttModal = closeAttModal;
})();
