-- Cleanup: Remove stale plans that were inserted by old migrations/seeds.
-- The canonical plans are only: basic_communication and premium_communication
-- (created by migration 20260319300000_two_plans_dual_currency.sql).

-- Delete any non-custom plans that are NOT the two canonical ones.
-- First detach any schools referencing plans about to be deleted.
UPDATE saas_schools
SET plan_id = (SELECT id FROM saas_plans WHERE slug = 'basic_communication' LIMIT 1)
WHERE plan_id IS NOT NULL
  AND plan_id IN (
    SELECT id FROM saas_plans
    WHERE slug NOT IN ('basic_communication', 'premium_communication')
      AND (is_custom = false OR is_custom IS NULL)
  );

UPDATE saas_subscriptions
SET plan_id = (SELECT id FROM saas_plans WHERE slug = 'basic_communication' LIMIT 1)
WHERE plan_id IS NOT NULL
  AND plan_id IN (
    SELECT id FROM saas_plans
    WHERE slug NOT IN ('basic_communication', 'premium_communication')
      AND (is_custom = false OR is_custom IS NULL)
  );

-- Now safely delete the stale plans
DELETE FROM saas_plans
WHERE slug NOT IN ('basic_communication', 'premium_communication')
  AND (is_custom = false OR is_custom IS NULL);

-- Ensure the two canonical plans are active
UPDATE saas_plans SET is_active = true
WHERE slug IN ('basic_communication', 'premium_communication');
