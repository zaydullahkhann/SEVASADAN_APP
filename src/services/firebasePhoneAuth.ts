import {
  getAuth,
  signInWithPhoneNumber,
  onAuthStateChanged,
  signOut,
  getIdToken,
  ConfirmationResult,
  User,
} from '@react-native-firebase/auth';
import { getApps } from '@react-native-firebase/app';

export type PhoneAuthConfirmation = ConfirmationResult;

/**
 * Formats a 10-digit Indian mobile number into E.164 (+91XXXXXXXXXX).
 */
export const formatIndianE164 = (rawPhone: string): string => {
  const digits = rawPhone.replace(/\D/g, '');
  const clean10 = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.slice(-10);
  return `+91${clean10}`;
};

/**
 * Translates Firebase native auth error codes into clear user-facing messages.
 */
export const mapFirebaseAuthError = (err: any): string => {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '');

  if (
    msg.includes('No Firebase App') ||
    msg.includes('[DEFAULT]') ||
    msg.includes('Default FirebaseApp is not initialized')
  ) {
    return 'SMS verification service is temporarily unavailable. Please try again later.';
  }

  switch (code) {
    case 'auth/invalid-phone-number':
      return 'Invalid mobile number. Please enter a valid 10-digit Indian mobile number.';
    case 'auth/too-many-requests':
      return 'Too many OTP requests from this device. Please wait a few minutes and try again.';
    case 'auth/invalid-verification-code':
      return 'Incorrect 6-digit OTP entered. Please check the SMS and try again.';
    case 'auth/code-expired':
    case 'auth/session-expired':
      return 'OTP has expired. Please tap Resend OTP to receive a new code.';
    case 'auth/quota-exceeded':
      return 'SMS quota temporarily exceeded. Please try again later.';
    case 'auth/network-request-failed':
      return 'Network error while verifying your number. Please check your internet connection.';
    case 'auth/app-not-authorized':
      return 'Unable to verify this app build for SMS OTP. Please use the official app release.';
    case 'auth/missing-client-identifier':
      return 'Security verification could not be completed on this device. Please ensure Google Play Services is active.';
    default:
      return msg || 'Phone OTP verification failed. Please try again.';
  }
};

const logPhoneAuthError = (err: any) => {
  if (__DEV__) {
    console.warn('[PHONE_AUTH_ERROR]', err?.code, err?.message);
  }
};

/**
 * Checks whether the native Firebase default app is initialized.
 */
export const isFirebaseConfigured = (): boolean => {
  try {
    return getApps().length > 0;
  } catch {
    return false;
  }
};

/**
 * Sends a 6-digit SMS OTP via Firebase Phone Auth.
 */
export const sendPhoneOtp = async (phone10: string): Promise<PhoneAuthConfirmation> => {
  try {
    const authInstance = getAuth();
    const e164 = formatIndianE164(phone10);
    // Sign out any stale Firebase user before starting a fresh OTP session
    if (authInstance.currentUser) {
      await signOut(authInstance).catch(() => {});
    }
    const confirmation = await signInWithPhoneNumber(authInstance, e164);
    return confirmation;
  } catch (err: any) {
    logPhoneAuthError(err);
    throw new Error(mapFirebaseAuthError(err));
  }
};

/**
 * Confirms the 6-digit OTP and returns a fresh Firebase ID Token for backend verification.
 */
export const confirmPhoneOtp = async (
  confirmation: PhoneAuthConfirmation,
  otpCode: string
): Promise<{ idToken: string; uid: string; phoneNumber: string | null }> => {
  try {
    const cleanOtp = otpCode.replace(/\D/g, '').trim();
    if (cleanOtp.length !== 6) {
      throw new Error('Please enter the 6-digit OTP sent to your mobile number.');
    }

    const authInstance = getAuth();
    const userCredential = await confirmation.confirm(cleanOtp);
    const fbUser = userCredential?.user || authInstance.currentUser;

    if (!fbUser) {
      throw new Error('OTP verified, but no Firebase user session was returned.');
    }

    const idToken = await getIdToken(fbUser, true);
    return {
      idToken,
      uid: fbUser.uid,
      phoneNumber: fbUser.phoneNumber,
    };
  } catch (err: any) {
    logPhoneAuthError(err);
    throw new Error(mapFirebaseAuthError(err));
  }
};

/**
 * Subscribes to Android instant/auto SMS verification so the user is verified automatically
 * if Google Play Services resolves the SMS without manual entry.
 */
export const subscribeToFirebaseAutoVerify = (
  expectedPhone10: string,
  onAutoVerified: (idToken: string) => void
): (() => void) => {
  try {
    const authInstance = getAuth();
    const expectedDigits = expectedPhone10.replace(/\D/g, '').slice(-10);
    const unsubscribe = onAuthStateChanged(authInstance, async (user: User | null) => {
      if (!user || !user.phoneNumber) return;
      const userDigits = user.phoneNumber.replace(/\D/g, '').slice(-10);
      if (userDigits === expectedDigits) {
        try {
          const idToken = await getIdToken(user, true);
          if (idToken) {
            onAutoVerified(idToken);
          }
        } catch {
          // Ignore and let manual OTP entry handle it
        }
      }
    });
    return unsubscribe;
  } catch {
    return () => {};
  }
};

/**
 * Signs out the current Firebase Auth session cleanly.
 */
export const signOutFirebase = async (): Promise<void> => {
  try {
    const authInstance = getAuth();
    if (authInstance.currentUser) {
      await signOut(authInstance);
    }
  } catch {
    // Non-fatal
  }
};
