// ==UserScript==
// @name         Kone Base64 Local
// @namespace    https://github.com/3136spec
// @version      1.2.0
// @description  Decode Base64 in place on kone.gg and link valid HTTPS URLs.
// @match        https://kone.gg/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  if (location.origin !== 'https://kone.gg' || window.top !== window) return;

  const blocks = 'p,li,div,span,pre,code,blockquote,td';
  const skip = 'a,button,form,textarea,input,select,nav,header,footer,[hidden],[aria-hidden="true"],[contenteditable]:not([contenteditable="false"])';
  const owned = new WeakSet();
  const utf8 = new TextDecoder('utf-8', {fatal: true});

  function decode(line) {
    const original = line.trim();
    const tagged = /^base64\s*:/i.test(original);
    const value = original.replace(/^base64\s*:\s*/i, '');
    if (value.length < (tagged ? 4 : 12) || value.length > 8192) return '';
    if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(value) ||
        (/[+\/]/.test(value) && /[-_]/.test(value))) return '';
    const standard = value.replace(/-/g, '+').replace(/_/g, '/');
    const raw = standard.replace(/=+$/, '');
    const canonical = raw.padEnd(Math.ceil(raw.length / 4) * 4, '=');
    if (raw.length % 4 === 1 || (standard.includes('=') && standard !== canonical)) return '';
    try {
      const bytes = atob(canonical);
      if (btoa(bytes) !== canonical) return '';
      const plain = utf8.decode(Uint8Array.from(bytes, c => c.charCodeAt(0)));
      if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(plain) ||
          !plain.trim() || (!tagged && !/[\p{L}\p{N}]/u.test(plain))) return '';
      return plain;
    } catch {
      return '';
    }
  }


  const richBlock = '.tiptap p,.tiptap li,.tiptap pre,.tiptap blockquote,.tiptap td';
  const inline = 'span,b,strong,i,em,u,s,strike,mark,small,sub,sup,code';

  // Track rendered text back to the original nodes; mutate only matching ranges.
  function collect(el, rich) {
    let value = '';
    const segments = [];
    function visit(node, depth) {
      if (value.length > 65536) return;
      if (node.nodeType === Node.COMMENT_NODE) return;
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.data) segments.push({node, start: value.length, end: value.length + node.data.length});
        value += node.data;
        return;
      }
      if (!(node instanceof Element) || owned.has(node) || node.matches(skip)) {
        value += '\uFFFD';
        return;
      }
      if (rich && node.tagName === 'BR') {
        value += '\n';
      } else if (rich && depth < 24 && node.matches(inline)) {
        for (const child of node.childNodes) visit(child, depth + 1);
      } else {
        value += '\uFFFD';
      }
    }
    for (const child of el.childNodes) visit(child, 0);
    return {value, segments};
  }

  function httpsURL(value) {
    const trimmed = value.trim();
    if (!/^https:\/\/[^/]/i.test(trimmed) || /[\s\\\p{C}]/u.test(trimmed)) return null;
    try {
      const url = new URL(trimmed);
      return url.protocol === 'https:' && url.hostname && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  }

  function replacement(value) {
    const url = httpsURL(value);
    const node = document.createElement(url ? 'a' : 'span');
    node.setAttribute('dir', 'auto');
    node.style.overflowWrap = 'anywhere';
    node.style.whiteSpace = 'pre-wrap';
    if (url) {
      node.href = url.href;
      node.target = '_blank';
      node.rel = 'noopener noreferrer';
      node.style.textDecoration = 'underline';
    }
    node.textContent = url ? value.trim() : value;
    owned.add(node);
    return node;
  }

  function* candidates(line) {
    const trimmed = line.trim();
    const whole = trimmed ? decode(trimmed) : '';
    if (whole) {
      yield {index: line.indexOf(trimmed), length: trimmed.length, decoded: whole};
      return;
    }
    // Skip existing URLs, then evaluate whole tokens (not slices of longer words).
    const tokens = /(?:[a-z][a-z0-9+.-]*:\/\/|www\.)[^\s<>"'\ufffd]+|[a-z0-9+/_=-]+/gi;
    for (const m of line.matchAll(tokens)) {
      const token = m[0];
      if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(token)) continue;
      const decoded = decode(token);
      if (decoded) yield {index: m.index, length: token.length, decoded};
    }
  }

  function annotate(el) {
    if (!el.isConnected || !el.matches(blocks) || owned.has(el) || el.closest(skip)) return;
    const paragraph = el.closest(richBlock);
    if (paragraph && paragraph !== el) return;
    const {value, segments} = collect(el, !!paragraph);
    if (!value || value.length > 65536) return;
    const matches = [];
    let offset = 0;
    let idx = 0;
    for (const line of value.split('\n')) {
      for (const match of candidates(line)) {
        const start = offset + match.index;
        const end = start + match.length - 1;
        while (idx < segments.length && segments[idx].end <= start) idx++;
        const a = segments[idx];
        while (idx < segments.length && segments[idx].end <= end) idx++;
        const b = segments[idx];
        if (a && b && a.start <= start && b.start <= end) {
          matches.push({a, b, start, end, decoded: match.decoded});
        }
      }
      offset += line.length + 1;
    }
    // Work from the end so offsets for earlier lines remain usable.
    for (const {a, b, start, end, decoded} of matches.reverse()) {
      const range = document.createRange();
      range.setStart(a.node, start - a.start);
      range.setEnd(b.node, end - b.start + 1);
      range.deleteContents();
      range.insertNode(replacement(decoded));
    }
  }

  function scan(el) {
    if (!(el instanceof Element) || owned.has(el)) return;
    annotate(el);
    for (const child of el.querySelectorAll(blocks)) annotate(child);
  }

  if (!document.body) return;
  scan(document.body);
  new MutationObserver(records => {
    const candidates = new Set();
    const added = new Set();
    for (const record of records) {
      const target = record.type === 'characterData' ? record.target.parentElement : record.target;
      if (!(target instanceof Element) || owned.has(target)) continue;
      candidates.add(target.closest(richBlock) ?? target);
      if (record.type === 'childList') for (const node of record.addedNodes) added.add(node);
    }
    for (const target of candidates) annotate(target);
    for (const node of added) scan(node);
  }).observe(document.body, {childList: true, characterData: true, subtree: true});
})();
