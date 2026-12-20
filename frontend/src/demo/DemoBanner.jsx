import { useNavigate } from 'react-router-dom';
import { useClerk } from '@clerk/react';
import { Compass, Sparkles, X } from 'lucide-react';
import { exitDemo } from './demoMode';
import { startDemoTour, stopDemoTour } from './demoTour';
import './demo.css';

/** Slim bar shown above every page while in demo mode. */
export default function DemoBanner() {
    const navigate = useNavigate();
    const clerk = useClerk();

    const signUp = () => {
        stopDemoTour();
        // Demo mode is cleared automatically once the visitor is signed in (see AppLayout).
        clerk.openSignUp({ forceRedirectUrl: '/dashboard', signInForceRedirectUrl: '/dashboard' });
    };

    const leave = () => {
        stopDemoTour();
        exitDemo();
        navigate('/');
    };

    return (
        <div className="demo-banner" role="status">
            <span className="demo-banner-pill"><Sparkles size={13} /> Demo mode</span>
            <span className="demo-banner-text">
                You're exploring a sample portfolio. Changes are only kept in this tab.
            </span>
            <div className="demo-banner-actions">
                <button type="button" className="demo-banner-btn" onClick={() => startDemoTour(navigate)}>
                    <Compass size={14} /> Take the tour
                </button>
                <button type="button" className="demo-banner-btn demo-banner-cta" onClick={signUp}>
                    Sign up free
                </button>
                <button type="button" className="demo-banner-close" onClick={leave} title="Exit demo" aria-label="Exit demo">
                    <X size={15} />
                </button>
            </div>
        </div>
    );
}
