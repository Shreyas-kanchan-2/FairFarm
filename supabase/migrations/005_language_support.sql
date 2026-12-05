-- Allow all ten supported interface languages on existing profile tables.
ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS profiles_preferred_language_check;

ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_preferred_language_check
    CHECK (preferred_language IN ('en', 'hi', 'kn', 'ta', 'te', 'ml', 'gu', 'bn', 'mr', 'pa'));
