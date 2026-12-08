// ==UserScript==
// @name         Kone Base64 Local
// @namespace    https://github.com/3136spec
// @version      1.0.1
// @description  Preview Base64 text on kone.gg locally, without opening decoded links.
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
  const labels = new WeakMap();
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

  // Preserve rendered line breaks in Kone's rich-text paragraphs.
  function lineText(nodes) {
    const inline = 'span,b,strong,i,em,u,s,strike,mark,small,sub,sup,code';
    function read(node) {
      if (node.nodeType === Node.TEXT_NODE) return node.data;
      if (node.nodeType === Node.COMMENT_NODE) return '';
      if (!(node instanceof Element) || owned.has(node)) return '';
      if (node.matches(skip)) return '\uFFFD';
      if (node.tagName === 'BR') return '\n';
      if (!node.matches(inline)) return '\uFFFD';
      return Array.from(node.childNodes, read).join('');
    }
    return Array.from(nodes, read).join('');
  }

  const richBlock = '.tiptap p,.tiptap li,.tiptap pre,.tiptap blockquote,.tiptap td';
  function annotate(el) {
    if (!el.isConnected || !el.matches(blocks) || owned.has(el)) return;
    const old = labels.get(el);
    const nodes = Array.from(el.childNodes).filter(n => n !== old?.badge);
    const paragraph = el.closest(richBlock);
    const original = el.closest(skip) || (paragraph && paragraph !== el) ? '' :
      paragraph ? lineText(nodes) :
        nodes.every(n => n.nodeType === Node.TEXT_NODE || n.nodeType === Node.COMMENT_NODE) ?
          nodes.map(n => n.nodeType === Node.TEXT_NODE ? n.data : '').join('') : '';
    if (old?.original === original && old.badge.parentNode === el) return;
    old?.badge.remove();
    labels.delete(el);
    if (!original || original.length > 65536) return;
    const decoded = original.split(/\r?\n/).map(decode).filter(Boolean);
    if (!decoded.length) return;
    const badge = document.createElement('span');
    badge.dataset.koneBase64Preview = '';
    badge.style.cssText = 'display:block;margin:.3em 0;padding:.25em .5em;border-inline-start:3px solid currentColor;white-space:pre-wrap;overflow-wrap:anywhere;unicode-bidi:isolate';
    badge.setAttribute('dir', 'auto');
    // The output is intentionally text, never HTML or an automatic link.
    badge.textContent = 'Base64: ' + decoded.join('\n');
    owned.add(badge);
    labels.set(el, {badge, original});
    el.append(badge);
  }

  function scan(el) {
    if (!(el instanceof Element) || owned.has(el)) return;
    annotate(el);
    for (const child of el.querySelectorAll(blocks)) annotate(child);
  }

  if (!document.body) return;
  scan(document.body);
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') {
        const parent = record.target.parentElement;
        if (parent && !owned.has(parent)) annotate(parent.closest(richBlock) ?? parent);
      } else if (record.target instanceof Element && !owned.has(record.target)) {
        const changes = [...record.addedNodes, ...record.removedNodes];
        if (changes.length && changes.every(n => owned.has(n))) continue;
        annotate(record.target.closest(richBlock) ?? record.target);
        for (const node of record.addedNodes) scan(node);
      }
    }
  }).observe(document.body, {childList: true, characterData: true, subtree: true});
})();
