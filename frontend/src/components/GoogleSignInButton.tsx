import React, { useState } from 'react';
import { LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

interface GoogleSignInButtonProps {
  label?: string;
  onError?: (message: string) => void;
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  label = 'Continue with Google',
  onError,
}) => {
  const { loginWithGoogle } = useAuth();
  const [isRedirecting, setIsRedirecting] = useState(false);

  if (!isSupabaseConfigured()) return null;

  const handleClick = async () => {
    setIsRedirecting(true);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setIsRedirecting(false);
      onError?.(err?.message || 'Could not start Google sign-in. Please try again.');
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isRedirecting}
      className="w-full flex items-center justify-center gap-2 rounded-xl border border-cream-300 bg-white py-2.5 text-sm font-bold text-forest-900 hover:bg-cream-50 transition active:scale-95 disabled:opacity-60"
    >
      <LogIn className="h-4 w-4 text-forest-700" />
      {isRedirecting ? 'Opening Google…' : label}
    </button>
  );
};
