import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout } from 'lucide-react';
import { useAuth, needsOnboardingFor } from '../context/AuthContext';

// Google sends the user back here after they pick their account.
export const AuthCallbackPage: React.FC = () => {
  const { syncSession } = useAuth();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    // Errors from Google/Supabase arrive in the URL (query or #hash)
    const params = new URLSearchParams(window.location.search || window.location.hash.replace(/^#/, ''));
    const urlError = params.get('error_description') || params.get('error');
    if (urlError) {
      setErrorMsg(urlError.replace(/\+/g, ' '));
      return;
    }

    let attempts = 0;
    const finish = async () => {
      const profile = await syncSession();
      if (profile) {
        if (needsOnboardingFor(profile)) {
          navigate('/onboarding', { replace: true });
        } else {
          navigate(profile.role === 'farmer' ? '/farmer/dashboard' : '/buyer/dashboard', { replace: true });
        }
        return;
      }
      // Supabase may still be reading the session from the URL; retry briefly
      attempts += 1;
      if (attempts < 6) {
        setTimeout(finish, 500);
      } else {
        setErrorMsg('We could not finish signing you in. Please try again.');
      }
    };
    finish();
  }, [navigate, syncSession]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="max-w-sm w-full text-center bg-white p-8 rounded-2xl shadow-sm border border-cream-200">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-700">
          <Sprout className="h-7 w-7 text-gold-300" />
        </div>
        {errorMsg ? (
          <>
            <h2 className="mt-4 text-lg font-black text-forest-950">Sign-in did not complete</h2>
            <p className="mt-2 text-xs text-rose-700">{errorMsg}</p>
            <Link to="/login" className="mt-4 inline-block text-sm font-bold text-forest-800 hover:underline">
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            <h2 className="mt-4 text-lg font-black text-forest-950">Signing you in…</h2>
            <p className="mt-2 text-xs text-forest-700">Loading your FairFarm account.</p>
          </>
        )}
      </div>
    </div>
  );
};
