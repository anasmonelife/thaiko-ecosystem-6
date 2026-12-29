ALTER TABLE public.customer_measurements
  ADD COLUMN IF NOT EXISTS revision_of uuid REFERENCES public.customer_measurements(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_customer_measurements_revision_of
  ON public.customer_measurements (revision_of)
  WHERE revision_of IS NOT NULL;

CREATE OR REPLACE FUNCTION public.enforce_customer_measurement_revision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  original_customer_id uuid;
  original_model_id text;
  original_model_version integer;
  original_status text;
BEGIN
  IF NEW.revision_of IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.revision_of IS DISTINCT FROM OLD.revision_of THEN
      RAISE EXCEPTION 'A measurement revision link cannot be changed after creation';
    END IF;
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL OR NOT public.is_admin_user(auth.uid()) THEN
    RAISE EXCEPTION 'Only Admin or Super Admin can create a measurement revision';
  END IF;

  IF NEW.status <> 'draft' OR NEW.approved_by IS NOT NULL OR NEW.approved_at IS NOT NULL THEN
    RAISE EXCEPTION 'A new measurement revision must begin as an unapproved draft';
  END IF;

  SELECT customer_id, model_id, model_version, status
  INTO original_customer_id, original_model_id, original_model_version, original_status
  FROM public.customer_measurements
  WHERE id = NEW.revision_of;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The original measurement for this revision was not found';
  END IF;

  IF original_status NOT IN ('submitted', 'approved') THEN
    RAISE EXCEPTION 'Only submitted or approved measurements can be revised';
  END IF;

  IF NEW.customer_id IS DISTINCT FROM original_customer_id
    OR NEW.model_id IS DISTINCT FROM original_model_id
    OR NEW.model_version IS DISTINCT FROM original_model_version THEN
    RAISE EXCEPTION 'A revision must keep the original customer and published model version';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_customer_measurement_revision ON public.customer_measurements;
CREATE TRIGGER enforce_customer_measurement_revision
  BEFORE INSERT OR UPDATE OF revision_of ON public.customer_measurements
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_customer_measurement_revision();