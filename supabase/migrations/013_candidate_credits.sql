-- =============================================================================
-- 013: RozgarX Credits (closed-loop, tools-only)
--
-- Credits can ONLY be spent on RozgarX's own career tools (resume review,
-- ATS check, translation, mock interview). They have no cash value, cannot be
-- transferred between users, cannot be withdrawn, and never affect hiring.
-- Searching, viewing employers, applying and HR chat stay free.
--
-- Every change is an append-only ledger row. Balance is computed FIFO:
-- spends consume the credits that expire soonest; expired credits drop out.
-- Only the server (service role) can write to the ledger.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.candidate_credit_ledger (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    delta       INTEGER NOT NULL CHECK (delta <> 0),
    kind        TEXT NOT NULL CHECK (kind IN ('grant', 'spend', 'refund')),
    reason      TEXT NOT NULL,
    ref         TEXT NOT NULL,
    expires_at  TIMESTAMPTZ,
    meta        JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT candidate_credit_ledger_sign CHECK (
        (kind = 'spend' AND delta < 0) OR (kind IN ('grant', 'refund') AND delta > 0)
    ),
    CONSTRAINT candidate_credit_ledger_unique_ref UNIQUE (user_id, kind, ref)
);

CREATE INDEX IF NOT EXISTS idx_candidate_credit_ledger_user
    ON public.candidate_credit_ledger (user_id, created_at DESC);

ALTER TABLE public.candidate_credit_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS candidate_credit_ledger_select_own ON public.candidate_credit_ledger;
CREATE POLICY candidate_credit_ledger_select_own ON public.candidate_credit_ledger
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

-- No insert/update/delete policies: browsers can read their own rows only.
REVOKE INSERT, UPDATE, DELETE ON public.candidate_credit_ledger FROM anon, authenticated;

-- -----------------------------------------------------------------------------
-- FIFO balance (mirrors computeCreditBalance() in src/lib/credits.ts)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.candidate_credit_balance(p_user UUID, p_at TIMESTAMPTZ DEFAULT NOW())
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    r        RECORD;
    b        JSONB;
    buckets  JSONB := '[]'::jsonb;
    next_b   JSONB;
    need     INTEGER;
    amt      INTEGER;
    take     INTEGER;
    total    INTEGER := 0;
BEGIN
    FOR r IN
        SELECT delta, kind, expires_at, created_at
        FROM public.candidate_credit_ledger
        WHERE user_id = p_user AND created_at <= p_at
        ORDER BY created_at, id
    LOOP
        IF r.delta > 0 THEN
            buckets := buckets || jsonb_build_array(jsonb_build_object('a', r.delta, 'e', r.expires_at));
        ELSE
            need := -r.delta;
            -- keep buckets still valid at the time of the spend, soonest expiry first
            SELECT COALESCE(jsonb_agg(x ORDER BY (x->>'e')::timestamptz NULLS LAST), '[]'::jsonb)
              INTO buckets
              FROM jsonb_array_elements(buckets) AS x
             WHERE (x->>'e') IS NULL OR (x->>'e')::timestamptz > r.created_at;

            next_b := '[]'::jsonb;
            FOR b IN SELECT * FROM jsonb_array_elements(buckets) LOOP
                amt := (b->>'a')::int;
                take := LEAST(need, amt);
                need := need - take;
                IF amt - take > 0 THEN
                    next_b := next_b || jsonb_build_array(jsonb_build_object('a', amt - take, 'e', b->'e'));
                END IF;
            END LOOP;
            buckets := next_b;
        END IF;
    END LOOP;

    SELECT COALESCE(SUM((x->>'a')::int), 0)
      INTO total
      FROM jsonb_array_elements(buckets) AS x
     WHERE (x->>'e') IS NULL OR (x->>'e')::timestamptz > p_at;

    RETURN total;
END;
$$;

-- -----------------------------------------------------------------------------
-- Grant credits (idempotent per ref, e.g. payment order id or 'signup_bonus')
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.grant_candidate_credits(
    p_user UUID,
    p_amount INTEGER,
    p_reason TEXT,
    p_ref TEXT,
    p_expires_at TIMESTAMPTZ DEFAULT NULL,
    p_kind TEXT DEFAULT 'grant',
    p_meta JSONB DEFAULT '{}'::jsonb
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    inserted_rows INTEGER;
BEGIN
    IF p_amount <= 0 THEN
        RAISE EXCEPTION 'INVALID_AMOUNT';
    END IF;
    IF p_kind NOT IN ('grant', 'refund') THEN
        RAISE EXCEPTION 'INVALID_KIND';
    END IF;

    INSERT INTO public.candidate_credit_ledger (user_id, delta, kind, reason, ref, expires_at, meta)
    VALUES (p_user, p_amount, p_kind, p_reason, p_ref, p_expires_at, COALESCE(p_meta, '{}'::jsonb))
    ON CONFLICT (user_id, kind, ref) DO NOTHING;

    GET DIAGNOSTICS inserted_rows = ROW_COUNT;
    RETURN inserted_rows > 0;
END;
$$;

-- -----------------------------------------------------------------------------
-- Spend credits atomically. Serialised per user with an advisory lock so two
-- requests can never overspend. Raises INSUFFICIENT_CREDITS / DUPLICATE_SPEND.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.spend_candidate_credits(
    p_user UUID,
    p_amount INTEGER,
    p_reason TEXT,
    p_ref TEXT,
    p_meta JSONB DEFAULT '{}'::jsonb
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    bal INTEGER;
BEGIN
    IF p_amount <= 0 THEN
        RAISE EXCEPTION 'INVALID_AMOUNT';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('rozgarx_credits:' || p_user::text));

    IF EXISTS (
        SELECT 1 FROM public.candidate_credit_ledger
        WHERE user_id = p_user AND kind = 'spend' AND ref = p_ref
    ) THEN
        RAISE EXCEPTION 'DUPLICATE_SPEND';
    END IF;

    bal := public.candidate_credit_balance(p_user, NOW());
    IF bal < p_amount THEN
        RAISE EXCEPTION 'INSUFFICIENT_CREDITS';
    END IF;

    INSERT INTO public.candidate_credit_ledger (user_id, delta, kind, reason, ref, meta)
    VALUES (p_user, -p_amount, 'spend', p_reason, p_ref, COALESCE(p_meta, '{}'::jsonb));

    RETURN bal - p_amount;
END;
$$;

-- Only the server may call these.
REVOKE ALL ON FUNCTION public.candidate_credit_balance(UUID, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.grant_candidate_credits(UUID, INTEGER, TEXT, TEXT, TIMESTAMPTZ, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.spend_candidate_credits(UUID, INTEGER, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.candidate_credit_balance(UUID, TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION public.grant_candidate_credits(UUID, INTEGER, TEXT, TEXT, TIMESTAMPTZ, TEXT, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.spend_candidate_credits(UUID, INTEGER, TEXT, TEXT, JSONB) TO service_role;
