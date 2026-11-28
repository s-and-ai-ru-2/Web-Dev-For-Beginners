/**
 * Browser Extension Starter Script - Popup Initialization
 * Lesson: 5-browser-extension/1-about-browsers
 * Provides idempotent initialization and cleanup to ensure no duplicate DOM nodes,
 * event listeners, or timers on repeated invocations.
 */

(function () {
  'use strict';

  // Global state guards
  window.__popupState = window.__popupState || {
    initialized: false,
    timer: null,
    listenerAttached: false
  };

  function initPopup() {
    const img = document.querySelector('img');
    if (!img) return;

    // Reset previous listeners/timers to ensure idempotency
    cleanupPopup();

    // Idempotent DOM node: ensure hint is created at most once
    let statusBadge = document.getElementById('extension-status-badge');
    if (!statusBadge) {
      statusBadge = document.createElement('span');
      statusBadge.id = 'extension-status-badge';
      statusBadge.className = 'status-badge';
      statusBadge.textContent = 'Active';
      statusBadge.setAttribute('role', 'status');
      img.insertAdjacentElement('afterend', statusBadge);
    }

    // Attach single click listener to img
    const onImgClick = function () {
      const current = parseInt(img.dataset.clickCount || '0', 10);
      img.dataset.clickCount = String(current + 1);
    };
    img._boundClickHandler = onImgClick;
    img.addEventListener('click', onImgClick);
    window.__popupState.listenerAttached = true;

    // Safe managed timer
    window.__popupState.timer = setInterval(function () {
      // heartbeat check
    }, 30000);

    window.__popupState.initialized = true;
  }

  function cleanupPopup() {
    const img = document.querySelector('img');
    if (img && img._boundClickHandler) {
      img.removeEventListener('click', img._boundClickHandler);
      delete img._boundClickHandler;
      window.__popupState.listenerAttached = false;
    }

    if (window.__popupState.timer) {
      clearInterval(window.__popupState.timer);
      window.__popupState.timer = null;
    }

    window.__popupState.initialized = false;
  }

  // Expose for lifecycle tests and host embedding
  window.initPopup = initPopup;
  window.cleanupPopup = cleanupPopup;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPopup, { once: true });
  } else {
    initPopup();
  }
})();
