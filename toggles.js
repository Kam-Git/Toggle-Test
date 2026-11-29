/**
 * Modern Checkbox Pro - Toggle Transformation Script
 * Converts form checkboxes to beautiful toggle switches
 * Supports: Fortune, Cornerstone, Catalyst themes
 * 
 * Original controls remain interactive; CSS reads their native state directly.
 * No proxy controls, synthetic clicks, polling, or animation.
 */

(function() {
  'use strict';

  // ============================================================================
  // TOGGLE STYLES
  // ============================================================================

  function injectToggleStyles() {
    const styleId = 'modern-checkbox-toggle-styles';
    if (document.getElementById(styleId)) return;

    const css = `
      input[type="checkbox"].fd-toggle-control,
      button[role="checkbox"].fd-toggle-control {
        appearance: none !important;
        -webkit-appearance: none !important;
        display: inline-block !important;
        position: relative !important;
        left: auto !important;
        top: auto !important;
        clip: auto !important;
        clip-path: none !important;
        opacity: 1 !important;
        visibility: visible !important;
        overflow: hidden !important;
        width: var(--fd-toggle-width, 44px) !important;
        min-width: var(--fd-toggle-width, 44px) !important;
        height: max(24px, var(--fd-toggle-height, 24px)) !important;
        min-height: 24px !important;
        padding: 0 !important;
        margin: 4px 10px 4px 4px !important;
        vertical-align: middle;
        box-sizing: border-box !important;
        border: 1px solid #595959 !important;
        border-radius: var(--fd-toggle-radius, 12px) !important;
        background-color: var(--fd-toggle-unchecked, #767676) !important;
        background-image: radial-gradient(circle closest-side, var(--fd-toggle-thumb-color, #fff) 95%, transparent 100%) !important;
        background-size: var(--fd-toggle-thumb-size, 18px) var(--fd-toggle-thumb-size, 18px) !important;
        background-repeat: no-repeat !important;
        background-position: left 2px center !important;
        box-shadow: none !important;
        transition: none !important;
        cursor: pointer;
      }
      input[type="checkbox"].fd-toggle-control:checked,
      button[role="checkbox"].fd-toggle-control[aria-checked="true"] {
        background-color: var(--fd-toggle-checked, #287d2c) !important;
        background-position: right 2px center !important;
      }
      input[type="checkbox"].fd-toggle-control:indeterminate,
      button[role="checkbox"].fd-toggle-control[aria-checked="mixed"] {
        background-position: center !important;
        background-image: linear-gradient(var(--fd-toggle-thumb-color, #fff), var(--fd-toggle-thumb-color, #fff)) !important;
        background-size: 14px 3px !important;
      }
      .fd-toggle-control:focus-visible {
        outline: 3px solid #005fcc !important;
        outline-offset: 3px !important;
      }
      /* The theme focuses the old checkbox label too, even when it is empty.
         Keep focus on the now-visible native control, not that zero-height box. */
      input[type="checkbox"].fd-toggle-control:focus + label.form-label {
        outline: none !important;
        box-shadow: none !important;
      }
      input[type="checkbox"].fd-toggle-control:disabled,
      button[role="checkbox"].fd-toggle-control:disabled,
      button[role="checkbox"].fd-toggle-control[aria-disabled="true"] {
        cursor: not-allowed;
        opacity: 0.6 !important;
      }
      /* Keep theme content accessible but suppress its old artwork. */
      button.fd-toggle-control > * {
        position: absolute !important;
        width: 1px !important;
        height: 1px !important;
        overflow: hidden !important;
        clip-path: inset(50%) !important;
      }
      .fd-toggle-control::before, .fd-toggle-control::after,
      input.fd-toggle-control + label::before,
      input.fd-toggle-control + label::after { content: none !important; }
      @media (forced-colors: active) {
        input[type="checkbox"].fd-toggle-control,
        button[role="checkbox"].fd-toggle-control,
        input[type="checkbox"].fd-toggle-control:checked,
        button[role="checkbox"].fd-toggle-control[aria-checked="true"] {
          forced-color-adjust: none;
          border-color: ButtonText !important;
          background-color: Canvas !important;
          --fd-toggle-thumb-color: ButtonText;
        }
        .fd-toggle-control:focus-visible { outline-color: Highlight !important; }
      }
`;

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = css;
    document.head.appendChild(style);
  }

  function getScriptInfo() {
    let script = document.currentScript;
    if (!script) {
      script = document.querySelector('script[src*="/toggles.js"]') ||
               document.querySelector('script[src*="/main.js"]');
    }

    if (!script || !script.src) {
      return { origin: '', storeHash: '' };
    }

    try {
      const url = new URL(script.src);
      return {
        origin: url.origin,
        storeHash: url.searchParams.get('store') || ''
      };
    } catch (err) {
      return { origin: '', storeHash: '' };
    }
  }

  async function fetchConfig() {
    const { origin, storeHash } = getScriptInfo();
    if (!origin || !storeHash) return { enabled: true };

    try {
      const res = await fetch(`${origin}/api/config?store=${storeHash}`);
      if (!res.ok) return { enabled: true };
      const data = await res.json();
      return { enabled: true, ...data };
    } catch (err) {
      return { enabled: true };
    }
  }

  function applyToggleStyling(styling) {
    if (!styling) return;

    const root = document.documentElement;
    const shape = styling.toggleShape === 'square' ? 'square' : 'rounded';
    const size = styling.toggleSize || 'medium';

    const sizeVars = (() => {
      if (size === 'small') return { width: '36px', height: '20px', thumb: '14px' };
      if (size === 'large') return { width: '52px', height: '28px', thumb: '22px' };
      return { width: '44px', height: '24px', thumb: '18px' };
    })();

    root.style.setProperty('--fd-toggle-unchecked', styling.toggleColorUnchecked || '#767676');
    root.style.setProperty('--fd-toggle-checked', styling.toggleColorChecked || '#287d2c');
    root.style.setProperty('--fd-toggle-thumb-color', styling.toggleColorThumb || '#ffffff');
    root.style.setProperty('--fd-toggle-radius', shape === 'square' ? '0px' : '12px');
    root.style.setProperty('--fd-toggle-thumb-radius', shape === 'square' ? '0px' : '50%');
    root.style.setProperty('--fd-toggle-width', sizeVars.width);
    root.style.setProperty('--fd-toggle-height', sizeVars.height);
    root.style.setProperty('--fd-toggle-thumb-size', sizeVars.thumb);
  }

  // ============================================================================
  // FORTUNE/CORNERSTONE CHECKBOXES
  // ============================================================================

  let labelSequence = 0;

  function enhanceControl(control) {
    // Some Stencil modifiers have an empty associated label and a separate
    // visible heading. Connect that heading without replacing existing names.
    if (control.matches('input[type="checkbox"]') &&
        !control.getAttribute('aria-label')?.trim() &&
        !control.getAttribute('aria-labelledby')?.trim() &&
        !Array.from(control.labels || []).some(label => label.textContent.trim())) {
      const heading = control.closest('.form-field')?.querySelector(':scope > .form-label');
      if (heading?.textContent.trim()) {
        if (!heading.id) {
          let id;
          do { id = `fd-toggle-label-${++labelSequence}`; } while (document.getElementById(id));
          heading.id = id;
        }
        control.setAttribute('aria-labelledby', heading.id);
      }
    }
    // Preserve framework-owned nodes, names, form values and event handlers.
    control.classList.add('fd-toggle-control');
    control.dataset.fdToggleApplied = 'true';
  }

  function processFortuneCheckboxes() {
    document.querySelectorAll('.form-field input[type="checkbox"]:not(.fd-toggle-checkbox)').forEach(checkbox => {
      // Catalyst may also render a hidden form input for its button.
      if (checkbox.closest('button') || checkbox.closest('.form-field')?.querySelector('button[role="checkbox"]')) return;
      enhanceControl(checkbox);
    });
  }

  function transformCatalystCheckbox(button) {
    enhanceControl(button);
  }

  function processCatalystCheckboxes() {
    // Catalyst uses button[role="checkbox"] not input[type="checkbox"]
    const buttons = document.querySelectorAll('button[role="checkbox"]');
    let count = 0;

    console.log(`🔍 Catalyst scan: Found ${buttons.length} button[role="checkbox"] elements`);

    buttons.forEach((button, index) => {
      // Skip if already processed
      if (button.dataset.fdToggleApplied === 'true') return;
      
      // FILTER: Multiple ways to identify form checkboxes vs non-form buttons
      const isInsideForm = button.closest('form') || button.closest('[class*="form"]') || 
                          button.closest('[data-test*="form"]') || button.closest('[class*="option"]');
      
      const isCompareButton = button.closest('[class*="compare"]') || 
                             button.closest('[class*="wishlist"]') ||
                             button.getAttribute('aria-label')?.toLowerCase().includes('compare') ||
                             button.getAttribute('aria-label')?.toLowerCase().includes('wishlist') ||
                             button.getAttribute('data-test')?.toLowerCase().includes('compare');
      
      // Only transform if it's inside a form AND not a comparison/wishlist button
      if (isInsideForm && !isCompareButton) {
        console.log(`  [${index}] Processing: ${button.getAttribute('aria-label') || 'unnamed'}`);
        transformCatalystCheckbox(button, index);
        count++;
      } else if (!isInsideForm) {
        console.log(`  [${index}] ⏭️  Skipped (not in form): ${button.getAttribute('aria-label') || 'unnamed'}`);
      } else if (isCompareButton) {
        console.log(`  [${index}] ⏭️  Skipped (compare/wishlist): ${button.getAttribute('aria-label') || 'unnamed'}`);
      }
    });

    console.log(`🔧 Processed ${count} Catalyst checkboxes (button[role="checkbox"])`);
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  function init() {
    console.log('📝 Modern Checkbox Pro - Toggles script loading...');
    
    // Wait for DOM
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', run);
    } else {
      run();
    }
  }

  async function run() {
    const config = await fetchConfig();
    if (config?.enabled === false) {
      console.log('🛑 Modern Checkbox Pro disabled by admin setting (toggles.js)');
      return;
    }

    // Inject styles
    injectToggleStyles();

    if (config?.styling) {
      applyToggleStyling(config.styling);
    }

    // DIAGNOSTIC: Log what we found on the page
    console.log('📊 Storefront Analysis:');
    console.log('  - Fortune/Cornerstone form-fields:', document.querySelectorAll('.form-field').length);
    console.log('  - Catalyst button[role="checkbox"]:', document.querySelectorAll('button[role="checkbox"]').length);
    console.log('  - Total forms:', document.querySelectorAll('form').length);
    console.log('  - Document readyState:', document.readyState);

    // Process all checkboxes
    processFortuneCheckboxes();
    processCatalystCheckboxes();

    // Watch for dynamically added checkboxes
    let debounceTimer = null;
    const observer = new MutationObserver((mutations) => {
      let hasModalContext = false;
      const isCartPage = /cart\.php/i.test(window.location.pathname || '');
      const hasNewCheckboxes = mutations.some(mutation =>
        Array.from(mutation.addedNodes).some(node => {
          if (node.nodeType !== 1) return false;

          if (
            node.matches?.('.modal, .modal-content, .cart-modal, [data-reveal], [id*="modal"]') ||
            node.querySelector?.('.modal, .modal-content, .cart-modal, [data-reveal], [id*="modal"]')
          ) {
            hasModalContext = true;
          }

          return (
            node.matches?.('.form-field') ||
            node.querySelector?.('.form-field') ||
            (node.matches?.('input[type="checkbox"]') && node.dataset.fdToggleApplied !== 'true') ||
            (node.matches?.('button[role="checkbox"]') && node.dataset.fdToggleApplied !== 'true') ||
            node.querySelector?.('button[role="checkbox"]:not([data-fd-toggle-applied="true"])')
          );
        })
      );

      if (hasNewCheckboxes && isCartPage) {
        hasModalContext = true;
      }

      if (hasNewCheckboxes) {
        console.log('🔍 New checkboxes detected');
        
        // Clear any pending timer
        if (debounceTimer) {
          clearTimeout(debounceTimer);
        }
        
        // Debounce: keep PDP fast; allow extra time only in modal/cart contexts
        const debounceMs = hasModalContext ? 280 : 90;
        debounceTimer = setTimeout(() => {
          console.log(`🔄 Processing toggles after debounce (${debounceMs}ms)...`);
          processFortuneCheckboxes();
          processCatalystCheckboxes();
          
          // Notify mappings.js to reapply mappings for new checkboxes
          if (window.FD_REAPPLY_MAPPINGS) {
            console.log('📌 Triggering mappings reapplication...');
            window.FD_REAPPLY_MAPPINGS({
              deferMs: hasModalContext ? 350 : 0,
              reason: hasModalContext ? 'modal' : 'page'
            });
          }
          debounceTimer = null;
        }, debounceMs);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    console.log('✅ Modern Checkbox Pro - Toggles initialized');
  }

  // Start
  init();

})();
