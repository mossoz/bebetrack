// First open: start a new log, or join one with its passphrase.
import { h, clear } from './dom.js';
import { icon } from './icons.js';
import { installNudge } from './install.js';
import { deriveSecrets, normalizePassphrase } from '../core/crypto.js';
import { generatePassphrase } from '../core/passphrase.js';
import { claimSpace, checkSpace } from '../data/remote.js';

const TIMEOUT_MS = 15000;

const MESSAGES = {
  taken: "Couldn't start a new log. Go back, tap Start new and try again.",
  mismatch_claim: "The server didn't confirm the new log. Try again in a moment.",
  mismatch: 'No log uses that passphrase. Check the words and try again.',
  offline: "Couldn't reach the server. Setup needs a connection.",
};

function withTimeout(promise) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
  ]);
}

function brand() {
  return h('div', { class: 'brand' }, icon('sleep', 'brand-mark'), h('h1', null, 'Bebetrack'));
}

export function renderSetup(root, { db, onReady }) {
  const show = (...children) => {
    clear(root);
    root.append(h('section', { class: 'setup' }, ...children));
  };

  async function unlock(passphrase, button, errorEl, mode) {
    errorEl.textContent = '';
    if (!navigator.onLine) {
      errorEl.textContent = MESSAGES.offline;
      return;
    }
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Unlocking…';
    try {
      const secrets = await deriveSecrets(passphrase);
      if (mode === 'start') {
        await withTimeout(claimSpace(db, secrets.spaceId, secrets.spaceHash));
      } else if (!(await withTimeout(checkSpace(db, secrets.spaceId)))) {
        errorEl.textContent = MESSAGES.mismatch;
        return;
      }
      onReady({
        passphrase: normalizePassphrase(passphrase),
        keyB64: secrets.keyB64,
        spaceId: secrets.spaceId,
      });
    } catch (e) {
      if (e.message === 'space-taken') {
        errorEl.textContent = MESSAGES.taken;
      } else if (e.message === 'claim-mismatch') {
        errorEl.textContent = MESSAGES.mismatch_claim;
      } else {
        console.error('bebetrack: setup failed', e);
        errorEl.textContent = MESSAGES.offline;
      }
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }

  function welcome() {
    show(
      brand(),
      h('p', { class: 'lede' }, 'A private baby log you can share between phones. Only people with your passphrase can read it.'),
      installNudge('welcome'),
      h('div', { class: 'stack' },
        h('button', { class: 'btn primary', onclick: startNew }, 'Start new'),
        h('button', { class: 'btn', onclick: join }, 'Join with a passphrase'),
      ),
    );
  }

  // Always generated words: with many families on one server, a homemade
  // phrase could match someone else's and open their log.
  function startNew() {
    let words = generatePassphrase();
    const phrase = h('p', { class: 'passphrase', 'aria-live': 'polite' }, words);
    const error = h('p', { class: 'error', role: 'alert' });
    const go = h('button', { class: 'btn primary' }, 'I saved it, start');
    const shuffle = h('button', { class: 'btn ghost' }, 'New words');

    shuffle.addEventListener('click', () => {
      words = generatePassphrase();
      phrase.textContent = words;
    });
    go.addEventListener('click', () => {
      // After the first try the words are fixed: a start that timed out may
      // still reach the server, and it must match what's on screen.
      shuffle.hidden = true;
      unlock(words, go, error, 'start');
    });

    show(
      brand(),
      h('h2', null, 'Your passphrase'),
      h('p', { class: 'muted' }, 'Anyone who helps look after the baby can join with these words on their own phone.'),
      phrase,
      shuffle,
      h('p', { class: 'warning' },
        "Nobody can reset this passphrase. If every phone loses it, the history is gone. Write it down somewhere safe.",
      ),
      error,
      h('div', { class: 'stack' }, go, h('button', { class: 'btn ghost', onclick: welcome }, 'Back')),
    );
  }

  function join() {
    const input = h('input', {
      class: 'field',
      type: 'text',
      autocapitalize: 'none',
      autocomplete: 'off',
      autocorrect: 'off',
      spellcheck: 'false',
      placeholder: 'the five words',
      'aria-label': 'Passphrase',
    });
    const error = h('p', { class: 'error', role: 'alert' });
    const go = h('button', { class: 'btn primary' }, 'Join');
    const submit = () => {
      if (!input.value.trim()) return;
      unlock(input.value, go, error, 'join');
    };
    go.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => e.key === 'Enter' && submit());

    show(
      brand(),
      h('h2', null, 'Join'),
      h('p', { class: 'muted' }, "Type the passphrase from a phone that's already set up. Settings shows it there."),
      input,
      error,
      h('div', { class: 'stack' }, go, h('button', { class: 'btn ghost', onclick: welcome }, 'Back')),
    );
    input.focus();
  }

  welcome();
}

export function renderNotConfigured(root) {
  clear(root);
  root.append(
    h('section', { class: 'setup' }, brand(), h('p', { class: 'lede' }, "Bebetrack isn't configured yet. See the README.")),
  );
}
