// "Add to home screen". Android browsers offer their own install dialog,
// which a button can open. iPhone has no such dialog, so iPhones get the
// Share steps instead. On iPhone the home-screen app keeps its own storage,
// apart from Safari, which is why the welcome screen asks for this first.
import { h, clear } from './dom.js';
import { icon } from './icons.js';

// 'prompt' (a button opens the browser's dialog), 'ios' (show the Share
// steps) or 'none'.
export function installMode({ standalone, canPrompt, ua, touchPoints }) {
  if (standalone) return 'none';
  if (canPrompt) return 'prompt';
  // iPads ask for desktop sites and say "Macintosh", but have a touch screen.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  return ios ? 'ios' : 'none';
}

let deferred = null; // the browser's install dialog, kept until a tap opens it
let added = false;
const nudges = new Map(); // element → render, for the ones on screen

function refresh() {
  for (const [el, render] of nudges) {
    if (el.isConnected) render();
    else nudges.delete(el);
  }
}

// Call once, early: the browser can offer the dialog before any screen shows.
export function initInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep the browser's own banner away; the button opens it
    deferred = e;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    added = true;
    refresh();
  });
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

async function openDialog() {
  const e = deferred;
  if (!e) return;
  deferred = null; // the dialog can only be opened once
  e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === 'accepted') added = true;
  refresh();
}

function shareSteps(where) {
  const steps = h(
    'p',
    null,
    'Tap Share ',
    icon('share', 'inline-icon'),
    ' (under ••• on newer iPhones), then ',
    h('strong', null, 'Add to Home Screen'),
    '.',
  );
  if (where === 'welcome') {
    return [
      h('p', { class: 'install-title' }, 'Add Bebetrack to your home screen first'),
      steps,
      h('p', { class: 'muted' }, "Then open it from there to set up. Don't see Add to Home Screen? Open this page in Safari."),
    ];
  }
  return [
    steps,
    h('p', { class: 'muted' }, 'The home screen app starts fresh, so Join there with the passphrase above.'),
  ];
}

// The welcome screen and Settings show this; it stays empty when there's
// nothing to offer, and updates when the browser's dialog becomes available.
export function installNudge(where) {
  const el = h('div', { class: 'install' });
  const render = () => {
    const mode = installMode({
      standalone: isStandalone(),
      canPrompt: deferred !== null,
      ua: navigator.userAgent,
      touchPoints: navigator.maxTouchPoints ?? 0,
    });
    clear(el);
    el.hidden = !added && mode === 'none';
    if (added) el.append(h('p', { class: 'muted' }, 'Added. Open Bebetrack from your home screen.'));
    else if (mode === 'prompt') el.append(h('button', { class: 'btn', type: 'button', onclick: openDialog }, 'Add to home screen'));
    else if (mode === 'ios') el.append(h('div', { class: 'install-card' }, ...shareSteps(where)));
  };
  nudges.set(el, render);
  render();
  return el;
}
