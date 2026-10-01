ALTER TABLE public.knowledge_base
  ADD COLUMN IF NOT EXISTS scam_type text,
  ADD COLUMN IF NOT EXISTS examples text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS embedding extensions.vector(3072),
  ADD COLUMN IF NOT EXISTS embedding_model text;
CREATE UNIQUE INDEX IF NOT EXISTS knowledge_base_slug_key ON public.knowledge_base(slug);
GRANT SELECT ON public.knowledge_base TO anon, authenticated;
GRANT ALL ON public.knowledge_base TO service_role;

CREATE OR REPLACE FUNCTION public.match_knowledge_base(query_embedding extensions.vector(3072), match_count integer DEFAULT 3, min_similarity double precision DEFAULT 0.5)
RETURNS TABLE(id uuid, slug text, title text, scam_type text, description text, warning_signs text[], recommendations text[], source text, source_url text, verified boolean, similarity double precision)
LANGUAGE sql STABLE SET search_path TO 'public', 'extensions'
AS $$
  SELECT k.id, k.slug, k.title, COALESCE(k.scam_type, k.category), k.description, k.warning_signs, k.recommendations,
         k.source, k.source_url, k.verified, 1 - (k.embedding <=> query_embedding) AS similarity
  FROM public.knowledge_base k
  WHERE k.embedding IS NOT NULL AND 1 - (k.embedding <=> query_embedding) >= min_similarity
  ORDER BY k.verified DESC, k.embedding <=> query_embedding
  LIMIT match_count
$$;
GRANT EXECUTE ON FUNCTION public.match_knowledge_base(extensions.vector, integer, double precision) TO authenticated, service_role;