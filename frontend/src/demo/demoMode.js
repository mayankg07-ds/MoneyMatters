import { useUser } from '@clerk/react';

/**
 * Demo mode: lets visitors explore the app without signing in.
 * The flag lives in sessionStorage, so it ends when the tab closes.
 * While it is on, services/api.js serves portfolio data from a private
 * in-browser sandbox (see demoAdapter.js) instead of the backend.
 */
const DEMO_KEY = 'mm.demo';
export const DEMO_STORE_KEY = 'mm.demo.store.v2';
export const DEMO_TOUR_KEY = 'mm.demo.tourSeen';

export const isDemo = () => sessionStorage.getItem(DEMO_KEY) === '1';

/** Called by "Try Live Demo": always (re)plays the walkthrough on the dashboard. */
export function enterDemo() {
    sessionStorage.setItem(DEMO_KEY, '1');
    sessionStorage.removeItem(DEMO_TOUR_KEY);
}

export function exitDemo() {
    sessionStorage.removeItem(DEMO_KEY);
    sessionStorage.removeItem(DEMO_STORE_KEY);
    sessionStorage.removeItem(DEMO_TOUR_KEY);
}

export const DEMO_USER = {
    id: 'demo-user',
    firstName: 'Demo',
    lastName: 'Investor',
    fullName: 'Demo Investor',
    username: 'demo',
    hasImage: false,
    imageUrl: null,
    primaryEmailAddress: { emailAddress: 'demo@moneymatters.app' },
    primaryPhoneNumber: null,
};

/** Drop-in for Clerk's useUser(): returns the demo persona while in demo mode. */
export function useAppUser() {
    const clerk = useUser();
    if (isDemo()) return { user: DEMO_USER, isLoaded: true, isSignedIn: true };
    return clerk;
}
