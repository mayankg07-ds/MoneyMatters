import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { stopDemoTour } from '../demo/demoTour';
import { Show, SignInButton, SignUpButton, UserButton } from '@clerk/react';

import LandingNavbar from '../components/landing/LandingNavbar';
import LandingHero from '../components/landing/LandingHero';
import LandingTicker from '../components/landing/LandingTicker';
import LandingCalculators from '../components/landing/LandingCalculators';
import LandingPortfolio from '../components/landing/LandingPortfolio';
import LandingHowItWorks from '../components/landing/LandingHowItWorks';
import LandingStatsBar from '../components/landing/LandingStatsBar';
import LandingFinalCTA from '../components/landing/LandingFinalCTA';
import LandingFooter from '../components/landing/LandingFooter';

import './Landing.css';

export default function Login() {
    const navigate = useNavigate();

    // Coming back to the landing page ends any running demo walkthrough
    useEffect(() => { stopDemoTour(); }, []);

    // Post-sign-in destination is set per button via Clerk's forceRedirectUrl
    // (navbar → /dashboard, calculator cards → that calculator, etc.).
    // Users who are already signed in can browse the landing page freely.

    // Clerk sign-in slot rendered inside LandingNavbar
    const clerkSignInSlot = (
        <>
            <Show when="signed-out">
                <div style={{ display: 'flex', gap: '12px' }}>
                    <SignInButton mode="modal" forceRedirectUrl="/dashboard" signUpForceRedirectUrl="/dashboard">
                        <button
                            className="land-btn land-btn-ghost"
                            style={{ padding: '10px 22px', fontSize: '14px' }}
                        >
                            Sign In
                        </button>
                    </SignInButton>
                    <SignUpButton mode="modal" forceRedirectUrl="/dashboard" signInForceRedirectUrl="/dashboard">
                        <button
                            className="land-btn land-btn-primary"
                            style={{ padding: '10px 22px', fontSize: '14px' }}
                        >
                            Sign Up
                        </button>
                    </SignUpButton>
                </div>
            </Show>
            <Show when="signed-in">
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <button
                        className="land-btn land-btn-primary"
                        style={{ padding: '10px 22px', fontSize: '14px' }}
                        onClick={() => navigate('/dashboard')}
                    >
                        Go to Dashboard
                    </button>
                    <UserButton afterSignOutUrl="/" />
                </div>
            </Show>
        </>
    );

    return (
        <div className="landing-page-wrapper">
            <LandingNavbar onSignInClick={null} clerkSignInSlot={clerkSignInSlot} />

            <main>
                <LandingHero />
                <LandingTicker />
                <LandingCalculators />
                <LandingPortfolio />
                <LandingHowItWorks />
                <LandingStatsBar />
                <LandingFinalCTA />
            </main>

            <LandingFooter />
        </div>
    );
}
