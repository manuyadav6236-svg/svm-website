/**
 * SVM Digital Campus — Supabase Backend Configuration
 * Reads runtime credentials saved by the school administrator in localStorage
 * or falls back to baked-in project defaults when configured below.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'svm_supabase_cfg';

  // Optional baked-in defaults for institutional deployment.
  // Leave blank when configuring through the in-app Setup screen.
  var DEFAULTS = {
    url: '',
    anonKey: ''
  };

  function normalizeUrl(raw) {
    return String(raw || '').trim().replace(/\/+$/, '');
  }

  function isValidUrl(url) {
    if (!url) return false;
    try {
      var parsed = new URL(url);
      return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'));
    } catch (_) {
      return false;
    }
  }

  function load() {
    var url = normalizeUrl(DEFAULTS.url);
    var anonKey = String(DEFAULTS.anonKey || '').trim();
    var source = (url && anonKey) ? 'defaults' : 'none';

    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.url && parsed.anonKey) {
          url = normalizeUrl(parsed.url);
          anonKey = String(parsed.anonKey).trim();
          source = 'localStorage';
        }
      }
    } catch (_) {
      // Ignore storage errors
    }

    return {
      url: url,
      anonKey: anonKey,
      source: source,
      configured: Boolean(isValidUrl(url) && anonKey.length >= 20)
    };
  }

  function save(url, anonKey) {
    var cleanUrl = normalizeUrl(url);
    var cleanKey = String(anonKey || '').trim();
    if (!isValidUrl(cleanUrl)) {
      throw new Error('Please enter a valid HTTPS Supabase Project URL (e.g. https://xxxx.supabase.co).');
    }
    if (cleanKey.length < 20) {
      throw new Error('Please enter a valid Supabase Anon / Publishable API Key.');
    }
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          url: cleanUrl,
          anonKey: cleanKey,
          savedAt: new Date().toISOString()
        }));
      }
    } catch (err) {
      throw new Error('Unable to save configuration in browser storage: ' + (err && err.message ? err.message : 'Storage blocked'));
    }
    return load();
  }

  function clear() {
    try {
      if (global.localStorage) {
        global.localStorage.removeItem(STORAGE_KEY);
      }
    } catch (_) {
      // Ignore storage errors
    }
    return load();
  }

  global.SVM_SUPABASE_CONFIG = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULTS: DEFAULTS,
    load: load,
    save: save,
    clear: clear,
    isValidUrl: isValidUrl
  };
})(typeof window !== 'undefined' ? window : globalThis);
