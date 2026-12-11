import test from 'node:test';
import assert from 'node:assert/strict';
import handleError from './error-handler.middleware.js';

async function responseFor(err) {
  const req = {};
  const response = {};
  const res = {
    status(code) { response.status = code; return this; },
    send(body) { response.body = body; return this; },
  };
  await handleError(err, req, res, () => {});
  return response;
}

test('stackless email provider failure preserves safe error messages', async () => {
  const response = await responseFor({
    statusCode: 500,
    userMessage: 'Failed to send email',
    developerMessage: 'Email delivery failed. Please retry or contact support.',
  });
  assert.equal(response.status, 500);
  assert.equal(response.body.error.userMessage, 'Failed to send email');
  assert.equal(response.body.error.developerMessage, 'Email delivery failed. Please retry or contact support.');
  assert.equal(response.body.error.path, undefined);
});

test('JSON encoded errors keep subscription type and status', async () => {
  const response = await responseFor(new Error(JSON.stringify({
    statusCode: 403, userMessage: 'Operation forbidden', type: 'subscription',
  })));
  assert.equal(response.status, 403);
  assert.equal(response.body.error.type, 'subscription');
  assert.equal(response.body.error.userMessage, 'Operation forbidden');
  assert.equal(response.body.error.path, undefined);
});

test('normal errors, primitive rejections and missing stacks return valid HTTP responses', async () => {
  for (const value of [new Error('ordinary error'), null, undefined, 'failure', { message: 'no stack' }, new Error('null')]) {
    const response = await responseFor(value);
    assert.equal(response.status, 500);
    assert.equal(typeof response.body.error.userMessage, 'string');
    assert.equal(response.body.error.path, undefined);
  }
});
