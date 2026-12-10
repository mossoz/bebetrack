import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installMode } from '../../app/js/ui/install.js';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP_MODE =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const mode = (over) => installMode({ standalone: false, canPrompt: false, ua: IPHONE_SAFARI, touchPoints: 5, ...over });

test('already on the home screen: nothing to offer', () => {
  assert.equal(mode({ standalone: true }), 'none');
  assert.equal(mode({ standalone: true, ua: ANDROID_CHROME, canPrompt: true }), 'none');
});

test('Android Chrome offers its own install dialog: a button', () => {
  assert.equal(mode({ ua: ANDROID_CHROME, canPrompt: true }), 'prompt');
  assert.equal(mode({ ua: ANDROID_CHROME, canPrompt: false }), 'none');
});

test('iPhone and iPad get the Share steps', () => {
  assert.equal(mode({ ua: IPHONE_SAFARI }), 'ios');
  // iPads ask for desktop sites and look like a Mac, but have a touch screen.
  assert.equal(mode({ ua: IPAD_DESKTOP_MODE, touchPoints: 5 }), 'ios');
});

test('a Mac is not an iPad', () => {
  assert.equal(mode({ ua: IPAD_DESKTOP_MODE, touchPoints: 0 }), 'none');
});
