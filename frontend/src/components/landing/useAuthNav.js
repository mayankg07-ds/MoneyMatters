import { useNavigate } from 'react-router-dom';
import { useAuth, useClerk } from '@clerk/react';

/**
 * Landing-page navigation that respects auth state.
 * - Signed in: navigate straight to `path`.
 * - Signed out: open Clerk's sign-in (or sign-up) modal, then land on `path` afterwards.
 */
export function useAuthNav() {
    const navigate = useNavigate();
    const { isSignedIn } = useAuth();
    const clerk = useClerk();

    const goTo = (path, { signUp = false } = {}) => {
        if (isSignedIn) {
            navigate(path);
            return;
        }
        const redirects = {
            forceRedirectUrl: path,
            signInForceRedirectUrl: path,
            signUpForceRedirectUrl: path,
        };
        if (signUp) clerk.openSignUp(redirects);
        else clerk.openSignIn(redirects);
    };

    return { goTo, isSignedIn };
}

export const scrollToSection = (id) =>
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
