-- Run this in Supabase Dashboard > SQL Editor

-- Staff ratings table
CREATE TABLE IF NOT EXISTS public.staff_ratings (
  id            uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  staff_id      uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  assignment_id uuid REFERENCES public.assignments(id) ON DELETE CASCADE NOT NULL,
  rated_by      uuid REFERENCES public.profiles(id),
  rating        int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  note          text,
  created_at    timestamptz DEFAULT now(),
  UNIQUE (staff_id, assignment_id)
);

ALTER TABLE public.staff_ratings ENABLE ROW LEVEL SECURITY;

-- Admins can do everything
CREATE POLICY "Ratings: admin all" ON public.staff_ratings
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Staff can read their own ratings
CREATE POLICY "Ratings: staff read own" ON public.staff_ratings
  FOR SELECT USING (staff_id = auth.uid());
