import assert from 'node:assert';
import test, { describe } from 'node:test';
import { PreheatOven } from './operations/PreheatOven.ts';
import { invokeOperation } from '../src/testing.ts';

describe('PreheatOven operation', () => {
  test('rejects request without API key', async () => {
    const result = await invokeOperation(PreheatOven, {
      targetTemperature: 220,
      unit: 'celsius',
    });

    assert(result.resultStatus === 'ERROR');

    assert.equal(result.result.errorCode, 'Unauthenticated');
  });

  test('returns success when called with a valid temperature', async () => {
    const result = await invokeOperation(
      PreheatOven,
      {
        targetTemperature: 220,
        unit: 'celsius',
      },
      'mykey'
    );

    assert(result.resultStatus === 'SUCCESS');

    assert.equal(
      result.result.estimatedPreheatDoneTime,
      '2025-11-12T01:23:45.000Z'
    );
  });

  test('returns failure for out of bounds temperatures', async () => {
    const result = await invokeOperation(
      PreheatOven,
      {
        targetTemperature: 4000,
        unit: 'celsius',
      },
      'mykey'
    );

    assert(result.resultStatus === 'ERROR');

    assert.equal(result.result.errorCode, 'TemperatureOutOfRange');
  });
});
