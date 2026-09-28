CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE TABLE public.protection_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  service text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'Disabled',
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, service)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.protection_settings TO authenticated;
GRANT ALL ON public.protection_settings TO service_role;
ALTER TABLE public.protection_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own protection settings" ON public.protection_settings FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.scan_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES public.scans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  agent text NOT NULL,
  status text NOT NULL DEFAULT 'completed',
  score integer,
  summary text,
  findings jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX scan_agents_scan_idx ON public.scan_agents(scan_id);
GRANT SELECT, INSERT, DELETE ON public.scan_agents TO authenticated;
GRANT ALL ON public.scan_agents TO service_role;
ALTER TABLE public.scan_agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own scan agents select" ON public.scan_agents FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own scan agents insert" ON public.scan_agents FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.scans s WHERE s.id = scan_id AND s.user_id = auth.uid()));
CREATE POLICY "own scan agents delete" ON public.scan_agents FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.scan_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES public.scans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  kind text NOT NULL,
  label text NOT NULL,
  detail text,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX scan_evidence_scan_idx ON public.scan_evidence(scan_id);
GRANT SELECT, INSERT, DELETE ON public.scan_evidence TO authenticated;
GRANT ALL ON public.scan_evidence TO service_role;
ALTER TABLE public.scan_evidence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own scan evidence select" ON public.scan_evidence FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own scan evidence insert" ON public.scan_evidence FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.scans s WHERE s.id = scan_id AND s.user_id = auth.uid()));
CREATE POLICY "own scan evidence delete" ON public.scan_evidence FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.background_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  source text,
  content_hash text,
  result text NOT NULL DEFAULT 'pending',
  risk_level text,
  action text,
  deep_analysis boolean NOT NULL DEFAULT false,
  scan_id uuid REFERENCES public.scans(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX background_events_user_idx ON public.background_events(user_id, created_at DESC);
CREATE INDEX background_events_hash_idx ON public.background_events(user_id, content_hash);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.background_events TO authenticated;
GRANT ALL ON public.background_events TO service_role;
ALTER TABLE public.background_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own background events" ON public.background_events FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.report_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'file',
  storage_path text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX report_evidence_report_idx ON public.report_evidence(report_id);
GRANT SELECT, INSERT, DELETE ON public.report_evidence TO authenticated;
GRANT ALL ON public.report_evidence TO service_role;
ALTER TABLE public.report_evidence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own report evidence select" ON public.report_evidence FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own report evidence insert" ON public.report_evidence FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.reports r WHERE r.id = report_id AND r.user_id = auth.uid()));
CREATE POLICY "own report evidence delete" ON public.report_evidence FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.knowledge_base (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  category text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  example text,
  warning_signs text[] NOT NULL DEFAULT '{}',
  attacker_behavior text,
  recommendations text[] NOT NULL DEFAULT '{}',
  indicators text[] NOT NULL DEFAULT '{}',
  source text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX knowledge_base_category_idx ON public.knowledge_base(category);
GRANT SELECT ON public.knowledge_base TO anon, authenticated;
GRANT ALL ON public.knowledge_base TO service_role;
ALTER TABLE public.knowledge_base ENABLE ROW LEVEL SECURITY;
CREATE POLICY "knowledge public read" ON public.knowledge_base FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.threat_indicators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  indicator_type text NOT NULL,
  value text NOT NULL,
  verdict text NOT NULL DEFAULT 'unknown',
  source text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (indicator_type, value, source)
);
CREATE INDEX threat_indicators_value_idx ON public.threat_indicators(indicator_type, value);
GRANT SELECT ON public.threat_indicators TO authenticated;
GRANT ALL ON public.threat_indicators TO service_role;
ALTER TABLE public.threat_indicators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "threat indicators read" ON public.threat_indicators FOR SELECT TO authenticated USING (true);

CREATE TABLE public.embeddings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_id uuid REFERENCES public.knowledge_base(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL DEFAULT 0,
  content text NOT NULL,
  embedding extensions.vector(1536),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX embeddings_knowledge_idx ON public.embeddings(knowledge_id);
CREATE INDEX embeddings_vec_idx ON public.embeddings USING hnsw (embedding extensions.vector_cosine_ops);
GRANT SELECT ON public.embeddings TO authenticated;
GRANT ALL ON public.embeddings TO service_role;
ALTER TABLE public.embeddings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "embeddings read" ON public.embeddings FOR SELECT TO authenticated USING (true);

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions(user_id);
GRANT SELECT, INSERT, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own push subs" ON public.push_subscriptions FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS scans_user_created_idx ON public.scans(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS alerts_user_created_idx ON public.alerts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reports_user_created_idx ON public.reports(user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.match_knowledge(query_embedding extensions.vector(1536), match_count int DEFAULT 5)
RETURNS TABLE (knowledge_id uuid, content text, similarity float)
LANGUAGE sql STABLE SET search_path = public, extensions AS $$
  SELECT e.knowledge_id, e.content, 1 - (e.embedding <=> query_embedding) AS similarity
  FROM public.embeddings e WHERE e.embedding IS NOT NULL
  ORDER BY e.embedding <=> query_embedding LIMIT match_count
$$;
GRANT EXECUTE ON FUNCTION public.match_knowledge TO authenticated;