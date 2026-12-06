import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Sprout, UserCheck, Store, User, Phone, MapPin, Building, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// One-time setup for new real accounts (e.g. first Google sign-in):
// choose Farmer or Buyer and add contact details.
export const OnboardingPage: React.FC = () => {
  const { user, isLoading, isRealAccount, needsOnboarding, completeOnboarding } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<'farmer' | 'buyer' | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || (user.full_name && user.full_name !== 'User' ? user.full_name : ''));
      setPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  if (isLoading) return null;
  if (!user || !isRealAccount) return <Navigate to="/login" replace />;
  if (!needsOnboarding) {
    return <Navigate to={user.role === 'farmer' ? '/farmer/dashboard' : '/buyer/dashboard'} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role) {
      setErrorMsg('Please choose whether you are a Farmer or a Buyer.');
      return;
    }
    if (!fullName.trim() || !location.trim()) {
      setErrorMsg('Please enter your name and location.');
      return;
    }
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const updated = await completeOnboarding({
        role,
        full_name: fullName,
        phone,
        location,
        business_name: businessName,
      });
      navigate(updated.role === 'farmer' ? '/farmer/dashboard' : '/buyer/dashboard', { replace: true });
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || err?.message || 'Could not save your details. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const roleButton = (value: 'farmer' | 'buyer', title: string, subtitle: string, Icon: typeof UserCheck) => (
    <button
      type="button"
      onClick={() => setRole(value)}
      aria-pressed={role === value}
      className={`flex flex-col items-center justify-center rounded-xl p-4 text-sm font-bold transition border-2 ${
        role === value
          ? 'border-forest-700 bg-forest-700 text-cream-50'
          : 'border-cream-300 bg-white text-forest-900 hover:border-forest-400'
      }`}
    >
      <Icon className={`h-6 w-6 mb-1 ${role === value ? 'text-gold-300' : 'text-forest-700'}`} />
      {title}
      <span className={`text-[11px] font-normal ${role === value ? 'text-forest-100' : 'text-forest-600'}`}>
        {subtitle}
      </span>
    </button>
  );

  const inputClass =
    'w-full rounded-lg border border-cream-300 pl-10 pr-3.5 py-2 text-sm text-forest-950 focus:border-forest-600 focus:outline-hidden focus:ring-1 focus:ring-forest-600';

  return (
    <div className="min-h-screen flex items-center justify-center bg-cream-50 px-4 py-12">
      <div className="max-w-md w-full space-y-6 bg-white p-8 rounded-2xl shadow-sm border border-cream-200">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-700">
            <Sprout className="h-7 w-7 text-gold-300" />
          </div>
          <h2 className="mt-4 text-2xl font-black text-forest-950">Set up your account</h2>
          <p className="mt-1 text-xs text-forest-700">One quick step before you start.</p>
        </div>

        {errorMsg && (
          <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800 border border-rose-200 font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="block text-xs font-semibold text-forest-900 mb-2">I am a…</p>
            <div className="grid grid-cols-2 gap-3">
              {roleButton('farmer', 'Farmer', 'I sell my harvest', UserCheck)}
              {roleButton('buyer', 'Buyer', 'I buy produce', Store)}
            </div>
          </div>

          <div className="relative">
            <User className="absolute left-3.5 top-2.5 h-4 w-4 text-forest-600" />
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name" aria-label="Full name" className={inputClass} />
          </div>
          <div className="relative">
            <Phone className="absolute left-3.5 top-2.5 h-4 w-4 text-forest-600" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (e.g. +91 98765 43210)" aria-label="Phone" className={inputClass} />
          </div>
          <div className="relative">
            <MapPin className="absolute left-3.5 top-2.5 h-4 w-4 text-forest-600" />
            <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Village / town, district, state" aria-label="Location" className={inputClass} />
          </div>
          <div className="relative">
            <Building className="absolute left-3.5 top-2.5 h-4 w-4 text-forest-600" />
            <input
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder={role === 'buyer' ? 'Business name (shop, hotel…)' : 'Farm name (optional)'}
              aria-label="Business or farm name"
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-forest-700 py-2.5 text-sm font-bold text-cream-50 hover:bg-forest-800 transition active:scale-95 disabled:opacity-50"
          >
            {isSubmitting ? 'Saving…' : 'Continue'} <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
