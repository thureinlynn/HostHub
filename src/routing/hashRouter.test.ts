import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDetailHash, parseHashRoute } from './hashRouter';

test('parses directory, saved, states/regions, settings, admin, and service detail hash routes', () => {
  assert.deepEqual(parseHashRoute(''), { view: 'directory' });
  assert.deepEqual(parseHashRoute('#/'), { view: 'directory' });
  assert.deepEqual(parseHashRoute('#/saved'), { view: 'saved' });
  assert.deepEqual(parseHashRoute('#/states'), { view: 'states' });
  assert.deepEqual(parseHashRoute('#/regions'), { view: 'states' });
  assert.deepEqual(parseHashRoute('#/settings'), { view: 'settings' });
  assert.deepEqual(parseHashRoute('#/admin'), { view: 'admin' });
  assert.deepEqual(parseHashRoute('#/s/golden-irrawaddy-kitchen-elmhurst'), {
    view: 'detail',
    slug: 'golden-irrawaddy-kitchen-elmhurst',
  });
});

test('buildDetailHash encodes slug safely', () => {
  assert.equal(
    buildDetailHash('golden-irrawaddy-kitchen-elmhurst'),
    '#/s/golden-irrawaddy-kitchen-elmhurst',
  );
});
