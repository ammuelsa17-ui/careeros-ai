-- Create progress_tracking table
CREATE TABLE IF NOT EXISTS progress_tracking (
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  progress jsonb NOT NULL,
  model_used text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (user_id)
);

-- Enable Row Level Security
ALTER TABLE progress_tracking ENABLE ROW LEVEL SECURITY;

-- Policy: users can select their own progress
CREATE POLICY "Allow select own progress" ON progress_tracking
  FOR SELECT USING (auth.uid() = user_id);

-- Policy: users can upsert their own progress
CREATE POLICY "Allow upsert own progress" ON progress_tracking
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: users can update their own progress
CREATE POLICY "Allow update own progress" ON progress_tracking
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.progress_tracking TO authenticated;
