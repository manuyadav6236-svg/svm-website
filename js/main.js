/* ==========================================================================
   Saraswati Vidya Mandir — Main Site Script
   Theme toggle, cinematic modal coordination, navigation, notices modal,
   scroll reveal, progress bar, counters, and contact utilities.
   ========================================================================== */

(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------------
     1. Dark / Light Theme System (Zero-Flash Synced with <head> Script)
     ------------------------------------------------------------------------ */
  const THEME_KEY = 'svm_theme';
  const themeMeta = document.querySelector?.('meta[name="theme-color"]');
  const themeToggleBtn = document.getElementById('themeToggle');
  const mobileThemeBtn = document.getElementById('mobileThemeToggle');

  function getActiveTheme() {
    return document.documentElement?.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme, persist = false) {
    const isDark = theme === 'dark';
    if (document.documentElement) {
      if (isDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    }
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#0b1824' : '#f8fbfc');
    }
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
      } catch (_) {}
    }

    if (themeToggleBtn) {
      themeToggleBtn.setAttribute('aria-checked', String(isDark));
      themeToggleBtn.setAttribute('aria-pressed', String(isDark));
      themeToggleBtn.setAttribute('aria-label', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode');
      themeToggleBtn.setAttribute('title', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode');
    }
    if (mobileThemeBtn) {
      mobileThemeBtn.setAttribute('aria-checked', String(isDark));
      mobileThemeBtn.setAttribute('aria-pressed', String(isDark));
      const labelSpan = mobileThemeBtn.querySelector?.('[data-theme-label]');
      if (labelSpan) labelSpan.textContent = isDark ? '☀️ Dark Mode Active' : '🌙 Light Mode Active';
    }
    document.querySelectorAll?.('[data-svm-action="toggle-theme"]').forEach((btn) => {
      btn.setAttribute('aria-checked', String(isDark));
      btn.setAttribute('aria-pressed', String(isDark));
      const labelSpan = btn.querySelector?.('[data-theme-label]');
      if (labelSpan) labelSpan.textContent = isDark ? '☀️ Dark Mode Active' : '🌙 Light Mode Active';
    });
  }

  function toggleTheme() {
    if (!prefersReducedMotion && document.documentElement) {
      document.documentElement.classList.add('theme-transitioning');
      clearTimeout(window._svmThemeTransTimer);
      window._svmThemeTransTimer = setTimeout(() => {
        document.documentElement.classList.remove('theme-transitioning');
      }, 360);
    }
    const next = getActiveTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
    window.svmShowToast?.(next === 'dark' ? 'Dark Mode Enabled' : 'Light Mode Enabled');
  }

  applyTheme(getActiveTheme(), false);
  themeToggleBtn?.addEventListener('click', toggleTheme);
  mobileThemeBtn?.addEventListener('click', toggleTheme);

  /* ------------------------------------------------------------------------
     2. Shared Scroll-Lock, Cinematic Background Blur & Toast Utilities
     ------------------------------------------------------------------------ */
  window.svmSyncBodyScrollLock = function () {
    const ids = ['lightbox', 'attModal', 'noticeModal'];
    const anyOpen = ids.some((id) => document.getElementById(id)?.classList.contains('open'));
    const anyClosing = ids.some((id) => document.getElementById(id)?.classList.contains('is-closing'));
    const menuOpen =
      document.getElementById('navLinks')?.classList.contains('open') ||
      document.getElementById('desktopMenuPanel')?.classList.contains('open');

    document.body.classList.toggle('modal-open', anyOpen && !anyClosing);
    document.body.classList.toggle('modal-closing', anyClosing);
    document.body.classList.toggle('menu-open', Boolean(menuOpen));
  };

  window.svmShowToast = function (msg) {
    let toast = document.getElementById('attToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'attToast';
      toast.className = 'att-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(window._svmToastTimer);
    window._svmToastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2600);
  };

  /* ------------------------------------------------------------------------
     3. Active Page Indicator, Mobile Drawer & Laptop 3-Line Quick Menu
     ------------------------------------------------------------------------ */
  const menuBtn = document.getElementById('menuBtn');
  const navLinks = document.getElementById('navLinks');
  let navBackdrop = document.getElementById('navBackdrop');
  let desktopMenuPanel = document.getElementById('desktopMenuPanel');
  const navOriginalParent = navLinks?.parentNode || null;
  const navOriginalNext = navLinks?.nextSibling || null;
  const currentFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();

  if (navLinks && !navBackdrop) {
    navBackdrop = document.createElement('div');
    navBackdrop.id = 'navBackdrop';
    navBackdrop.className = 'nav-backdrop';
    document.body.appendChild(navBackdrop);
  }

  if (menuBtn && navLinks && !desktopMenuPanel) {
    desktopMenuPanel = document.createElement('div');
    desktopMenuPanel.id = 'desktopMenuPanel';
    desktopMenuPanel.className = 'desktop-menu-panel';
    desktopMenuPanel.setAttribute('aria-label', 'Quick Navigation Menu');
    desktopMenuPanel.innerHTML = `
      <span class="mobile-drawer-heading">All Website Pages</span>
      <div class="desktop-menu-links">
        <a href="index.html">Home</a>
        <a href="about.html">About Us</a>
        <a href="academics.html">Academics</a>
        <a href="facilities.html">Facilities</a>
        <a href="campus.html">Campus Life</a>
        <a href="gallery.html">Gallery</a>
        <a href="committee.html">Committee</a>
        <a href="notices.html">Notices</a>
        <a href="diary.html">Digital Diary</a>
        <a href="contact.html">Contact Us</a>
        <a href="developer.html">Developer</a>
      </div>

      <div class="mobile-drawer-section">
        <span class="mobile-drawer-heading">Portals, Policies &amp; Support</span>
        <div class="mobile-drawer-grid">
          <a class="mobile-drawer-chip full" href="diary.html">📘 SVM Smart Digital School Diary</a>
          <a class="mobile-drawer-chip full" href="attendance.html">📋 Teachers' Attendance (Host)</a>
          <a class="mobile-drawer-chip" href="privacy-policy.html">🔒 Privacy Policy</a>
          <a class="mobile-drawer-chip" href="terms.html">📜 Terms &amp; Conditions</a>
          <a class="mobile-drawer-chip" href="tel:+917538997169">📞 Call Helpline</a>
          <a class="mobile-drawer-chip" href="mailto:svmrkl@gmail.com">✉️ Email School</a>
        </div>
      </div>

      <div class="mobile-drawer-section">
        <span class="mobile-drawer-heading">Display Theme</span>
        <button class="mobile-theme-btn" type="button" data-svm-action="toggle-theme" role="switch" aria-checked="false" aria-pressed="false">
          <span data-theme-label>🌙 Light Mode Active</span>
          <span class="mini-switch" aria-hidden="true"><span class="mini-switch-knob"></span></span>
        </button>
      </div>

      <div class="mobile-drawer-section host-only-block">
        <span class="mobile-drawer-heading">Host &amp; Developer Controls</span>
        <div class="mobile-drawer-grid">
          <button class="mobile-drawer-chip" type="button" data-svm-action="open-att">📋 Attendance Modal</button>
          <a class="mobile-drawer-chip" href="attendance.html">🗂️ Attendance Page</a>
          <button class="mobile-drawer-chip" type="button" data-svm-action="sim-scan">📷 Simulate Scan</button>
          <button class="mobile-drawer-chip" type="button" data-svm-action="reset-demo">🔄 Reset Demo</button>
          <button class="mobile-drawer-chip full" type="button" data-svm-action="lock-host">🔒 Hide Host Controls</button>
        </div>
      </div>
    `;
    document.body.appendChild(desktopMenuPanel);

    const desktopThemeBtn = desktopMenuPanel.querySelector?.('[data-svm-action="toggle-theme"]');
    desktopThemeBtn?.addEventListener('click', toggleTheme);
    applyTheme(getActiveTheme(), false);
  }

  // Portal #navLinks to <body> on mobile/tablet so sticky <header> backdrop-filter
  // can never trap or clip fixed-position drawer height on Android WebViews.
  function syncDrawerPortal() {
    if (!navLinks || !navOriginalParent) return;
    const isMobile = window.innerWidth <= 1240;
    if (isMobile) {
      if (navLinks.parentNode !== document.body) {
        document.body.appendChild(navLinks);
      }
    } else if (navLinks.parentNode !== navOriginalParent) {
      if (navOriginalNext && navOriginalNext.parentNode === navOriginalParent) {
        navOriginalParent.insertBefore(navLinks, navOriginalNext);
      } else {
        navOriginalParent.appendChild(navLinks);
      }
    }
  }

  function isAnyMenuOpen() {
    return Boolean(navLinks?.classList.contains('open') || desktopMenuPanel?.classList.contains('open'));
  }

  function setMenuState(open, restoreFocus = false) {
    if (!navLinks || !menuBtn) return;
    const isMobile = window.innerWidth <= 1240;

    if (open) {
      if (isMobile) {
        syncDrawerPortal();
        desktopMenuPanel?.classList.remove('open');
        navLinks.classList.add('open');
      } else {
        navLinks.classList.remove('open');
        desktopMenuPanel?.classList.add('open');
      }
    } else {
      navLinks.classList.remove('open');
      desktopMenuPanel?.classList.remove('open');
    }

    if (navBackdrop) navBackdrop.classList.toggle('open', open);
    menuBtn.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    window.svmSyncBodyScrollLock();

    if (open) {
      const container = isMobile ? navLinks : desktopMenuPanel;
      const firstLink = container?.querySelector?.('a');
      firstLink?.focus?.({ preventScroll: true });
    } else if (restoreFocus) {
      menuBtn.focus?.({ preventScroll: true });
    }
  }

  window.svmCloseMenu = function () {
    setMenuState(false);
  };

  if (menuBtn && navLinks) {
    syncDrawerPortal();
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.addEventListener('click', () => {
      setMenuState(!isAnyMenuOpen());
    });

    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenuState(false));
    });

    desktopMenuPanel?.querySelectorAll?.('a').forEach((link) => {
      link.addEventListener('click', () => setMenuState(false));
    });

    if (navBackdrop) {
      navBackdrop.addEventListener('click', () => setMenuState(false, true));
    }

    window.addEventListener('resize', () => {
      syncDrawerPortal();
      if (isAnyMenuOpen()) {
        setMenuState(false);
      }
    });
  }

  [navLinks, desktopMenuPanel].forEach((container) => {
    if (!container) return;
    container.querySelectorAll('a').forEach((link) => {
      const href = (link.getAttribute('href') || '').split('#')[0].toLowerCase();
      const isMatch = href === currentFile || (currentFile === '' && href === 'index.html');
      if (isMatch) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      } else {
        link.classList.remove('active');
        link.removeAttribute('aria-current');
      }
    });
  });

  /* ------------------------------------------------------------------------
     4. Smooth Multi-Page Navigation Transition
     ------------------------------------------------------------------------ */
  if (!prefersReducedMotion) {
    document.addEventListener('click', (e) => {
      const link = e.target.closest?.('a[href]');
      if (!link) return;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (link.target && link.target !== '_self') return;
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('http')) {
        return;
      }
      if (!href.endsWith('.html') && !href.includes('.html#')) return;

      e.preventDefault();
      document.body.classList.add('page-leaving');
      setTimeout(() => {
        window.location.href = href;
      }, 165);
    });
  }

  window.addEventListener('pageshow', () => {
    document.body.classList.remove('page-leaving');
  });

  /* ------------------------------------------------------------------------
     5. Notice Board Details Modal (Centralized & Easy to Update)
     ------------------------------------------------------------------------ */
  window.SVM_NOTICES = [
    {
      id: 'book-list-2026',
      date: '18 Mar 2026',
      category: 'Academics',
      title: 'Book Lists & Price for All Classes',
      summary: 'Prescribed books for course work along with MRP and discount details.',
      details:
        'Parents and students may refer to the prescribed class-wise book lists, MRP, and applicable discount information released for the academic session. For specific book-list queries, please contact the school office during working hours (8:00 AM to 12:00 NOON) or call the Admission Helpline at +91 7538-9971-69.'
    },
    {
      id: 'athletic-meet-2025',
      date: '08 Dec 2025',
      category: 'Sports & Campus Life',
      title: '44th Annual Athletic Meet',
      summary: 'Students celebrated annual sports with enthusiasm and outdoor play.',
      details:
        'Saraswati Vidya Mandir hosted its 44th Annual Athletic Meet with track events, house participation, and prize distribution ceremonies celebrating student sportsmanship and teamwork. View highlights in the Campus Life and Gallery sections.'
    },
    {
      id: 'health-session-2025',
      date: '17 Nov 2025',
      category: 'Health & Community',
      title: 'Health & Lifestyle Session',
      summary: 'Awareness program organised with Marwari Yuva Manch at school premises.',
      details:
        'An informative Health & Lifestyle awareness session was organised in collaboration with Marwari Yuva Manch at the Saraswati Vidya Mandir campus, focusing on healthy habits and student wellbeing.'
    },
    {
      id: 'ptm-2025',
      date: '11 Oct 2025',
      category: 'Parent Interaction',
      title: 'Parent-Teacher Meeting',
      summary: 'Midterm result declaration and interaction at SVM Rourkela.',
      details:
        'Midterm academic results were shared with parents along with individual faculty interaction at Saraswati Vidya Mandir, Birsa Dahar, Rourkela to support student progress.'
    }
  ];

  const noticeTriggers = document.querySelectorAll('.notice-row[data-notice-id]');
  if (noticeTriggers.length > 0) {
    let noticeModal = document.getElementById('noticeModal');
    if (!noticeModal) {
      noticeModal = document.createElement('div');
      noticeModal.id = 'noticeModal';
      noticeModal.className = 'notice-modal';
      noticeModal.setAttribute('role', 'dialog');
      noticeModal.setAttribute('aria-modal', 'true');
      noticeModal.setAttribute('aria-labelledby', 'noticeModalTitle');
      noticeModal.innerHTML = `
        <div class="notice-sheet">
          <div class="notice-sheet-head">
            <div>
              <span class="notice-badge" id="noticeModalMeta">Notice</span>
            </div>
            <button class="modal-close-btn notice-sheet-close" id="closeNoticeModal" type="button" aria-label="Close notice details">×</button>
          </div>
          <div class="notice-sheet-body">
            <h3 id="noticeModalTitle">Notice Title</h3>
            <p id="noticeModalSummary" style="font-weight:600;color:var(--ink);"></p>
            <p id="noticeModalDetails"></p>
            <div class="contact-actions" style="margin-top:18px;">
              <a class="btn sm" href="contact.html">Contact School Office ↗</a>
              <a class="btn secondary sm" href="notices.html">All Notices</a>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(noticeModal);
    }

    const closeNoticeBtn = document.getElementById('closeNoticeModal');
    const noticeMeta = document.getElementById('noticeModalMeta');
    const noticeTitle = document.getElementById('noticeModalTitle');
    const noticeSummary = document.getElementById('noticeModalSummary');
    const noticeDetails = document.getElementById('noticeModalDetails');
    let noticeCloseTimer = null;

    function openNoticeModal(noticeId) {
      const item = window.SVM_NOTICES.find((n) => n.id === noticeId);
      if (!item) return;
      clearTimeout(noticeCloseTimer);
      noticeModal.classList.remove('is-closing');
      if (noticeMeta) noticeMeta.textContent = `${item.date} · ${item.category}`;
      if (noticeTitle) noticeTitle.textContent = item.title;
      if (noticeSummary) noticeSummary.textContent = item.summary;
      if (noticeDetails) noticeDetails.textContent = item.details;
      noticeModal.classList.add('open');
      window.svmSyncBodyScrollLock();
      closeNoticeBtn?.focus({ preventScroll: true });
    }

    function closeNoticeModal() {
      if (!noticeModal.classList.contains('open') || noticeModal.classList.contains('is-closing')) return;
      if (prefersReducedMotion) {
        noticeModal.classList.remove('open');
        window.svmSyncBodyScrollLock();
        return;
      }
      noticeModal.classList.add('is-closing');
      window.svmSyncBodyScrollLock();
      noticeCloseTimer = setTimeout(() => {
        noticeModal.classList.remove('open', 'is-closing');
        window.svmSyncBodyScrollLock();
      }, 260);
    }

    noticeTriggers.forEach((row) => {
      row.addEventListener('click', () => openNoticeModal(row.dataset.noticeId));
    });
    closeNoticeBtn?.addEventListener('click', closeNoticeModal);
    noticeModal.addEventListener('click', (e) => {
      if (e.target === noticeModal) closeNoticeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && noticeModal.classList.contains('open')) {
        closeNoticeModal();
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. Varied Scroll Reveal Observer
     ------------------------------------------------------------------------ */
  const revealItems = document.querySelectorAll('.reveal');
  if (revealItems.length > 0) {
    revealItems.forEach((el) => {
      if (el.classList?.contains('about-photo') || el.classList?.contains('student-copy') || el.classList?.contains('contact-photo')) {
        el.classList.add('reveal-left');
      } else if (el.classList?.contains('about-copy') || el.classList?.contains('student-visual') || el.classList?.contains('contact-info')) {
        el.classList.add('reveal-right');
      } else if (el.classList?.contains('campus-tile') || el.classList?.contains('gallery-card')) {
        el.classList.add('reveal-zoom');
      } else if (el.classList?.contains('section-head')) {
        el.classList.add('reveal-clip');
      }
    });

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealItems.forEach((el) => el.classList.add('visible'));
    } else {
      const observer = new IntersectionObserver(
        (entries) => {
          let batchIdx = 0;
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              if (!entry.target.style?.getPropertyValue?.('--reveal-i')) {
                entry.target.style?.setProperty?.('--reveal-i', String(Math.min(batchIdx, 5)));
              }
              batchIdx++;
              entry.target.classList.add('visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
      );
      revealItems.forEach((el) => observer.observe(el));
    }
  }

  /* ------------------------------------------------------------------------
     7. Animated Counters (Genuine Numerical Facts Only)
     ------------------------------------------------------------------------ */
  const counters = document.querySelectorAll('[data-counter]');
  function runCounter(el) {
    const target = Number(el.dataset.counter);
    const suffix = el.dataset.suffix || '';
    const start = Number(el.dataset.start || 0);
    if (!Number.isFinite(target)) return;

    if (prefersReducedMotion) {
      el.textContent = `${target}${suffix}`;
      return;
    }

    const duration = 900;
    const startTime = performance.now();
    function tick(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(start + (target - start) * eased);
      el.textContent = `${value}${suffix}`;
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = `${target}${suffix}`;
      }
    }
    requestAnimationFrame(tick);
  }

  if (counters.length > 0) {
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      counters.forEach(runCounter);
    } else {
      const counterObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              runCounter(entry.target);
              counterObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.3 }
      );
      counters.forEach((el) => counterObserver.observe(el));
    }
  }

  /* ------------------------------------------------------------------------
     8. Scroll Progress Bar, Header Elevation & Back to Top Button
     ------------------------------------------------------------------------ */
  const headerEl = document.querySelector?.('header');
  let scrollProgress = document.getElementById('scrollProgress');
  if (headerEl && !scrollProgress) {
    scrollProgress = document.createElement('div');
    scrollProgress.id = 'scrollProgress';
    scrollProgress.className = 'scroll-progress';
    scrollProgress.setAttribute('aria-hidden', 'true');
    headerEl.appendChild(scrollProgress);
  }

  const toTop = document.getElementById('toTop');
  let scrollTicking = false;
  function updateScrollUI() {
    scrollTicking = false;
    const y = window.scrollY || 0;
    if (headerEl) headerEl.classList.toggle('scrolled', y > 16);
    if (toTop) toTop.classList.toggle('show', y > 420);
    if (scrollProgress && document.documentElement) {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (y / docHeight) * 100)) : 0;
      scrollProgress.style.width = `${pct.toFixed(2)}%`;
    }
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(updateScrollUI);
      }
    },
    { passive: true }
  );
  updateScrollUI();

  if (toTop) {
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  }

  /* ------------------------------------------------------------------------
     9. Global Escape Key for Mobile Menu
     ------------------------------------------------------------------------ */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isAnyMenuOpen()) {
      setMenuState(false, true);
    }
  });

  /* ------------------------------------------------------------------------
     10. Contact Page Utilities (Copy Address & Mailto Inquiry Composer)
     ------------------------------------------------------------------------ */
  const copyAddressBtn = document.getElementById('copyAddressBtn');
  if (copyAddressBtn) {
    copyAddressBtn.addEventListener('click', async () => {
      const addressText = 'Saraswati Vidya Mandir, Birsa Dahar, Rourkela - 769012, Odisha';
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(addressText);
        }
        window.svmShowToast('School address copied to clipboard');
      } catch (_) {
        window.svmShowToast(addressText);
      }
    });
  }

  const inquiryForm = document.getElementById('inquiryForm');
  const formStatus = document.getElementById('formStatus');
  if (inquiryForm && formStatus) {
    inquiryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('inqName')?.value.trim() || '';
      const phone = document.getElementById('inqPhone')?.value.trim() || '';
      const topic = document.getElementById('inqTopic')?.value.trim() || 'General Enquiry';
      const message = document.getElementById('inqMessage')?.value.trim() || '';

      if (!name || !message) {
        formStatus.textContent = 'Please enter your name and message before continuing.';
        return;
      }

      const subject = encodeURIComponent(`[SVM Website] ${topic} — ${name}`);
      const body = encodeURIComponent(
        `Name: ${name}\nContact Number: ${phone || 'Not provided'}\nTopic: ${topic}\n\nMessage:\n${message}`
      );
      formStatus.textContent = 'Opening your email app addressed to svmrkl@gmail.com...';
      window.svmShowToast('Drafting email to svmrkl@gmail.com');
      window.location.href = `mailto:svmrkl@gmail.com?subject=${subject}&body=${body}`;
    });
  }
})();
