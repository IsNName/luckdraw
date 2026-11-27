-- Lucky Draw – Premium Gift Ceremony
-- PostgreSQL / Supabase Realtime Schema & Row Level Security

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Participants
CREATE TABLE IF NOT EXISTS public.participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'General',
  employee_code TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT participants_name_unique UNIQUE (name)
);

-- 2. Prizes
CREATE TABLE IF NOT EXISTS public.prizes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  value_text TEXT NOT NULL DEFAULT '',
  value_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  image_url TEXT NOT NULL DEFAULT '',
  total_qty INTEGER NOT NULL CHECK (total_qty >= 0),
  remaining_qty INTEGER NOT NULL CHECK (remaining_qty >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Winners History
CREATE TABLE IF NOT EXISTS public.winners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draw_batch_id UUID NOT NULL,
  participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  participant_name TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'General',
  prize_id UUID NOT NULL REFERENCES public.prizes(id) ON DELETE CASCADE,
  prize_name TEXT NOT NULL,
  prize_value_text TEXT NOT NULL DEFAULT '',
  drawn_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Singleton Draw Control State (Synced in Realtime to /display)
CREATE TABLE IF NOT EXISTS public.draw_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  status TEXT NOT NULL DEFAULT 'idle' CHECK (status IN ('idle', 'spinning', 'celebrating')),
  active_prize_id UUID REFERENCES public.prizes(id) ON DELETE SET NULL,
  selected_prize_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  winner_count_per_draw INTEGER NOT NULL DEFAULT 1,
  eligible_group TEXT NOT NULL DEFAULT 'ALL',
  prevent_repeat_winners BOOLEAN NOT NULL DEFAULT TRUE,
  current_spin_id UUID,
  spin_started_at BIGINT,
  spin_duration_ms INTEGER NOT NULL DEFAULT 6000,
  target_participant_id UUID REFERENCES public.participants(id) ON DELETE SET NULL,
  wheel_candidate_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  batch_winners JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Singleton Event Settings
CREATE TABLE IF NOT EXISTS public.app_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  event_name TEXT NOT NULL DEFAULT 'Lucky Draw – Premium Gift Ceremony',
  event_subtitle TEXT NOT NULL DEFAULT 'Annual Gala & Celebration 2026',
  logo_url TEXT NOT NULL DEFAULT '',
  primary_color TEXT NOT NULL DEFAULT '#0F5B46',
  deep_color TEXT NOT NULL DEFAULT '#0B3D32',
  accent_color TEXT NOT NULL DEFAULT '#D6B45C',
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  confetti_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  spin_duration_seconds INTEGER NOT NULL DEFAULT 6,
  show_previous_winners BOOLEAN NOT NULL DEFAULT TRUE,
  allow_display_start BOOLEAN NOT NULL DEFAULT TRUE,
  prevent_repeat_winners BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (Public Display = Read Only, Authenticated Admin = Full Write)
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prizes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.winners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.draw_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read participants" ON public.participants FOR SELECT USING (true);
CREATE POLICY "Admin write participants" ON public.participants FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public read prizes" ON public.prizes FOR SELECT USING (true);
CREATE POLICY "Admin write prizes" ON public.prizes FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public read winners" ON public.winners FOR SELECT USING (true);
CREATE POLICY "Admin write winners" ON public.winners FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public read draw_state" ON public.draw_state FOR SELECT USING (true);
CREATE POLICY "Admin write draw_state" ON public.draw_state FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Public read settings" ON public.app_settings FOR SELECT USING (true);
CREATE POLICY "Admin write settings" ON public.app_settings FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Enable Supabase Realtime publications
ALTER PUBLICATION supabase_realtime ADD TABLE public.participants, public.prizes, public.winners, public.draw_state, public.app_settings;

