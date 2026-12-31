-- Keep all previous event identifiers and constraints. A single physical
-- Root event can concern distinct rule families without reusing a receipt.
BEGIN;
ALTER TABLE "GriottePhysicalEvent"
  DROP CONSTRAINT "GriottePhysicalEvent_kind_check";
ALTER TABLE "GriottePhysicalEvent"
  ADD CONSTRAINT "GriottePhysicalEvent_kind_check"
  CHECK ("kind" IN ('eclipse','root','eternal','root-outcast-r46','root-acolytes-r46','root-price-r46'));
-- Enforce at the database as well as serializable service layer.
CREATE UNIQUE INDEX "Griotte_one_open_atomic_family"
  ON "GriottePhysicalEvent" ("partyId","kind")
  WHERE "resolvedAt" IS NULL AND "kind" IN ('root-outcast-r46','root-acolytes-r46','root-price-r46');
COMMIT;
