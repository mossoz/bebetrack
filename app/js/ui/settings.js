// Units, the passphrase (to set up another phone), adding to the home screen,
// feedback, and leaving this phone.
import { h } from './dom.js';
import { BUILD } from '../version.js';
import { installNudge } from './install.js';

const FEEDBACK_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSfmF6kDPjhSAamOknpsTA4qQyrLk7OxllKZQt8b8Q_nOykATg/viewform';

export function settingsSheet({ session, onUnitChange, close }) {
  const unitButtons = ['ml', 'oz'].map((unit) =>
    h('button', {
      class: 'segment',
      type: 'button',
      'aria-pressed': String(session.loadUnit() === unit),
      onclick: () => {
        session.saveUnit(unit);
        for (const b of unitButtons) b.setAttribute('aria-pressed', String(b.textContent === unit));
        onUnitChange();
      },
    }, unit),
  );

  const phrase = h('p', { class: 'passphrase small', hidden: true }, session.load()?.passphrase ?? '');
  const reveal = h('button', { class: 'btn', type: 'button' }, 'Show passphrase');
  reveal.addEventListener('click', () => {
    phrase.hidden = !phrase.hidden;
    reveal.textContent = phrase.hidden ? 'Show passphrase' : 'Hide passphrase';
  });

  const leave = h('button', { class: 'btn danger', type: 'button' }, 'Leave on this phone');
  leave.addEventListener('click', () => {
    const ok = window.confirm(
      "This phone will forget the passphrase. The log isn't deleted: anyone with the passphrase can still open it.",
    );
    if (!ok) return;
    session.clear();
    close();
    location.reload();
  });

  return [
    h('div', { class: 'field-group' }, h('span', { class: 'label' }, 'Bottle amounts'), h('div', { class: 'segmented' }, unitButtons)),
    h('div', { class: 'field-group' },
      h('span', { class: 'label' }, 'Passphrase'),
      h('p', { class: 'muted' }, 'Type it on another phone to join this log.'),
      phrase,
      reveal,
    ),
    installNudge('settings'),
    h('div', { class: 'field-group' },
      h('span', { class: 'label' }, 'Feedback'),
      h('p', { class: 'muted' }, 'An idea, or something not working? It takes a minute.'),
      h('a', { class: 'btn', href: FEEDBACK_URL, target: '_blank', rel: 'noopener' }, 'Send feedback'),
    ),
    leave,
    h('p', { class: 'version' }, `Version ${BUILD.startsWith('__') ? 'dev' : BUILD}`),
  ];
}
