/* GEPPETTO | Squad 15 | Lab 3
   02_data_seed.sql — 201 explicit fictional rows across 11 tables.
   Run once after 01_schema_ddl.sql on a fresh geppetto database.
   Passwords are salted PBKDF2-HMAC-SHA256 hashes; plaintexts are separate.
*/
USE geppetto;

-- 20 fictional customers. password_hash values are salted PBKDF2-HMAC-SHA256 hashes.
-- Demo plaintext credentials are stored separately in Geppetto_Demo_Passwords.txt.
-- Authentication code must verify using PBKDF2-HMAC-SHA256 (600000 iterations).
INSERT INTO Customers (customer_id, full_name, email, password_hash) VALUES
(1,'Alex Morgan','alex.morgan01@example.test','pbkdf2_sha256$600000$py0viT0HBxAw6WySEoIwyw==$oCOYxGNot/wnttXKJZEkOTp1zyeB4keMbccfP4XCtqw='),
(2,'Jordan Lee','jordan.lee02@example.test','pbkdf2_sha256$600000$kYgl/D/o/U8fzmVfFZDkMw==$ooLiL10hWR7dBeVfFVuWxGfpyy2MNABx1fdS0UKp9bA='),
(3,'Taylor Reed','taylor.reed03@example.test','pbkdf2_sha256$600000$Rm5o22PXEfvlOFJaZ9Yrog==$A3o+jOvTB+Sm3uZfRQ+s4x+R/KjDWLK8RcYvzqduoUc='),
(4,'Casey Brooks','casey.brooks04@example.test','pbkdf2_sha256$600000$2k4kuPbq0yjECWmM7A/+hA==$hXs88TO2Y5tOFUekgUAmZGQVPB10E7s3U2Itz6sWWHA='),
(5,'Riley Parker','riley.parker05@example.test','pbkdf2_sha256$600000$6ryjdJo7xYiFaI1nyY9CqQ==$DNdWn8wmdAIuA+GNU4Fx+6jEObDhNEY8PrxxDc+r6hc='),
(6,'Morgan Ellis','morgan.ellis06@example.test','pbkdf2_sha256$600000$hhPC/cBdsXioXx7wS6JD1A==$QaSF/VAG7aWUYhGjKMHxUlxF0gV02UOY7uVeQEGIpBs='),
(7,'Jamie Quinn','jamie.quinn07@example.test','pbkdf2_sha256$600000$HCqKSG7+XVt6vaJKHKMDkg==$Qc+u7Yxxv2ezj7dPePtmm/lNQi0pG2WyQMqAIvMQFCo='),
(8,'Avery Scott','avery.scott08@example.test','pbkdf2_sha256$600000$xSnTApbVdluK+OAgMmt4uw==$WTymMuuZecO9iMX1sanqyIHqTiukXiFoAT1fp10fAMk='),
(9,'Cameron Blake','cameron.blake09@example.test','pbkdf2_sha256$600000$yEhnVS+VH9YS5hEIlBySYw==$pA9LAIdb5aQ3bWzwZLqEC20Bw3SS9uJU3t7aYwM1NMQ='),
(10,'Drew Bennett','drew.bennett10@example.test','pbkdf2_sha256$600000$xBOwAm8tC3ZSNuH5eQtQow==$8tB/QPd4gUisMsj/u0QOwa2tteOMZD9m6/Xaaw1mdic='),
(11,'Skyler Hayes','skyler.hayes11@example.test','pbkdf2_sha256$600000$ZSM15k5HNaMqn2GYuJXvhQ==$Bgun20cSHbXqIX8TlXYG8A5a99Uai0RT0fGgK3XyNe0='),
(12,'Robin Cooper','robin.cooper12@example.test','pbkdf2_sha256$600000$zo3HnYQ3bEzRiNw9zYK/0Q==$P2zmLkWCMtlLrmVL0YaWsemD5Wajq6+Cl1YijmVw5uc='),
(13,'Reese Bailey','reese.bailey13@example.test','pbkdf2_sha256$600000$2prOWT6/DZnCU32UQyQtvQ==$yZhDOmjURBDGLRRxcTJN47F8/kUwxwWQvnFF5PH8u6I='),
(14,'Peyton Gray','peyton.gray14@example.test','pbkdf2_sha256$600000$x29RaPink4nlwBGHREq+lg==$gTjzfhUiU0s3K+ijzXFyxFiA3qZNq1AH4W8glhR1g8g='),
(15,'Kendall James','kendall.james15@example.test','pbkdf2_sha256$600000$xPyGmpiad4tEX4EJ9VSKtw==$W1yydZekGKio66UiZl/2OdoaxXvolUJezPRXbBWWPZA='),
(16,'Finley Ward','finley.ward16@example.test','pbkdf2_sha256$600000$hOnO88N9YEfHLCuKwCO1MQ==$Yzve2Uh8CZLBxSV8t8gnquGzf6tykN78MaGyBeFBiNw='),
(17,'Harper Lane','harper.lane17@example.test','pbkdf2_sha256$600000$jd+HuMTvQRLDtv9jZjzaDQ==$nb7/YhZlY96hLWTjgB5/3JvSiGTjlVSKNaCrx74gBKg='),
(18,'Emerson Cole','emerson.cole18@example.test','pbkdf2_sha256$600000$OJUHiStwIp7dEr7UQerNXA==$FtuKNVx7eOy3/a8KRMX1YFQSOQRzSYYdnIwQRPY+Amg='),
(19,'Rowan Price','rowan.price19@example.test','pbkdf2_sha256$600000$eOj3Qsco5ay5gUrOtzt3jw==$/52G5yiFtCKX1EPoGOILVTu6nB4ERjxEwHdmyV6HJTo='),
(20,'Sage Turner','sage.turner20@example.test','pbkdf2_sha256$600000$9LMdH6LXUrKsb1dt/Dfh6g==$HbO6fwBgJWS3WrJHFNxZweeWvq6oT+Wrmjc+6px6TyE=');


INSERT INTO Products (product_id,name,base_price) VALUES
(1,'Oak Dining Table',1200.00),
(2,'Walnut Coffee Table',1800.00),
(3,'Modern Bookshelf',2500.00),
(4,'Wooden Bed Frame',3200.00),
(5,'Custom Wardrobe',4500.00),
(6,'Office Desk',6000.00);

INSERT INTO Materials (material_id,name,unit,restock_qty,restock_date) VALUES
(1,'Oak Wood','M3',250,CURRENT_DATE + INTERVAL 14 DAY),
(2,'Walnut Wood','M3',NULL,NULL),
(3,'Pine Wood','M3',NULL,NULL),
(4,'Beech Wood','M3',NULL,NULL),
(5,'MDF Board','M2',250,CURRENT_DATE + INTERVAL 14 DAY),
(6,'Plywood','M2',NULL,NULL),
(7,'Oak Veneer','M2',NULL,NULL),
(8,'Walnut Veneer','M2',NULL,NULL),
(9,'Steel Fittings','PIECE',NULL,NULL),
(10,'Brass Handles','PIECE',NULL,NULL),
(11,'Wood Finish Compound','KG',250,CURRENT_DATE + INTERVAL 14 DAY),
(12,'Wood Glue','KG',NULL,NULL);

INSERT INTO CustomizationOptions (option_id,product_id,option_group,option_value,extra_cost) VALUES
(1,1,'MATERIAL','Oak',180.00),
(2,1,'COLOR','Natural',40.00),
(3,1,'FINISH','Matte',25.00),
(4,2,'MATERIAL','Walnut',220.00),
(5,2,'COLOR','Dark Brown',55.00),
(6,2,'FINISH','Gloss',40.00),
(7,3,'MATERIAL','Beech',160.00),
(8,3,'COLOR','White',35.00),
(9,3,'FINISH','Satin',30.00),
(10,4,'MATERIAL','Pine',120.00),
(11,4,'COLOR','Black',45.00),
(12,4,'FINISH','Oil',35.00),
(13,5,'MATERIAL','MDF',90.00),
(14,5,'COLOR','Honey',50.00),
(15,5,'FINISH','Lacquer',60.00),
(16,6,'MATERIAL','Plywood',110.00),
(17,6,'COLOR','Grey',30.00),
(18,6,'FINISH','Eco',20.00);

INSERT INTO ProductMaterials (product_id,material_id,qty_required) VALUES
(1,1,1.750),
(1,11,0.850),
(2,2,2.000),
(2,11,0.950),
(3,4,2.250),
(3,11,1.050),
(4,3,2.500),
(4,11,1.150),
(5,5,2.750),
(5,10,1.250),
(6,6,3.000),
(6,9,1.350);

-- 24 shipment lots (two per material), with sufficient quantity for demo production
INSERT INTO Shipments (shipment_id,material_id,qty_received,qty_remaining,unit_cost,received_at) VALUES
(1,1,100.000,100.000,45.00,CURRENT_TIMESTAMP - INTERVAL 48 DAY),
(2,1,100.000,100.000,46.50,CURRENT_TIMESTAMP - INTERVAL 38 DAY),
(3,2,100.000,100.000,60.00,CURRENT_TIMESTAMP - INTERVAL 46 DAY),
(4,2,100.000,100.000,61.50,CURRENT_TIMESTAMP - INTERVAL 36 DAY),
(5,3,100.000,100.000,30.00,CURRENT_TIMESTAMP - INTERVAL 44 DAY),
(6,3,100.000,100.000,31.50,CURRENT_TIMESTAMP - INTERVAL 34 DAY),
(7,4,100.000,100.000,38.00,CURRENT_TIMESTAMP - INTERVAL 42 DAY),
(8,4,100.000,100.000,39.50,CURRENT_TIMESTAMP - INTERVAL 32 DAY),
(9,5,100.000,100.000,18.00,CURRENT_TIMESTAMP - INTERVAL 40 DAY),
(10,5,100.000,100.000,19.50,CURRENT_TIMESTAMP - INTERVAL 30 DAY),
(11,6,100.000,100.000,22.00,CURRENT_TIMESTAMP - INTERVAL 38 DAY),
(12,6,100.000,100.000,23.50,CURRENT_TIMESTAMP - INTERVAL 28 DAY),
(13,7,100.000,100.000,25.00,CURRENT_TIMESTAMP - INTERVAL 36 DAY),
(14,7,100.000,100.000,26.50,CURRENT_TIMESTAMP - INTERVAL 26 DAY),
(15,8,100.000,100.000,32.00,CURRENT_TIMESTAMP - INTERVAL 34 DAY),
(16,8,100.000,100.000,33.50,CURRENT_TIMESTAMP - INTERVAL 24 DAY),
(17,9,100.000,100.000,4.00,CURRENT_TIMESTAMP - INTERVAL 32 DAY),
(18,9,100.000,100.000,5.50,CURRENT_TIMESTAMP - INTERVAL 22 DAY),
(19,10,100.000,100.000,6.00,CURRENT_TIMESTAMP - INTERVAL 30 DAY),
(20,10,100.000,100.000,7.50,CURRENT_TIMESTAMP - INTERVAL 20 DAY),
(21,11,100.000,100.000,8.00,CURRENT_TIMESTAMP - INTERVAL 28 DAY),
(22,11,100.000,100.000,9.50,CURRENT_TIMESTAMP - INTERVAL 18 DAY),
(23,12,100.000,100.000,3.00,CURRENT_TIMESTAMP - INTERVAL 26 DAY),
(24,12,100.000,100.000,4.50,CURRENT_TIMESTAMP - INTERVAL 16 DAY);

INSERT INTO Quotations
    (quotation_id,customer_id,product_id,revision_of,base_price_at_quote,delivery_fee,status,issued_at,valid_until,accepted_at)
VALUES
(1,1,1,NULL,1285.55,175.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 10 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(2,2,2,NULL,1927.60,200.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 20 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(3,3,3,NULL,2593.90,150.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 30 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(4,4,4,NULL,3284.20,175.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 40 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(5,5,5,NULL,4557.00,200.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 50 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(6,6,6,NULL,6071.40,150.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 60 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(7,7,1,NULL,1285.55,175.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 70 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(8,8,2,NULL,1927.60,200.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 80 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(9,9,3,NULL,2593.90,150.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 90 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(10,10,4,NULL,3284.20,175.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 100 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(11,11,5,NULL,4557.00,200.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 110 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(12,12,6,NULL,6071.40,150.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 120 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(13,13,1,NULL,1285.55,175.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 130 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(14,14,2,NULL,1927.60,200.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 140 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(15,15,3,NULL,2593.90,150.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 150 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(16,16,4,NULL,3284.20,175.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 160 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(17,17,5,NULL,4557.00,200.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 170 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(18,18,6,NULL,6071.40,150.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 180 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(19,19,1,NULL,1285.55,175.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 190 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL),
(20,20,2,NULL,1927.60,200.00,'ISSUED',CURRENT_TIMESTAMP - INTERVAL 200 DAY,CURRENT_TIMESTAMP + INTERVAL 28 DAY,NULL);

INSERT INTO QuotationOptions (quotation_id,option_id,extra_cost_at_quote) VALUES
(1,1,180.00),
(1,3,25.00),
(2,4,220.00),
(2,6,40.00),
(3,7,160.00),
(3,9,30.00),
(4,10,120.00),
(4,12,35.00),
(5,13,90.00),
(5,15,60.00),
(6,16,110.00),
(6,18,20.00),
(7,1,180.00),
(7,3,25.00),
(8,4,220.00),
(8,6,40.00),
(9,7,160.00),
(9,9,30.00),
(10,10,120.00),
(10,12,35.00),
(11,13,90.00),
(11,15,60.00),
(12,16,110.00),
(12,18,20.00),
(13,1,180.00),
(13,3,25.00),
(14,4,220.00),
(14,6,40.00),
(15,7,160.00),
(15,9,30.00),
(16,10,120.00),
(16,12,35.00),
(17,13,90.00),
(17,15,60.00),
(18,16,110.00),
(18,18,20.00),
(19,1,180.00),
(19,3,25.00),
(20,4,220.00),
(20,6,40.00);


UPDATE Quotations
SET status='ACCEPTED', accepted_at=CURRENT_TIMESTAMP - INTERVAL 7 DAY
WHERE quotation_id BETWEEN 1 AND 20;


INSERT INTO Orders (order_id,quotation_id,status,delivery_address) VALUES
(1,1,'CONFIRMED','101 Demo Street, Istanbul, Türkiye'),
(2,2,'CONFIRMED','102 Demo Street, Istanbul, Türkiye'),
(3,3,'CONFIRMED','103 Demo Street, Istanbul, Türkiye'),
(4,4,'CONFIRMED','104 Demo Street, Istanbul, Türkiye'),
(5,5,'CONFIRMED','105 Demo Street, Istanbul, Türkiye'),
(6,6,'CONFIRMED','106 Demo Street, Istanbul, Türkiye'),
(7,7,'CONFIRMED','107 Demo Street, Istanbul, Türkiye'),
(8,8,'CONFIRMED','108 Demo Street, Istanbul, Türkiye'),
(9,9,'CONFIRMED','109 Demo Street, Istanbul, Türkiye'),
(10,10,'CONFIRMED','110 Demo Street, Istanbul, Türkiye'),
(11,11,'CONFIRMED','111 Demo Street, Istanbul, Türkiye'),
(12,12,'CONFIRMED','112 Demo Street, Istanbul, Türkiye'),
(13,13,'CONFIRMED','113 Demo Street, Istanbul, Türkiye'),
(14,14,'CONFIRMED','114 Demo Street, Istanbul, Türkiye'),
(15,15,'CONFIRMED','115 Demo Street, Istanbul, Türkiye'),
(16,16,'CONFIRMED','116 Demo Street, Istanbul, Türkiye'),
(17,17,'CONFIRMED','117 Demo Street, Istanbul, Türkiye'),
(18,18,'CONFIRMED','118 Demo Street, Istanbul, Türkiye'),
(19,19,'CONFIRMED','119 Demo Street, Istanbul, Türkiye'),
(20,20,'CONFIRMED','120 Demo Street, Istanbul, Türkiye');

INSERT INTO RefundPolicies (policy_id,from_status,refund_percent,effective_from) VALUES
(1,'CONFIRMED',100.00,CURRENT_TIMESTAMP - INTERVAL 30 DAY),
(2,'IN_PRODUCTION',70.00,CURRENT_TIMESTAMP - INTERVAL 30 DAY),
(3,'QUALITY_CHECK',50.00,CURRENT_TIMESTAMP - INTERVAL 30 DAY),
(4,'READY_FOR_DELIVERY',25.00,CURRENT_TIMESTAMP - INTERVAL 30 DAY);


-- First deposit for orders 1-15: 30% of the quotation total.
-- Orders 16-20 intentionally have no deposit so the overdue-deposit view returns examples.
INSERT INTO Payments (order_id,payment_type,amount) VALUES
(1,'DEPOSIT',499.67),
(2,'DEPOSIT',716.28),
(3,'DEPOSIT',880.17),
(4,'DEPOSIT',1084.26),
(5,'DEPOSIT',1472.10),
(6,'DEPOSIT',1905.42),
(7,'DEPOSIT',499.67),
(8,'DEPOSIT',716.28),
(9,'DEPOSIT',880.17),
(10,'DEPOSIT',1084.26),
(11,'DEPOSIT',1472.10),
(12,'DEPOSIT',1905.42),
(13,'DEPOSIT',499.67),
(14,'DEPOSIT',716.28),
(15,'DEPOSIT',880.17);

-- Orders 1-10 also pay the exact remaining balance.
INSERT INTO Payments (order_id,payment_type,amount) VALUES
(1,'BALANCE',1165.88),
(2,'BALANCE',1671.32),
(3,'BALANCE',2053.73),
(4,'BALANCE',2529.94),
(5,'BALANCE',3434.90),
(6,'BALANCE',4445.98),
(7,'BALANCE',1165.88),
(8,'BALANCE',1671.32),
(9,'BALANCE',2053.73),
(10,'BALANCE',2529.94);

-- Expected explicit seed rows: 20 customers + 6 products + 12 materials + 18 options
-- + 12 BOM rows + 24 shipment lots + 20 quotations + 40 quotation options
-- + 20 orders + 25 payments + 4 refund policies = 201 rows across 11 tables.
-- OrderStatusHistory receives 20 additional rows automatically from trg_orders_ai.
SELECT 'Customers' AS entity, COUNT(*) AS row_count FROM Customers
UNION ALL SELECT 'Products',COUNT(*) FROM Products
UNION ALL SELECT 'Materials',COUNT(*) FROM Materials
UNION ALL SELECT 'CustomizationOptions',COUNT(*) FROM CustomizationOptions
UNION ALL SELECT 'ProductMaterials',COUNT(*) FROM ProductMaterials
UNION ALL SELECT 'Shipments',COUNT(*) FROM Shipments
UNION ALL SELECT 'Quotations',COUNT(*) FROM Quotations
UNION ALL SELECT 'QuotationOptions',COUNT(*) FROM QuotationOptions
UNION ALL SELECT 'Orders',COUNT(*) FROM Orders
UNION ALL SELECT 'Payments',COUNT(*) FROM Payments
UNION ALL SELECT 'RefundPolicies',COUNT(*) FROM RefundPolicies;
