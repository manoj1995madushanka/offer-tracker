import assert from 'node:assert/strict';
import test from 'node:test';
import { AI_PROVIDER_MISSING_MESSAGE, refreshOffers } from './offerRefresh';

test('refresh reports missing provider configuration without claiming any banks refreshed', async () => {
  const result = await refreshOffers();

  assert.deepEqual(result.refreshedBankIds, []);
  assert.deepEqual(result.bankErrors, []);
  assert.equal(result.error, AI_PROVIDER_MISSING_MESSAGE);
});
