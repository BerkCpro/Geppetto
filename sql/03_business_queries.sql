/*
GEPPETTO | Squad 15 | Lab 3
03_business_queries.sql
Run after 01_schema_ddl.sql and 02_data_seed.sql.
MySQL 8.0+.
*/

USE geppetto;

-- Q1. Customer value and payment position.
-- Joins customer, quotation, order and live balance view; aggregate per customer.
SELECT
    c.customer_id,
    c.full_name,
    COUNT(DISTINCT o.order_id) AS order_count,
    ROUND(SUM(t.total_price),2) AS quoted_order_value,
    ROUND(SUM(COALESCE(b.paid_amount,0)),2) AS amount_paid,
    ROUND(SUM(COALESCE(b.outstanding_balance,0)),2) AS outstanding_balance
FROM Customers c
JOIN Quotations q ON q.customer_id=c.customer_id
JOIN Orders o ON o.quotation_id=q.quotation_id
JOIN v_quotation_totals t ON t.quotation_id=q.quotation_id
LEFT JOIN v_order_balance b ON b.order_id=o.order_id
GROUP BY c.customer_id,c.full_name
ORDER BY quoted_order_value DESC;

-- Q2. Product performance: number of orders, average order value and revenue.
-- Includes products with no orders via LEFT JOIN.
SELECT
    p.product_id,
    p.name AS product_name,
    COUNT(o.order_id) AS order_count,
    ROUND(AVG(t.total_price),2) AS average_order_value,
    ROUND(SUM(CASE WHEN o.status <> 'CANCELLED' THEN t.total_price ELSE 0 END),2)
        AS non_cancelled_order_value
FROM Products p
LEFT JOIN Quotations q ON q.product_id=p.product_id
LEFT JOIN Orders o ON o.quotation_id=q.quotation_id
LEFT JOIN v_quotation_totals t ON t.quotation_id=q.quotation_id
GROUP BY p.product_id,p.name
ORDER BY non_cancelled_order_value DESC;

-- Q3. Monthly order trend using a CTE and LAG window function.
WITH monthly_sales AS (
    SELECT
        DATE_FORMAT(q.issued_at,'%Y-%m') AS sales_month,
        COUNT(o.order_id) AS orders_created,
        ROUND(SUM(t.total_price),2) AS quotation_value
    FROM Quotations q
    JOIN Orders o ON o.quotation_id=q.quotation_id
    JOIN v_quotation_totals t ON t.quotation_id=q.quotation_id
    GROUP BY DATE_FORMAT(q.issued_at,'%Y-%m')
),
trend AS (
    SELECT
        sales_month,
        orders_created,
        quotation_value,
        LAG(quotation_value) OVER (ORDER BY sales_month) AS previous_month_value
    FROM monthly_sales
)
SELECT
    sales_month,
    orders_created,
    quotation_value,
    previous_month_value,
    CASE
        WHEN previous_month_value IS NULL OR previous_month_value=0 THEN NULL
        ELSE ROUND((quotation_value-previous_month_value)/previous_month_value*100,2)
    END AS month_over_month_pct
FROM trend
ORDER BY sales_month;

-- Q4. Rank customers by lifetime order value with a window function.
WITH customer_value AS (
    SELECT
        c.customer_id,
        c.full_name,
        COUNT(o.order_id) AS order_count,
        SUM(t.total_price) AS lifetime_order_value
    FROM Customers c
    JOIN Quotations q ON q.customer_id=c.customer_id
    JOIN Orders o ON o.quotation_id=q.quotation_id
    JOIN v_quotation_totals t ON t.quotation_id=q.quotation_id
    WHERE o.status <> 'CANCELLED'
    GROUP BY c.customer_id,c.full_name
)
SELECT
    customer_id,
    full_name,
    order_count,
    ROUND(lifetime_order_value,2) AS lifetime_order_value,
    DENSE_RANK() OVER (ORDER BY lifetime_order_value DESC) AS value_rank
FROM customer_value
ORDER BY value_rank,customer_id;

-- Q5. Material stock and replenishment exposure.
-- v_material_stock dynamically sums shipment balances; no stock total is stored in Materials.
SELECT
    ms.material_id,
    ms.name,
    ms.unit,
    ms.stock_qty,
    ms.restock_qty,
    ms.restock_date,
    CASE
        WHEN ms.stock_qty=0 THEN 'OUT OF STOCK'
        WHEN ms.restock_qty IS NOT NULL AND ms.stock_qty < ms.restock_qty THEN 'REORDER'
        ELSE 'SUFFICIENT'
    END AS stock_status
FROM v_material_stock ms
ORDER BY
    CASE
        WHEN ms.stock_qty=0 THEN 1
        WHEN ms.restock_qty IS NOT NULL AND ms.stock_qty < ms.restock_qty THEN 2
        ELSE 3
    END,
    ms.name;

-- Q6. Orders with payment coverage and operational status.
-- Uses v_order_balance to avoid duplicating payment aggregation logic.
SELECT
    o.order_id,
    o.status,
    c.full_name AS customer,
    p.name AS product,
    b.total_price,
    b.paid_amount,
    b.refunded_amount,
    b.outstanding_balance,
    ROUND(100*b.paid_amount/NULLIF(b.total_price,0),2) AS payment_coverage_pct
FROM Orders o
JOIN Quotations q ON q.quotation_id=o.quotation_id
JOIN Customers c ON c.customer_id=q.customer_id
JOIN Products p ON p.product_id=q.product_id
JOIN v_order_balance b ON b.order_id=o.order_id
ORDER BY payment_coverage_pct DESC,o.order_id;

-- Q7. Quotation option mix and customization revenue contribution.
SELECT
    p.name AS product_name,
    co.option_group,
    co.option_value,
    COUNT(*) AS times_selected,
    ROUND(SUM(qo.extra_cost_at_quote),2) AS total_customization_value
FROM QuotationOptions qo
JOIN Quotations q ON q.quotation_id=qo.quotation_id
JOIN Products p ON p.product_id=q.product_id
JOIN CustomizationOptions co ON co.option_id=qo.option_id
GROUP BY p.name,co.option_group,co.option_value
ORDER BY total_customization_value DESC,times_selected DESC;

-- Q8. Detect orders whose deposit is below the 30% threshold.
-- The overdue view filters for confirmed orders beyond the five-day deadline.
SELECT
    order_id,
    customer_id,
    accepted_at,
    deposit_due_at,
    total_price,
    deposit_paid,
    ROUND(total_price*0.30,2) AS required_deposit,
    ROUND(GREATEST(total_price*0.30-deposit_paid,0),2) AS deposit_shortfall
FROM v_overdue_deposits
ORDER BY deposit_due_at;

-- Q9. Order status audit trail: show transitions chronologically.
SELECT
    h.order_id,
    h.from_status,
    h.to_status,
    h.changed_at,
    ROW_NUMBER() OVER (PARTITION BY h.order_id ORDER BY h.changed_at,h.history_id)
        AS transition_number
FROM OrderStatusHistory h
ORDER BY h.order_id,transition_number;

-- Q10. Concurrency & Race Condition Control (InnoDB Row-Level Locking).
-- Serializes concurrent production allocations on the oldest Oak Wood shipment lot
-- using START TRANSACTION + SELECT ... FOR UPDATE + COMMIT.
-- (Uses SAVEPOINT to keep seed quantities intact on repeated analytical runs;
--  for two-session blocking demonstration see 04_concurrency_session_A.sql / B.sql.)
START TRANSACTION;

SELECT shipment_id, qty_remaining
INTO @locked_shipment_id, @locked_qty
FROM Shipments
WHERE material_id = 1 AND qty_remaining >= 2.000
ORDER BY received_at ASC, shipment_id ASC
LIMIT 1
FOR UPDATE;

SAVEPOINT sp_demo_allocation;

UPDATE Shipments
SET qty_remaining = qty_remaining - 2.000
WHERE shipment_id = @locked_shipment_id;

SELECT shipment_id, material_id, @locked_qty AS qty_before_lock, qty_remaining AS qty_during_tx
FROM Shipments
WHERE shipment_id = @locked_shipment_id;

ROLLBACK TO SAVEPOINT sp_demo_allocation;
COMMIT;
