export interface FormattedAuthError {
  code: string;
  message: string;
  canOfferRedirectFallback: boolean;
  isUnauthorizedDomain: boolean;
}

export function extractFirebaseAuthCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && code.trim()) {
      return code.trim();
    }
  }
  if (error instanceof Error) {
    const match = error.message.match(/\((auth\/[a-z0-9-]+)\)/i);
    if (match?.[1]) {
      return match[1].toLowerCase();
    }
  }
  return 'auth/unknown';
}

export function formatFirebaseAuthError(
  error: unknown,
  options?: { hostname?: string; isEmbeddedFrame?: boolean }
): FormattedAuthError {
  const code = extractFirebaseAuthCode(error);
  const hostname = options?.hostname || '';
  const isEmbeddedFrame = Boolean(options?.isEmbeddedFrame);

  switch (code) {
    case 'auth/popup-blocked':
      return {
        code,
        message: isEmbeddedFrame
          ? 'Your browser blocked the Google Sign-In popup. Allow popups for this site and try again.'
          : 'Your browser blocked the Google Sign-In popup. Allow popups or use redirect sign-in below.',
        canOfferRedirectFallback: !isEmbeddedFrame,
        isUnauthorizedDomain: false,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'Google Sign-In was cancelled before finishing. Click Continue with Google to try again.',
        canOfferRedirectFallback: false,
        isUnauthorizedDomain: false,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'A sign-in window is already open or was interrupted. Please try clicking Continue with Google again.',
        canOfferRedirectFallback: false,
        isUnauthorizedDomain: false,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: hostname
          ? `Domain "${hostname}" is not authorized for Google Sign-In in Firebase Authentication. Open the hosted HTTPS app URL or add "${hostname}" under Firebase Console -> Authentication -> Settings -> Authorized domains.`
          : 'This domain is not authorized for Google Sign-In in Firebase Authentication. Open the hosted HTTPS app URL or add this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.',
        canOfferRedirectFallback: false,
        isUnauthorizedDomain: true,
      };
    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        message:
          'Google Sign-In popups are not supported in this browser environment. Try opening the app in a standard browser tab.',
        canOfferRedirectFallback: !isEmbeddedFrame,
        isUnauthorizedDomain: false,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Google Sign-In is not enabled in Firebase Authentication for this project. Enable Google under Sign-in method in Firebase Console.',
        canOfferRedirectFallback: false,
        isUnauthorizedDomain: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message:
          'Network error while contacting Google Sign-In. Check your internet connection and try again, or continue in Demo Workspace.',
        canOfferRedirectFallback: false,
        isUnauthorizedDomain: false,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message:
          'An account already exists with the same email using a different sign-in provider.',
        canOfferRedirectFallback: false,
        isUnauthorizedDomain: false,
      };
    case 'auth/user-disabled':
      return {
        code,
        message: 'This Google account has been disabled for this project.',
        canOfferRedirectFallback: false,
        isUnauthorizedDomain: false,
      };
    case 'auth/internal-error':
      return {
        code,
        message:
          'Google Sign-In encountered an unexpected browser error. Clear blocked third-party cookies/popups and try again.',
        canOfferRedirectFallback: !isEmbeddedFrame,
        isUnauthorizedDomain: false,
      };
    default: {
      const raw =
        error instanceof Error && error.message
          ? error.message
          : 'Google Sign-In failed. Please try again.';
      return {
        code,
        message: raw,
        canOfferRedirectFallback: false,
        isUnauthorizedDomain: false,
      };
    }
  }
}

export function resolveHostedSignInUrl(
  hostedUrl: string | undefined,
  currentOrigin: string
): string | null {
  if (!hostedUrl || typeof hostedUrl !== 'string') return null;
  const trimmed = hostedUrl.trim();
  if (!trimmed || trimmed === 'MY_APP_URL') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.origin === currentOrigin) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function isLocalLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1';
}
