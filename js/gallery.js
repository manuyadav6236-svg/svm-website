/* ==========================================================================
   Saraswati Vidya Mandir — Gallery & Redesigned Lightbox Controller
   Supports filtering, prev/next, keyboard arrows, swipe, captions, animations.
   ========================================================================== */

(function () {
  'use strict';

  function ensureLightboxDOM() {
    let lb = document.getElementById('lightbox');
    if (lb) return lb;

    lb = document.createElement('div');
    lb.id = 'lightbox';
    lb.className = 'lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Image preview');
    lb.innerHTML = `
      <div class="lightbox-dialog">
        <button class="modal-close-btn lightbox-close" id="closeLightbox" type="button" aria-label="Close gallery preview">×</button>
        <div class="lightbox-stage">
          <button class="lightbox-nav lightbox-prev" id="lightboxPrev" type="button" aria-label="Previous image">‹</button>
          <img id="lightboxImg" src="" alt="Expanded school photograph">
          <button class="lightbox-nav lightbox-next" id="lightboxNext" type="button" aria-label="Next image">›</button>
        </div>
        <div class="lightbox-bar">
          <div class="lightbox-caption">
            <b id="lightboxTitle">School Moment</b>
            <small id="lightboxSub">Saraswati Vidya Mandir, Rourkela</small>
          </div>
          <span class="lightbox-count" id="lightboxCount">1 / 1</span>
        </div>
      </div>
    `;
    document.body.appendChild(lb);
    return lb;
  }

  const triggerSelector = '.gallery-card[data-img], .campus-tile[data-img], [data-lightbox-img]';
  const triggers = Array.from(document.querySelectorAll(triggerSelector));
  if (triggers.length === 0) return;

  const lightbox = ensureLightboxDOM();
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxSub = document.getElementById('lightboxSub');
  const lightboxCount = document.getElementById('lightboxCount');
  const closeBtn = document.getElementById('closeLightbox');
  const prevBtn = document.getElementById('lightboxPrev');
  const nextBtn = document.getElementById('lightboxNext');

  let activeList = [];
  let currentIndex = 0;
  let closeTimer = null;

  function getVisibleItems() {
    const galleryCards = Array.from(document.querySelectorAll('.gallery-card[data-img]')).filter(
      (el) => !el.classList.contains('is-hidden')
    );
    return galleryCards.length > 0 ? galleryCards : triggers;
  }

  function extractItemMeta(el) {
    const imgEl = el.querySelector('img');
    const titleEl = el.querySelector('b');
    const subEl = el.querySelector('small');
    const src = el.dataset.img || el.dataset.lightboxImg || imgEl?.getAttribute('src') || '';
    const alt = imgEl?.getAttribute('alt') || el.dataset.title || 'School photograph';

    let title = el.dataset.title || '';
    if (!title && titleEl) {
      const clone = titleEl.cloneNode(true);
      clone.querySelectorAll('small').forEach((s) => s.remove());
      title = clone.textContent.trim();
    }
    const sub = el.dataset.sub || subEl?.textContent.trim() || 'Saraswati Vidya Mandir, Rourkela';
    return { src, alt, title: title || 'School Moment', sub };
  }

  function renderSlide(index, animateSwitch = true) {
    if (activeList.length === 0) return;
    currentIndex = (index + activeList.length) % activeList.length;
    const item = extractItemMeta(activeList[currentIndex]);

    if (animateSwitch) {
      lightboxImg.classList.remove('is-switching');
      void lightboxImg.offsetWidth;
      lightboxImg.classList.add('is-switching');
    }

    lightboxImg.src = item.src;
    lightboxImg.alt = item.alt;
    if (lightboxTitle) lightboxTitle.textContent = item.title;
    if (lightboxSub) lightboxSub.textContent = item.sub;
    if (lightboxCount) lightboxCount.textContent = `${currentIndex + 1} / ${activeList.length}`;

    const showNav = activeList.length > 1;
    if (prevBtn) prevBtn.style.display = showNav ? 'grid' : 'none';
    if (nextBtn) nextBtn.style.display = showNav ? 'grid' : 'none';
  }

  function openLightboxForElement(el) {
    clearTimeout(closeTimer);
    lightbox.classList.remove('is-closing');

    if (el.classList.contains('gallery-card')) {
      activeList = getVisibleItems();
    } else {
      const groupSelector = el.classList.contains('campus-tile') ? '.campus-tile[data-img]' : triggerSelector;
      activeList = Array.from(document.querySelectorAll(groupSelector));
    }

    const idx = activeList.indexOf(el);
    renderSlide(idx >= 0 ? idx : 0, false);

    lightbox.classList.add('open');
    if (window.svmSyncBodyScrollLock) window.svmSyncBodyScrollLock();
    closeBtn?.focus({ preventScroll: true });
  }

  function closeLightbox() {
    if (!lightbox.classList.contains('open') || lightbox.classList.contains('is-closing')) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      lightbox.classList.remove('open');
      lightboxImg.src = '';
      if (window.svmSyncBodyScrollLock) window.svmSyncBodyScrollLock();
      return;
    }

    lightbox.classList.add('is-closing');
    if (window.svmSyncBodyScrollLock) window.svmSyncBodyScrollLock();
    closeTimer = setTimeout(() => {
      lightbox.classList.remove('open', 'is-closing');
      lightboxImg.src = '';
      if (window.svmSyncBodyScrollLock) window.svmSyncBodyScrollLock();
    }, 260);
  }

  triggers.forEach((el) => {
    el.addEventListener('click', () => openLightboxForElement(el));
    if (el.tagName !== 'BUTTON' && el.tagName !== 'A') {
      el.setAttribute('tabindex', '0');
      el.setAttribute('role', 'button');
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightboxForElement(el);
        }
      });
    }
  });

  if (prevBtn) {
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      renderSlide(currentIndex - 1);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      renderSlide(currentIndex + 1);
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', closeLightbox);
  }

  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') renderSlide(currentIndex - 1);
    if (e.key === 'ArrowRight') renderSlide(currentIndex + 1);
  });

  // Mobile touch swipe navigation inside lightbox
  let touchStartX = 0;
  lightbox.addEventListener(
    'touchstart',
    (e) => {
      if (e.changedTouches.length > 0) {
        touchStartX = e.changedTouches[0].clientX;
      }
    },
    { passive: true }
  );

  lightbox.addEventListener(
    'touchend',
    (e) => {
      if (!lightbox.classList.contains('open') || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 48) {
        renderSlide(dx < 0 ? currentIndex + 1 : currentIndex - 1);
      }
    },
    { passive: true }
  );

  // Gallery category filter buttons (on gallery.html)
  const filterBtns = document.querySelectorAll('.filter-btn[data-filter]');
  if (filterBtns.length > 0) {
    const galleryCards = Array.from(document.querySelectorAll('.gallery-card[data-category]'));
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const category = btn.dataset.filter;
        filterBtns.forEach((b) => b.classList.toggle('active', b === btn));
        galleryCards.forEach((card) => {
          const match = category === 'all' || card.dataset.category === category;
          card.classList.toggle('is-hidden', !match);
        });
      });
    });
  }

  // Preserve View School Moments helper when present on a page
  const viewMomentsBtn = document.getElementById('viewMomentsBtn');
  if (viewMomentsBtn) {
    viewMomentsBtn.addEventListener('click', () => {
      const target = document.querySelector('.gallery-card[data-img]') || triggers[0];
      if (target) {
        openLightboxForElement(target);
      }
    });
  }

  window.closeGalleryLightbox = closeLightbox;
})();
