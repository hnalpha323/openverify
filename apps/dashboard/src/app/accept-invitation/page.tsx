import type { Metadata } from 'next';
import { SignInFrame } from '../../components/brand/sign-in-frame';
import { AcceptInvitationForm } from '../../components/accept-invitation-form';
import { acceptInvitation } from '../actions/invitations';

export const metadata: Metadata = { title: 'Accept your invitation' };

/** Where an invitation email leads (`/accept-invitation#token=ovi_...`); no session needed. */
export default function AcceptInvitationPage() {
  return (
    <SignInFrame title="Join OpenVerify">
      <div className="flex flex-col gap-5">
        <p className="text-sm text-ink-muted">
          Choose your name and a password to finish setting up your account.
        </p>
        <AcceptInvitationForm action={acceptInvitation} />
      </div>
    </SignInFrame>
  );
}
