/*
GEPPETTO | Squad 15 | Lab 3
04_concurrency_session_B.sql

Run in Workbench connection B while Session A is still open.
This locking read should wait for Session A's FOR UPDATE lock.
After A runs ROLLBACK, B resumes and sees the original committed quantity.
*/
USE geppetto;
START TRANSACTION;

SELECT shipment_id,material_id,qty_remaining
FROM Shipments
WHERE material_id=1 AND qty_remaining>0
ORDER BY received_at,shipment_id
LIMIT 1
FOR UPDATE;

-- After the SELECT returns, finish this read-only transaction:
ROLLBACK;
