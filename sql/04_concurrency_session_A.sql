/*
GEPPETTO | Squad 15 | Lab 3
04_concurrency_session_A.sql

Run in Workbench connection A after the DDL and seed.
Execute through the final SELECT, then STOP with the transaction OPEN.
Run Session B. Once B is waiting, return here and execute ROLLBACK;
*/
USE geppetto;
START TRANSACTION;

-- Lock the oldest eligible Oak Wood shipment.
SELECT shipment_id INTO @locked_shipment_id
FROM Shipments
WHERE material_id=1 AND qty_remaining>0
ORDER BY received_at,shipment_id
LIMIT 1
FOR UPDATE;

-- Simulate allocating 2 units while holding the row lock.
UPDATE Shipments
SET qty_remaining=qty_remaining-2.000
WHERE shipment_id=@locked_shipment_id;

-- Session A sees its own uncommitted update.
SELECT shipment_id,material_id,qty_remaining
FROM Shipments
WHERE shipment_id=@locked_shipment_id;

-- STOP. Do not commit/rollback until Session B is waiting.
-- Then execute manually in A: ROLLBACK;
