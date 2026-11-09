CREATE TABLE public.ai_gateway_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id text,
  agent text NOT NULL,
  provider text NOT NULL,
  model text NOT NULL,
  endpoint text NOT NULL,
  status text NOT NULL CHECK (status IN ('success', 'error', 'denied', 'refused', 'invalid_output')),
  http_status integer,
  duration_ms integer NOT NULL DEFAULT 0,
  input_tokens integer,
  output_tokens integer,
  total_tokens integer,
  failure_class text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.ai_gateway_runs TO service_role;
ALTER TABLE public.ai_gateway_runs ENABLE ROW LEVEL SECURITY;
CREATE INDEX ai_gateway_runs_created_at_idx ON public.ai_gateway_runs (created_at DESC);
CREATE INDEX ai_gateway_runs_run_id_idx ON public.ai_gateway_runs (run_id) WHERE run_id IS NOT NULL;