import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFirebaseAuthCode,
  formatFirebaseAuthError,
  isLocalLoopbackHostname,
  resolveHostedSignInUrl,
} from './authHelpers';

test('extractFirebaseAuthCode reads code property or Firebase error message', () => {
  assert.equal(extractFirebaseAuthCode({ code: 'auth/popup-blocked' }), 'auth/popup-blocked');
  assert.equal(
    extractFirebaseAuthCode(new Error('Firebase: Error (auth/unauthorized-domain).')),
    'auth/unauthorized-domain'
  );
  assert.equal(extractFirebaseAuthCode(new Error('Something else')), 'auth/unknown');
});

test('formatFirebaseAuthError produces clear messages and redirect eligibility', () => {
  const unauth = formatFirebaseAuthError(
    { code: 'auth/unauthorized-domain' },
    { hostname: 'localhost', isEmbeddedFrame: false }
  );
  assert.equal(unauth.isUnauthorizedDomain, true);
  assert.equal(unauth.canOfferRedirectFallback, false);
  assert.equal(unauth.message.includes('localhost'), true);

  const blockedTop = formatFirebaseAuthError(
    { code: 'auth/popup-blocked' },
    { hostname: 'cadence.example.com', isEmbeddedFrame: false }
  );
  assert.equal(blockedTop.canOfferRedirectFallback, true);

  const blockedIframe = formatFirebaseAuthError(
    { code: 'auth/popup-blocked' },
    { hostname: 'cadence.example.com', isEmbeddedFrame: true }
  );
  assert.equal(blockedIframe.canOfferRedirectFallback, false);

  const closed = formatFirebaseAuthError({ code: 'auth/popup-closed-by-user' });
  assert.equal(closed.message.includes('cancelled'), true);
});

test('resolveHostedSignInUrl returns external hosted origin and ignores matching/invalid origins', () => {
  assert.equal(
    resolveHostedSignInUrl('https://ais-dev-123.run.app/path', 'http://localhost:3000'),
    'https://ais-dev-123.run.app'
  );
  assert.equal(
    resolveHostedSignInUrl('https://ais-dev-123.run.app', 'https://ais-dev-123.run.app'),
    null
  );
  assert.equal(resolveHostedSignInUrl('MY_APP_URL', 'http://localhost:3000'), null);
  assert.equal(isLocalLoopbackHostname('localhost'), true);
  assert.equal(isLocalLoopbackHostname('127.0.0.1'), true);
  assert.equal(isLocalLoopbackHostname('cadence.run.app'), false);
});
