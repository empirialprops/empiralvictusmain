import assert from 'node:assert/strict';
import test from 'node:test';
import { hasAdminClaim } from './authorization.js';

test('administrator access requires a true Firebase custom claim', () => {
  assert.equal(hasAdminClaim({ admin: true }), true);
  assert.equal(hasAdminClaim({ admin: false }), false);
  assert.equal(hasAdminClaim({ admin: 'true' }), false);
  assert.equal(hasAdminClaim({}), false);
  assert.equal(hasAdminClaim(undefined), false);
});