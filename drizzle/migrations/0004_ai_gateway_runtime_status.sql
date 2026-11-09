CREATE TABLE public.ai_gateway_status (
  provider text PRIMARY KEY,
  status text NOT NULL DEFAULT 'not_tested' CHECK (status IN ('not_tested', 'available', 'unavailable', 'blocked_configuration', 'blocked_credits', 'blocked_provider', 'rate_limited', 'error')),
  model text NOT NULL,
  endpoint text NOT NULL,
  http_status integer,
  safe_message text,
  last_run_id text,
  last_success_at timestamptz,
  last_failure_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.ai_gateway_status TO service_role;
ALTER TABLE public.ai_gateway_status ENABLE ROW LEVEL SECURITY;