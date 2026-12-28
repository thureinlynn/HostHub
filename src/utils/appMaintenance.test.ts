import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareSemver,
  formatBytes,
  getGuideSteps,
  shouldShowIntroGuide,
} from './appMaintenance';

test('compareSemver detects up_to_date, update_available, and ahead', () => {
  assert.equal(compareSemver('1.2.0', '1.2.0'), 'up_to_date');
  assert.equal(compareSemver('v1.2.0', '1.2.0'), 'up_to_date');
  assert.equal(compareSemver('1.2.0', '1.2.1'), 'update_available');
  assert.equal(compareSemver('1.2.0', '1.3.0'), 'update_available');
  assert.equal(compareSemver('1.2.0', '2.0.0'), 'update_available');
  assert.equal(compareSemver('1.4.0', '1.2.9'), 'ahead');
});

test('shouldShowIntroGuide respects seen flag and autostart=1', () => {
  assert.equal(shouldShowIntroGuide(false, ''), true);
  assert.equal(shouldShowIntroGuide(true, ''), false);
  assert.equal(shouldShowIntroGuide(false, '?autostart=1'), false);
  assert.equal(shouldShowIntroGuide(false, '?foo=bar&autostart=1'), false);
  assert.equal(shouldShowIntroGuide(false, '?foo=bar'), true);
});

test('formatBytes formats zero, bytes, KB, and MB cleanly', () => {
  assert.equal(formatBytes(0), '0 KB');
  assert.equal(formatBytes(-10), '0 KB');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(250 * 1024), '250 KB');
  assert.equal(formatBytes(1.5 * 1024 * 1024), '1.5 MB');
});

test('getGuideSteps returns 4 steps in both English and Burmese', () => {
  const en = getGuideSteps('en');
  const mm = getGuideSteps('mm');
  assert.equal(en.length, 4);
  assert.equal(mm.length, 4);
  assert.equal(en[0].id, 'search');
  assert.equal(en[3].id, 'install');
  assert.notEqual(en[0].title, mm[0].title);
});
