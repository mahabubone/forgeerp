-- Registry of demo organizations currently being torn down. Used solely by the
-- append-only audit trigger so FK cascade nulling remains permitted during
-- demo cleanup, even when demo_workspaces cascades away in the same statement.
CREATE TABLE IF NOT EXISTS "demo_cleanup_markers" (
  "organization_id" uuid PRIMARY KEY
);

CREATE OR REPLACE FUNCTION forbid_audit_mutation() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.id = OLD.id
     AND NEW.action = OLD.action
     AND NEW.entity_type = OLD.entity_type
     AND NEW.entity_id IS NOT DISTINCT FROM OLD.entity_id
     AND NEW.summary IS NOT DISTINCT FROM OLD.summary
     AND NEW.created_at = OLD.created_at
     AND NEW.organization_id IS NULL AND OLD.organization_id IS NOT NULL
     AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
     AND EXISTS (SELECT 1 FROM demo_cleanup_markers WHERE organization_id = OLD.organization_id)
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'audit_logs is append-only';
END;
$$ LANGUAGE plpgsql;
