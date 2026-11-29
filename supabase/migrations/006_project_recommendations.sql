-- Create project_recommendations table
CREATE TABLE IF NOT EXISTS project_recommendations (
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  recommendations jsonb NOT NULL,
  model_used text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (user_id)
);

-- Enable Row Level Security
ALTER TABLE project_recommendations ENABLE ROW LEVEL SECURITY;

-- Policy: users can select their own recommendations
CREATE POLICY "Allow select own project recommendations" ON project_recommendations
  FOR SELECT USING (auth.uid() = user_id);

-- Policy: users can insert/upsert their own recommendations
CREATE POLICY "Allow upsert own project recommendations" ON project_recommendations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: users can update their own recommendations
CREATE POLICY "Allow update own project recommendations" ON project_recommendations
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_recommendations TO authenticated;
