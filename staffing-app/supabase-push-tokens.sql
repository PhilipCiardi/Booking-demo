-- Run this in Supabase Dashboard > SQL Editor

-- Add push token column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS push_token TEXT;
