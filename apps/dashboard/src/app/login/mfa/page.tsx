import type { Metadata } from 'next';
import { SignInFrame } from '../../../components/brand/sign-in-frame';
import { redirect } from 'next/navigation';
import { MfaLogin } from '../../../components/mfa-login';
import { getMfaChallenge } from '../../../lib/mfa-challenge';
import {
  cancelMfaLogin,
  completeMfa,
  finishWebauthnLogin,
  startWebauthnLogin,
} from '../../actions/auth';

export const metadata: Metadata = { title: 'Confirm it is you' };

/**
 * The second step of signing in (C22). The page knows the challenge only from its httpOnly
 * cookie, and hands the browser nothing but the factor types to offer.
 */
export default async function MfaPage() {
  const challenge = await getMfaChallenge();
  if (challenge === null) {
    redirect('/login?reason=mfa-expired');
  }
  return (
    <SignInFrame title="Confirm it is you">
      <MfaLogin
        factors={challenge.factors}
        completeMfa={completeMfa}
        startWebauthnLogin={startWebauthnLogin}
        finishWebauthnLogin={finishWebauthnLogin}
        cancelMfaLogin={cancelMfaLogin}
      />
    </SignInFrame>
  );
}
