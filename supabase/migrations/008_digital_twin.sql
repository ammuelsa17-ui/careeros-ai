-- Create digital_twin table
CREATE TABLE IF NOT EXISTS digital_twin (
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  twin jsonb NOT NULL,
  model_used text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (user_id)
);

-- Enable Row Level Security
ALTER TABLE digital_twin ENABLE ROW LEVEL SECURITY;

-- Policy: users can select their own twin
CREATE POLICY "Allow select own digital twin" ON digital_twin
  FOR SELECT USING (auth.uid() = user_id);

-- Policy: users can upsert their own twin
CREATE POLICY "Allow upsert own digital twin" ON digital_twin
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: users can update their own twin
CREATE POLICY "Allow update own digital twin" ON digital_twin
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.digital_twin TO authenticated;
