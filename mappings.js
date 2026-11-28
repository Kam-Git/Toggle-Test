/**
 * Modern Checkbox Pro - Field Mapping Script
 * Shows/hides fields based on checkbox state
 * Supports: Fortune, Cornerstone, Catalyst themes
 * 
 * ARCHITECTURE: React to checkbox change events only
 * - Bind once per checkbox using idempotent guards
 * - Listen to checkbox.change event (NATIVE EVENT from toggle or direct change)
 * - NO polling, NO MutationObserver for reapplying bindings
 * - Mapping is applied at script load; dynamic options will trigger MutationObserver once
 * @version 2.0.0 (FIXED)
 */

(function() {
  'use strict';

  let currentConfig = {
    enabled: true,
    // Selectors for finding option containers across all storefront types
    defaultScopeSelector: `.productView-options, .productOptions, [data-test="product-options"], [data-test="product-options-wrapper"], [class*="options"], [class*="form"], form.product-form, .product-options-container, #CartEditProductFieldsForm, #modal-content, .modal-content`,
    mappings: []
  };

  // ============================================================================
  // HELPER FUNCTIONS
  // ============================================================================

  function normalizeText(value) {
    return (value || '').toString().trim().toLowerCase();
  }

  function labelMatches(candidate, target, matchType) {
    if (!candidate || !target) return false;
    const a = normalizeText(candidate);
    const b = normalizeText(target);
    if (matchType === 'exact') return a === b;
    return a.includes(b);
  }

  function getCheckboxChecked(checkbox) {
    if (!checkbox) return false;
    // ALWAYS read from checkbox.checked property
    // This works for both regular checkboxes and those wrapped by toggle UI
    return checkbox.matches('button[role="checkbox"]')
      ? checkbox.getAttribute('aria-checked') === 'true'
      : Boolean(checkbox.checked);
  }

  function setFieldVisibility(target, visible) {
    if (!target) {
      console.log('❌ setFieldVisibility: target is null or undefined');
      return;
    }

    // Try to find the most appropriate container to hide
    let elementToHide = null;

    // Strategy 0: Date picker wrappers (DeliverDate / flatpickr) first
    if (
      target.classList?.contains('flatpickr-input') ||
      target.closest?.('.fd-date-picker-wrapper') ||
      target.closest?.('[data-product-attribute="date"]')
    ) {
      elementToHide =
        target.closest('.fd-date-picker-wrapper') ||
        target.closest('[data-product-attribute="date"]');
    }
    
    // Strategy 1: Look for form-field container
    if (!elementToHide) {
      elementToHide = target.closest('.form-field');
    }
    
    // Strategy 2: If no form-field, look for form-group
    if (!elementToHide) {
      elementToHide = target.closest('.form-group');
    }
    
    // Strategy 3: If no form container, look for any labeled container nearby
    if (!elementToHide) {
      const label = target.closest('label') || target.previousElementSibling;
      if (label?.tagName === 'LABEL') {
        elementToHide = label.closest('div') || label.parentElement;
      }
    }
    
    // Strategy 4: Last resort - use the target's parent
    if (!elementToHide) {
      elementToHide = target.parentElement;
    }

    if (!elementToHide) {
      console.warn('❌ setFieldVisibility: Could not find element to hide');
      return;
    }

    // Store original display so we can restore it
    if (elementToHide.dataset.fdOriginalDisplay === undefined) {
      const computedDisplay = window.getComputedStyle(elementToHide).display;
      elementToHide.dataset.fdOriginalDisplay = computedDisplay || '';
    }
    
    const newDisplay = visible ? elementToHide.dataset.fdOriginalDisplay : 'none';
    elementToHide.style.display = newDisplay;

    // If DeliverDate hasn't transformed selects yet, ensure native BC date selects remain visible
    if (visible && elementToHide.matches?.('[data-product-attribute="date"]')) {
      const nativeDateSelects = elementToHide.querySelectorAll('select.form-select-date, select[name^="attribute["]');
      nativeDateSelects.forEach((select) => {
        if (select.style.display === 'none') {
          select.style.display = '';
        }
      });
    }
    
    console.log(`📺 setFieldVisibility: target visibility set to ${visible ? 'VISIBLE' : 'HIDDEN'} (display: ${newDisplay})`);
  }

  function getScriptInfo() {
    let script = document.currentScript;
    if (!script) {
      script = document.querySelector('script[src*="/toggles.js"]') || 
               document.querySelector('script[src*="/mappings.js"]');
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

  // ============================================================================
  // CONFIG LOADING
  // ============================================================================

  async function fetchConfig() {
    const { origin, storeHash } = getScriptInfo();
    if (!origin || !storeHash) {
      console.log('📝 No store config found, using defaults');
      return currentConfig;
    }

    try {
      const response = await fetch(`${origin}/api/config?store=${encodeURIComponent(storeHash)}`);
      if (!response.ok) return currentConfig;

      const data = await response.json();
      return {
        ...currentConfig,
        ...data,
        mappings: Array.isArray(data?.mappings) ? data.mappings : []
      };
    } catch (err) {
      console.warn('⚠️  Could not fetch config:', err.message);
      return currentConfig;
    }
  }

  // ============================================================================
  // FIELD FINDING LOGIC
  // ============================================================================

  function findFieldByLabel(scope, labelText) {
    if (!labelText) return null;

    const normalizedTarget = normalizeText(labelText);
    
    // Search for form-field containers with matching form-field-title
    const formFields = Array.from(scope.querySelectorAll('.form-field'));
    
    for (const formField of formFields) {
      const titleEl = formField.querySelector('.form-field-title');
      if (!titleEl) continue;
      
      const titleContent = normalizeText(titleEl.textContent);
      
      // Check if this form-field's title matches our target label
      if (titleContent.includes(normalizedTarget) || normalizedTarget.includes(titleContent)) {
        // Return the form-field container itself, not just the input
        let textarea = formField.querySelector('textarea');
        if (textarea) return textarea;
        
        // If no textarea, try input (but skip checkboxes, radios, and hidden inputs)
        let input = formField.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"])');
        if (input) return input;
        
        // If this form-field only has checkboxes/radios/hidden inputs, skip it and continue searching
      }
    }

    // Fallback: search for label elements with "for" attribute
    const labelCandidates = Array.from(scope.querySelectorAll('label, .form-label'));
    for (const labelElement of labelCandidates) {
      const labelContent = normalizeText(labelElement.textContent);

      if (!labelContent.includes(normalizedTarget) && !normalizedTarget.includes(labelContent)) {
        continue;
      }

      // Check for "for" attribute (Cornerstone/Catalyst)
      if (labelElement.tagName === 'LABEL' && labelElement.getAttribute('for')) {
        const input = scope.querySelector(`#${labelElement.getAttribute('for')}`);
        if (input && (input.tagName === 'INPUT' || input.tagName === 'TEXTAREA')) {
          // Skip if it's a checkbox, radio, or hidden input
          if (input.tagName === 'TEXTAREA' || (input.type !== 'checkbox' && input.type !== 'radio' && input.type !== 'hidden')) {
            return input;
          }
        }
      }

      // Search inside label - TEXTAREA first, then INPUT
      let textarea = labelElement.querySelector('textarea');
      if (textarea) return textarea;
      let input = labelElement.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"])');
      if (input) return input;

      // Search siblings - TEXTAREA first, then INPUT
      let current = labelElement.nextElementSibling;
      let depth = 0;
      while (current && depth < 5) {
        textarea = current.querySelector('textarea');
        if (textarea) return textarea;
        if (current.tagName === 'TEXTAREA') return current;
        input = current.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"])');
        if (input) return input;
        if (current.tagName === 'INPUT' && current.type !== 'checkbox' && current.type !== 'radio' && current.type !== 'hidden') return current;
        current = current.nextElementSibling;
        depth++;
      }
    }

    // Additional fallback: search entire scope for matching aria-label attributes
    const ariaLabelElements = Array.from(scope.querySelectorAll('[aria-label]'));
    for (const el of ariaLabelElements) {
      const ariaText = normalizeText(el.getAttribute('aria-label'));
      if (ariaText.includes(normalizedTarget) || normalizedTarget.includes(ariaText)) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          if (el.type !== 'checkbox' && el.type !== 'radio' && el.type !== 'hidden') {
            return el;
          }
        }
      }
    }

    console.log(`  [findFieldByLabel] Could not find field with label: "${labelText}" in scope`);
    return null;
  }

  function findCheckboxByLabel(scope, label, matchType) {
    // Resolve the original Catalyst control, without a proxy input.
    for (const button of scope.querySelectorAll('button[role="checkbox"]')) {
      const labelledBy = (button.getAttribute('aria-labelledby') || '').split(/\s+/)
        .map(id => document.getElementById(id)?.textContent || '').join(' ').trim();
      const text = labelledBy || button.getAttribute('aria-label') ||
        Array.from(button.labels || []).map(el => el.textContent).join(' ') ||
        button.closest('.form-field')?.querySelector('.form-field-title, .form-label')?.textContent || button.textContent;
      if (labelMatches(text.trim(), label, matchType)) return button;
    }

    // Debug: Log search target
    console.log(`🔍 Looking for checkbox with label: "${label}" (matchType: ${matchType})`);

    // First, search in .form-field containers (Fortune/Cornerstone)
    const allFields = Array.from(scope.querySelectorAll('.form-field'));
    
    // Try to find in form-fields first
    for (const field of allFields) {
      // Try form-label first (Cornerstone)
      let labelElement = field.querySelector('.form-label');
      if (labelElement) {
        const text = labelElement.textContent.trim().replace(/:/g, '');
        if (labelMatches(text, label, matchType)) {
          const checkbox = field.querySelector('input[type="checkbox"]');
          if (checkbox) return checkbox;
        }
      }

      // Try form-field-title (Fortune/Catalyst)
      labelElement = field.querySelector('.form-field-title');
      if (labelElement) {
        const text = labelElement.textContent.trim();
        if (labelMatches(text, label, matchType)) {
          // First try to find regular hidden checkbox
          let checkbox = field.querySelector('input[type="checkbox"]:not(.fd-toggle-checkbox)');
          if (checkbox) return checkbox;
          
          // If not found, try to find the fd-toggle-checkbox we created
          checkbox = field.querySelector('input[type="checkbox"].fd-toggle-checkbox');
          if (checkbox) return checkbox;
        }
      }
    }

    // Also search for hidden checkboxes created by toggles.js for Catalyst
    const hiddenCheckboxes = Array.from(scope.querySelectorAll('input[type="checkbox"].fd-toggle-checkbox'));
    console.log(`📋 Found ${hiddenCheckboxes.length} fd-toggle-checkbox elements`);
    
    hiddenCheckboxes.forEach((checkbox, idx) => {
      console.log(`\n  [Checkbox ${idx}] id="${checkbox.id}", class="${checkbox.className}"`);
      console.log(`    Parent element: <${checkbox.parentElement?.tagName}>`);
      console.log(`    Previous sibling: <${checkbox.previousElementSibling?.tagName}> "${checkbox.previousElementSibling?.textContent?.trim()?.substring(0, 50)}"`);
      
      // Try to find the label that triggered the checkbox creation
      let labelText = null;
      
      // First, try label[for] relationship
      let label_elem = scope.querySelector(`label[for="${checkbox.id}"]`);
      if (label_elem) {
        labelText = label_elem.textContent.trim();
        console.log(`    ✓ Found label via for="${checkbox.id}": "${labelText}"`);
      } else {
        console.log(`    ✗ No label[for="${checkbox.id}"]`);
      }
      
      // If not found, look for a label that precedes the checkbox (common on Catalyst)
      if (!labelText && checkbox.previousElementSibling?.tagName === 'LABEL') {
        labelText = checkbox.previousElementSibling.textContent.trim();
        console.log(`    ✓ Found label as previous sibling: "${labelText}"`);
      }
      
      // NEW FOR CATALYST: If checkbox parent is a label (fd-toggle), look for text AFTER the label
      if (!labelText && checkbox.parentElement?.tagName === 'LABEL' && checkbox.parentElement?.classList.contains('fd-toggle')) {
        const parentLabel = checkbox.parentElement;
        const nextSibling = parentLabel.nextElementSibling;
        console.log(`    [Catalyst Debug] Parent is fd-toggle, nextElementSibling type: ${nextSibling?.tagName || 'null'}, text: "${nextSibling?.textContent?.trim() || 'EMPTY'}"`);
        
        // Walk further down the sibling chain looking for text
        let sibling = nextSibling;
        let walkCount = 0;
        while (sibling && !labelText && walkCount < 5) {
          console.log(`      [Walk ${walkCount}] type: ${sibling.tagName}, text: "${sibling.textContent?.trim() || 'EMPTY'}", has children: ${sibling.children?.length > 0}`);
          
          // Check if this sibling or its children have text
          if (sibling.textContent?.trim() && sibling.textContent.trim().length > 0) {
            labelText = sibling.textContent.trim();
            console.log(`      ✓ Found text at walk level ${walkCount}: "${labelText}"`);
            break;
          }
          
          sibling = sibling.nextElementSibling;
          walkCount++;
        }
        
        if (!labelText) {
          console.log(`    ✗ Walked ${walkCount} siblings after fd-toggle, found no text`);
        }
      }
      
      // If still not found, check parent form-field-title
      if (!labelText) {
        const formField = checkbox.closest('.form-field');
        if (formField) {
          const titleElem = formField.querySelector('.form-field-title');
          if (titleElem) {
            labelText = titleElem.textContent.trim();
            console.log(`    ✓ Found label via form-field-title: "${labelText}"`);
          }
        }
      }
      
      // Also check what text is in parent button or wrapper
      if (!labelText) {
        const button = checkbox.closest('button[role="checkbox"]');
        if (button) {
          labelText = button.textContent.trim();
          console.log(`    ✓ Found text in button parent: "${labelText}"`);
        }
      }
      
      // Log final attempt
      if (labelText) {
        const matches = labelMatches(labelText, label, matchType);
        if (matches) {
          console.log(`    ✅ MATCH! "${labelText}" matches requested "${label}"`);
        } else {
          console.log(`    ✗ No match: "${labelText}" != "${label}"`);
        }
      } else {
        console.log(`    ✗ Could not find any label text for this checkbox`);
      }
    });
    
    // Now try the actual matching again
    for (const checkbox of hiddenCheckboxes) {
      let labelText = null;
      
      let label_elem = scope.querySelector(`label[for="${checkbox.id}"]`);
      if (label_elem) {
        labelText = label_elem.textContent.trim();
      }
      
      if (!labelText && checkbox.previousElementSibling?.tagName === 'LABEL') {
        labelText = checkbox.previousElementSibling.textContent.trim();
      }
      
      // NEW FOR CATALYST: If checkbox parent is a label (fd-toggle), look for text AFTER the label
      if (!labelText && checkbox.parentElement?.tagName === 'LABEL' && checkbox.parentElement?.classList.contains('fd-toggle')) {
        const parentLabel = checkbox.parentElement;
        
        // Walk the sibling chain to find label text (text is at nextElementSibling.nextElementSibling)
        let sibling = parentLabel.nextElementSibling;
        let walkCount = 0;
        while (sibling && !labelText && walkCount < 5) {
          if (sibling.textContent?.trim() && sibling.textContent.trim().length > 0) {
            labelText = sibling.textContent.trim();
            break;
          }
          sibling = sibling.nextElementSibling;
          walkCount++;
        }
      }
      
      if (!labelText) {
        const formField = checkbox.closest('.form-field');
        if (formField) {
          const titleElem = formField.querySelector('.form-field-title');
          if (titleElem) {
            labelText = titleElem.textContent.trim();
          }
        }
      }
      
      if (!labelText) {
        const button = checkbox.closest('button[role="checkbox"]');
        if (button) {
          labelText = button.textContent.trim();
        }
      }
      
      if (labelText && labelMatches(labelText, label, matchType)) {
        return checkbox;
      }
    }

    return null;
  }

  // ============================================================================
  // MAPPING APPLICATION
  // ============================================================================

  function findFieldBySelectorList(scope, selectorList) {
    if (!selectorList) return null;
    
    // Split comma-separated selectors and try each one
    const selectors = selectorList.split(',').map(s => s.trim()).filter(s => s);
    
    for (const selector of selectors) {
      try {
        const element = scope.querySelector(selector);
        if (element) {
          console.log(`    ✅ Found element with selector: "${selector}"`);
          return element;
        }
      } catch (err) {
        console.log(`    ⚠️  Invalid selector: "${selector}"`);
      }
    }
    
    return null;
  }

  function findDatePickerByPattern(scope) {
    // For regular sites: look for DeliverDate Pro date picker wrappers
    // These work regardless of the label ID changing between contexts
    const datePickerPatterns = [
      // DeliverDate Pro specific wrapper - works in modals
      '.fd-date-picker-wrapper input',
      '.fd-date-picker-wrapper',
      // Flatpickr date inputs (DeliverDate uses flatpickr)
      'input.flatpickr-input',
      // Generic date inputs
      'input[type="text"][class*="flatpickr"]',
      'input[data-type="date"]',
      'input[placeholder*="date" i][type="text"]'
    ];
    
    for (const pattern of datePickerPatterns) {
      try {
        const element = scope.querySelector(pattern);
        if (element) {
          console.log(`    ✅ Found date picker using pattern: "${pattern}"`);
          return element;
        }
      } catch (err) {
        // Skip invalid selectors
      }
    }
    
    return null;
  }

  function bindMapping(mapping, index, config) {
    if (!mapping?.fieldLabel && !mapping?.fieldSelector) return;

    // Get scope
    const scopeSelector = mapping.scopeSelector || config.defaultScopeSelector;
    let scope = document.body;
    if (scopeSelector) {
      const scopeEl = document.querySelector(scopeSelector);
      if (scopeEl) {
        scope = scopeEl;
        console.log(`✅ Mapping ${index}: Found scope with selector: ${scopeSelector}`);
      } else {
        console.log(`⚠️  Mapping ${index}: Scope selector not found: ${scopeSelector}, using document.body`);
      }
    }

    // Find checkbox
    const checkbox = mapping.checkboxLabel
      ? findCheckboxByLabel(scope, mapping.checkboxLabel, mapping.matchType)
      : (mapping.checkboxSelector ? scope.querySelector(mapping.checkboxSelector) : null);

    if (!checkbox) {
      console.warn(`⚠️  Could not find checkbox for mapping ${index} ("${mapping.checkboxLabel}" or selector "${mapping.checkboxSelector}")`);
      return;
    }

    console.log(`✅ Found checkbox for mapping ${index}:`, checkbox.id || checkbox.getAttribute('class'));

    // Use checkbox-local scope first to avoid cross-targeting PDP vs cart modal fields
    const localScope =
      checkbox.closest('#CartEditProductFieldsForm') ||
      checkbox.closest('.modal-content') ||
      checkbox.closest('#modal-content') ||
      checkbox.closest('form') ||
      scope;

    // Find target field
    let target = null;
    if (mapping.fieldSelector) {
      // Try fieldSelector as comma-separated list of alternatives
      target = findFieldBySelectorList(localScope, mapping.fieldSelector) || findFieldBySelectorList(scope, mapping.fieldSelector);
      
      // If fieldSelector didn't match but contains date-related keywords, try pattern matching
      // This helps when element IDs change in cart modals
      if (!target && (mapping.fieldSelector.includes('flatpickr') || mapping.fieldSelector.includes('date') || mapping.fieldSelector.includes('_r_'))) {
        console.log(`    🔍 fieldSelector didn't match (IDs may have changed in modal), trying date picker patterns...`);
        target = findDatePickerByPattern(localScope) || findDatePickerByPattern(scope);
      }
      
      console.log(`🔍 Mapping ${index}: Using fieldSelector "${mapping.fieldSelector}"`, target ? '✅' : '❌');
    } else if (mapping.fieldLabel) {
      target = findFieldByLabel(localScope, mapping.fieldLabel) || findFieldByLabel(scope, mapping.fieldLabel);
      
      // If fieldLabel didn't work but field is related to delivery/date, try date picker patterns
      if (!target && (mapping.fieldLabel.toLowerCase().includes('delivery') || mapping.fieldLabel.toLowerCase().includes('date'))) {
        console.log(`    🔍 fieldLabel didn't match, trying date picker patterns...`);
        target = findDatePickerByPattern(localScope) || findDatePickerByPattern(scope);
      }
      
      console.log(`🔍 Mapping ${index}: Using fieldLabel "${mapping.fieldLabel}"`, target ? '✅' : '❌');
    }

    if (!target) {
      console.warn(`⚠️  Could not find field for mapping ${index} ("${mapping.fieldLabel}" or selector "${mapping.fieldSelector}")`);
      console.warn(`    Mapping config:`, mapping);
      return;
    }

    console.log(`✅ Found target field for mapping ${index}:`, target.id || target.getAttribute('class'), `(label: ${mapping.fieldLabel})`);

    // CRITICAL IDEMPOTENT GUARD
    // Track ALL bound mapping keys for this checkbox to prevent duplicate listeners
    const bindingKey = `map-${index}-${checkbox.id || checkbox.name || index}-${target.id || target.name || index}`;
    const existingKeys = checkbox.dataset.fdMappingBoundKeys || '';
    const wrappedKey = `|${bindingKey}|`;
    if (existingKeys.includes(wrappedKey)) {
      return; // Already bound - PREVENT duplicate listeners
    }
    checkbox.dataset.fdMappingBoundKeys = `${existingKeys}${wrappedKey}`;

    // Function to update visibility based on checkbox state
    const updateVisibility = () => {
      // ONLY read from the real checkbox.checked
      const isChecked = getCheckboxChecked(checkbox);
      console.log(`📍 Mapping ${index}: Checkbox "${mapping.checkboxLabel}" is ${isChecked ? 'CHECKED' : 'UNCHECKED'}, setting field visibility to ${isChecked ? 'VISIBLE' : 'HIDDEN'}`);
      setFieldVisibility(target, isChecked);
    };

    // Initial visibility on bind
    updateVisibility();

    // ONLY listen to native change event on the checkbox
    // This fires when:
    // 1. User clicks toggle UI → toggle updates checkbox.checked → dispatches change
    // 2. JavaScript updates checkbox.checked directly → dispatches change
    // 3. Form behavior updates it
    checkbox.addEventListener('change', updateVisibility);
    if (checkbox.matches('button[role="checkbox"]')) {
      const stateObserver = new MutationObserver(() => {
        if (checkbox.isConnected && target.isConnected) updateVisibility();
      });
      stateObserver.observe(checkbox, { attributes: true, attributeFilter: ['aria-checked'] });
    }
    checkbox.closest('form')?.addEventListener('reset', () => setTimeout(updateVisibility, 0));

    console.log(`✅ Mapping ${index} bound: "${mapping.checkboxLabel}" → "${mapping.fieldLabel}"`);
    if (!target) {
      console.error(`❌ WARNING: Mapping ${index} target field not found! Field label: "${mapping.fieldLabel}"`);
    }
  }

  function applyMappings(config) {
    if (!config || !Array.isArray(config.mappings)) {
      console.log('📝 No mappings to apply');
      return;
    }

    console.log(`🔧 Applying ${config.mappings.length} mappings...`);
    config.mappings.forEach((mapping, index) => {
      // Log mapping details for debugging
      console.log(`  [Mapping ${index}] checkbox: "${mapping.checkboxLabel}", field: "${mapping.fieldLabel}"`);
      bindMapping(mapping, index, config);
    });
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  let mappingsApplied = false;

  async function init() {
    console.log('📝 Modern Checkbox Pro - Mappings script loading...');

    // Wait for DOM
    if (document.readyState === 'loading') {
      await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
    }

    // Load config
    currentConfig = await fetchConfig();
    if (currentConfig?.enabled === false) {
      console.log('🛑 Modern Checkbox Pro disabled by admin setting (mappings.js)');
      window.FD_REAPPLY_MAPPINGS = () => {};
      return;
    }

    // Apply mappings ONCE on init
    applyMappings(currentConfig);
    mappingsApplied = true;

    // Watch for NEW fields being added to the DOM (e.g., dynamic product options)
    // If new checkboxes are added, we need to rebind
    const observer = new MutationObserver((mutations) => {
      // Check if new form-field containers were added (modal opening)
      // Also check for Catalyst button[role="checkbox"] additions
      const hasNewFormFields = mutations.some(mutation => 
        Array.from(mutation.addedNodes).some(node => 
          node.nodeType === 1 && 
          (
            node.classList?.contains('form-field') || 
            node.querySelector?.('.form-field') ||
            node.getAttribute?.('role') === 'checkbox' ||
            node.querySelector?.('button[role="checkbox"]')
          )
        )
      );
      
      if (hasNewFormFields) {
        console.log('🔍 New form fields detected, reapplying mappings...');
        applyMappings(currentConfig);
      }
    }, {
      childList: true,
      subtree: true
    });

    console.log('✅ Modern Checkbox Pro - Mappings initialized');
    
    // Expose a function for toggles.js to trigger reapplication
    // In cart modals, DeliverDate Pro needs extra time to initialize date pickers
    window.FD_REAPPLY_MAPPINGS = (options = {}) => {
      const deferMs = Number.isFinite(options.deferMs) ? options.deferMs : 0;
      console.log(`📌 Reapplying mappings after toggles created... (defer ${deferMs}ms, reason: ${options.reason || 'n/a'})`);
      if (deferMs > 0) {
        setTimeout(() => {
          applyMappings(currentConfig);
        }, deferMs);
        return;
      }
      applyMappings(currentConfig);
    };
  }

  // Start
  init();

})();
