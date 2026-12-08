// ==UserScript==
// @name         Kiosk Share Helper (local)
// @namespace    local.kiosk-share-helper
// @version      1.1.1
// @description  Fill a locally saved common password or open an explicitly registered share.
// @match        https://kio.ac/*
// @noframes
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/3136spec/kone-base64-local/main/kiosk/kiosk-share-helper.user.js
// @downloadURL  https://raw.githubusercontent.com/3136spec/kone-base64-local/main/kiosk/kiosk-share-helper.user.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(() => {
  'use strict';
  if (window.top !== window || location.origin !== 'https://kio.ac') return;
  const path = () => /^\/c\/[A-Za-z0-9_-]+\/?$/.test(location.pathname) ?
    location.pathname.replace(/\/$/, '') : null;
  const commonKey = 'common-share-password';
  let activePath = null;
  let prepared = null;
  let submitted = false;
  let dismissed = new WeakSet();
  let queued = false;

  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; step(); }, 30);
  }

  GM_registerMenuCommand('이 링크의 비밀번호 저장 및 열기', () => {
    const current = path();
    if (!current) return;
    const value = prompt('이 Kiosk 링크에만 사용할 비밀번호를 입력하세요.');
    if (!value || path() !== current) return;
    GM_setValue('share:' + current, value);
    prepared = null;
    submitted = false;
    schedule();
  });
  GM_registerMenuCommand('이 링크의 비밀번호 삭제', () => {
    const current = path();
    if (!current) return;
    GM_deleteValue('share:' + current);
    prepared = null;
  });
  GM_registerMenuCommand('공유 페이지 공통 비밀번호 설정', () => {
    const value = prompt('공유 페이지에서 자동 입력할 공통 비밀번호를 입력하세요.');
    if (!value) return;
    GM_setValue(commonKey, value);
    prepared = null;
    schedule();
  });
  GM_registerMenuCommand('공유 페이지 공통 비밀번호 삭제', () => {
    GM_deleteValue(commonKey);
    prepared = null;
  });
  GM_registerMenuCommand('공통 비밀번호 상태 확인', () => {
    const saved = Boolean(GM_getValue(commonKey, ''));
    alert(saved ? '공통 비밀번호가 저장되어 있어요.' : '공통 비밀번호가 저장되어 있지 않아요.');
    if (saved) { prepared = null; schedule(); }
  });

  function dialog(label) {
    return Array.from(document.querySelectorAll('[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"],[role="dialog"]:not([data-state]),[role="alertdialog"]:not([data-state])')).find(el => {
      if (el.closest('[hidden],[aria-hidden="true"],[inert]') || !el.getClientRects().length) return false;
      const heading = (el.getAttribute('aria-labelledby') || '').split(/\s+/)
        .filter(Boolean).map(id => document.getElementById(id)?.textContent?.trim() || '');
      return heading.includes(label) || Array.from(el.querySelectorAll('h1,h2,h3,[role="heading"]')).some(h => h.textContent.trim() === label);
    });
  }

  function confirmButton(box) {
    const candidates = Array.from(box.querySelectorAll('button')).filter(b =>
      /^(?:\d+\s*)?확인$/.test(b.textContent.trim()) && b.getClientRects().length);
    return candidates.length === 1 ? candidates[0] : null;
  }

  function enabled(button) {
    return button && !button.disabled && button.getAttribute('aria-disabled') !== 'true';
  }

  function step() {
    const current = path();
    if (current !== activePath) {
      activePath = current;
      prepared = null;
      submitted = false;
      dismissed = new WeakSet();
    }
    if (!current || submitted) return;
    const sharePassword = GM_getValue('share:' + current, '');
    const password = sharePassword || GM_getValue(commonKey, '');
    if (!password) return;
    const notice = dialog('애드블록 감지됨');
    if (notice) {
      const button = confirmButton(notice);
      if (enabled(button) && button.textContent.trim() === '확인' && !dismissed.has(notice)) {
        dismissed.add(notice);
        button.click();
      }
      return;
    }
    const gate = dialog('비밀번호로 보호됨');
    if (!gate) return;
    const inputs = Array.from(gate.querySelectorAll('input[type="text"],input[type="password"]'))
      .filter(i => !i.disabled && !i.readOnly && i.getClientRects().length);
    if (inputs.length !== 1) return;
    const field = inputs[0];
    if (prepared !== field) {
      if (field.value && field.value !== password) return; // Do not overwrite manual input.
      prepared = field;
      if (field.value !== password) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(field, password);
        field.dispatchEvent(new Event('input', {bubbles:true}));
      }
    }
    const button = confirmButton(gate);
    if (sharePassword && field.value === password && enabled(button)) {
      submitted = true; // At most one attempt per page, unless explicitly reset in the menu.
      button.click();
    }
  }

  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {subtree:true,childList:true,characterData:true,attributes:true,
    attributeFilter:['disabled','aria-disabled','aria-hidden','data-state','hidden','inert']});
  window.addEventListener('pageshow', schedule);
  window.addEventListener('popstate', schedule);
  window.addEventListener('focus', schedule);
  window.navigation?.addEventListener('navigatesuccess', schedule);
  schedule();
})();
