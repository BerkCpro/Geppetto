/*
  GEPPETTO  |  Custom-made wooden furniture ordering
  Squad 15  |  Database Systems I, Fall 2026  |  Lab 3

  Requires MySQL 8.0.16+.  WARNING: drops and rebuilds the database.
*/

drop database if exists geppetto;
create database geppetto character set utf8mb4 collate utf8mb4_0900_ai_ci;
use geppetto;

/* ---------------------------------------------------------
   1  TABLES FROM THE LAB 2 ERD
   --------------------------------------------------------- */

-- Customers: email is the login, so it must be unique
create table Customers (
    customer_id   int          not null auto_increment,
    full_name     varchar(100) not null,
    email         varchar(100) not null,
    password_hash varchar(255) not null,
    primary key (customer_id),
    constraint uq_customers_email unique (email)
) engine = InnoDB default charset = utf8mb4;

-- Products: base_price covers labour and profit, not materials
create table Products (
    product_id int           not null auto_increment,
    name       varchar(100)  not null,
    base_price decimal(10,2) not null,
    primary key (product_id),
    constraint ck_products_base_price check (base_price > 0)
) engine = InnoDB default charset = utf8mb4;

-- Materials: stock is not kept here; it comes from Shipments
create table Materials (
    material_id  int           not null auto_increment,
    name         varchar(100)  not null,
    unit         enum('M2','M3','KG','METER','PIECE') not null,
    restock_qty  decimal(12,3) null,
    restock_date date          null,
    primary key (material_id),
    constraint uq_materials_name unique (name),
    constraint ck_materials_restock_pair check ((restock_qty is null) = (restock_date is null)),
    constraint ck_materials_restock_qty check (restock_qty > 0)
) engine = InnoDB default charset = utf8mb4;

-- CustomizationOptions: choices offered for one product
create table CustomizationOptions (
    option_id    int           not null auto_increment,
    product_id   int           not null,
    option_group enum('MATERIAL','COLOR','FINISH','OTHER') not null,
    option_value varchar(80)   not null,
    extra_cost   decimal(10,2) not null default 0,
    primary key (option_id),
    constraint uq_options_product_group_value unique (product_id, option_group, option_value),
    constraint fk_options_products foreign key (product_id)
        references Products (product_id) on delete restrict,
    constraint ck_options_extra_cost check (extra_cost >= 0)
) engine = InnoDB default charset = utf8mb4;

-- ProductMaterials: bill of materials (M:N junction)
create table ProductMaterials (
    product_id   int           not null,
    material_id  int           not null,
    qty_required decimal(12,3) not null,
    primary key (product_id, material_id),
    constraint fk_productmaterials_products foreign key (product_id)
        references Products (product_id) on delete restrict,
    constraint fk_productmaterials_materials foreign key (material_id)
        references Materials (material_id) on delete restrict,
    constraint ck_productmaterials_qty check (qty_required > 0)
) engine = InnoDB default charset = utf8mb4;

-- Shipments: incoming raw material, consumed oldest first
create table Shipments (
    shipment_id   int           not null auto_increment,
    material_id   int           not null,
    qty_received  decimal(12,3) not null,
    qty_remaining decimal(12,3) not null,
    unit_cost     decimal(10,2) not null,
    received_at   timestamp     not null,
    primary key (shipment_id),
    constraint fk_shipments_materials foreign key (material_id)
        references Materials (material_id) on delete restrict,
    constraint ck_shipments_qty_received check (qty_received > 0),
    constraint ck_shipments_qty_remaining check (qty_remaining between 0 and qty_received),
    constraint ck_shipments_unit_cost check (unit_cost > 0),
    index ix_shipments_fifo (material_id, received_at, shipment_id)
) engine = InnoDB default charset = utf8mb4;

-- Quotations: prices are copied here and then frozen
create table Quotations (
    quotation_id        int           not null auto_increment,
    customer_id         int           not null,
    product_id          int           not null,
    revision_of         int           null,
    base_price_at_quote decimal(10,2) not null,
    delivery_fee        decimal(10,2) not null default 0,
    status              enum('ISSUED','ACCEPTED','SUPERSEDED') not null default 'ISSUED',
    issued_at           timestamp     not null default current_timestamp,
    valid_until         timestamp     not null,
    accepted_at         timestamp     null,
    primary key (quotation_id),
    constraint uq_quotations_revision_of unique (revision_of),
    constraint fk_quotations_customers foreign key (customer_id)
        references Customers (customer_id) on delete restrict,
    constraint fk_quotations_products foreign key (product_id)
        references Products (product_id) on delete restrict,
    constraint fk_quotations_revision foreign key (revision_of)
        references Quotations (quotation_id) on delete restrict,
    constraint ck_quotations_base_price check (base_price_at_quote > 0),
    constraint ck_quotations_delivery_fee check (delivery_fee >= 0),
    constraint ck_quotations_valid_until check (valid_until > issued_at),
    constraint ck_quotations_accepted_at check (accepted_at between issued_at and valid_until),
    constraint ck_quotations_status_accepted check (
        (status = 'ISSUED' and accepted_at is null)
        or (status = 'ACCEPTED' and accepted_at is not null)
        or status = 'SUPERSEDED')
) engine = InnoDB default charset = utf8mb4;

-- QuotationOptions: M:N junction; the only cascade in the schema
create table QuotationOptions (
    quotation_id        int           not null,
    option_id           int           not null,
    extra_cost_at_quote decimal(10,2) not null,
    primary key (quotation_id, option_id),
    constraint fk_quotationoptions_quotations foreign key (quotation_id)
        references Quotations (quotation_id) on delete cascade,
    constraint fk_quotationoptions_options foreign key (option_id)
        references CustomizationOptions (option_id) on delete restrict,
    constraint ck_quotationoptions_cost check (extra_cost_at_quote >= 0)
) engine = InnoDB default charset = utf8mb4;

-- Orders: one order per quotation
create table Orders (
    order_id         int          not null auto_increment,
    quotation_id     int          not null,
    status           enum('CONFIRMED','IN_PRODUCTION','QUALITY_CHECK','READY_FOR_DELIVERY',
                          'DISPATCHED','DELIVERED','CANCELLED') not null,
    delivery_address varchar(255) not null,
    primary key (order_id),
    constraint uq_orders_quotation unique (quotation_id),
    constraint fk_orders_quotations foreign key (quotation_id)
        references Quotations (quotation_id) on delete restrict
) engine = InnoDB default charset = utf8mb4;

-- Payments: append-only; a correction is a new row
create table Payments (
    payment_id   int           not null auto_increment,
    order_id     int           not null,
    payment_type enum('DEPOSIT','BALANCE','REFUND') not null,
    amount       decimal(10,2) not null,
    paid_at      timestamp     not null default current_timestamp,
    primary key (payment_id),
    constraint fk_payments_orders foreign key (order_id)
        references Orders (order_id) on delete restrict,
    constraint ck_payments_amount check (amount > 0)
) engine = InnoDB default charset = utf8mb4;

-- OrderStatusHistory: audit trail, filled by the order triggers
create table OrderStatusHistory (
    history_id  bigint    not null auto_increment,
    order_id    int       not null,
    from_status enum('CONFIRMED','IN_PRODUCTION','QUALITY_CHECK','READY_FOR_DELIVERY',
                     'DISPATCHED','DELIVERED','CANCELLED') null,
    to_status   enum('CONFIRMED','IN_PRODUCTION','QUALITY_CHECK','READY_FOR_DELIVERY',
                     'DISPATCHED','DELIVERED','CANCELLED') not null,
    changed_at  timestamp not null default current_timestamp,
    primary key (history_id),
    constraint fk_history_orders foreign key (order_id)
        references Orders (order_id) on delete restrict
) engine = InnoDB default charset = utf8mb4;

-- QualityInspections: a re-check adds a row, never edits one
create table QualityInspections (
    inspection_id int       not null auto_increment,
    order_id      int       not null,
    result        enum('PASS','FAIL') not null,
    inspected_at  timestamp not null default current_timestamp,
    primary key (inspection_id),
    constraint fk_inspections_orders foreign key (order_id)
        references Orders (order_id) on delete restrict
) engine = InnoDB default charset = utf8mb4;

/* ---------------------------------------------------------
   2  TABLES ADDED IN LAB 3
   --------------------------------------------------------- */

-- RefundPolicies: refund percentage by the stage at cancellation
create table RefundPolicies (
    policy_id      int          not null auto_increment,
    from_status    enum('CONFIRMED','IN_PRODUCTION','QUALITY_CHECK','READY_FOR_DELIVERY',
                        'DISPATCHED','DELIVERED','CANCELLED') not null,
    refund_percent decimal(5,2) not null,
    effective_from timestamp    not null default current_timestamp,
    primary key (policy_id),
    constraint uq_refundpolicies_status_date unique (from_status, effective_from),
    constraint ck_refundpolicies_percent check (refund_percent between 0 and 100)
) engine = InnoDB default charset = utf8mb4;

-- DocumentSequences: AUTO_INCREMENT leaves gaps, a locked counter does not
create table DocumentSequences (
    doc_type    enum('INVOICE') not null,
    doc_year    smallint        not null,
    last_number int             not null,
    primary key (doc_type, doc_year),
    constraint ck_sequences_last_number check (last_number > 0)
) engine = InnoDB default charset = utf8mb4;

-- IssuedDocuments: one invoice per order
create table IssuedDocuments (
    document_id int             not null auto_increment,
    doc_type    enum('INVOICE') not null,
    doc_year    smallint        not null,
    doc_number  int             not null,
    order_id    int             not null,
    issued_at   timestamp       not null default current_timestamp,
    primary key (document_id),
    constraint uq_documents_number unique (doc_type, doc_year, doc_number),
    constraint uq_documents_order unique (order_id, doc_type),
    constraint fk_documents_sequences foreign key (doc_type, doc_year)
        references DocumentSequences (doc_type, doc_year) on delete restrict,
    constraint fk_documents_orders foreign key (order_id)
        references Orders (order_id) on delete restrict,
    constraint ck_documents_number check (doc_number > 0)
) engine = InnoDB default charset = utf8mb4;

/* ---------------------------------------------------------
   3  VIEWS: totals are calculated, never stored
   --------------------------------------------------------- */

create view v_quotation_totals as
select q.quotation_id,
       q.customer_id,
       cast(q.base_price_at_quote + q.delivery_fee
            + coalesce(sum(qo.extra_cost_at_quote), 0) as decimal(12,2)) as total_price
from Quotations q
left join QuotationOptions qo on qo.quotation_id = q.quotation_id
group by q.quotation_id, q.customer_id, q.base_price_at_quote, q.delivery_fee;

create view v_order_balance as
select o.order_id,
       t.customer_id,
       o.status,
       t.total_price,
       coalesce(p.paid, 0)                 as paid_amount,
       coalesce(p.refunded, 0)             as refunded_amount,
       case when o.status = 'CANCELLED' then 0
            else t.total_price - coalesce(p.paid, 0) end as outstanding_balance
from Orders o
join v_quotation_totals t on t.quotation_id = o.quotation_id
left join (
    select order_id,
           sum(case when payment_type <> 'REFUND' then amount else 0 end) as paid,
           sum(case when payment_type = 'REFUND' then amount else 0 end)  as refunded
    from Payments
    group by order_id
) p on p.order_id = o.order_id;

create view v_material_stock as
select m.material_id,
       m.name,
       m.unit,
       coalesce(sum(s.qty_remaining), 0) as stock_qty,
       m.restock_qty,
       m.restock_date
from Materials m
left join Shipments s on s.material_id = m.material_id
group by m.material_id, m.name, m.unit, m.restock_qty, m.restock_date;

create view v_overdue_deposits as
select o.order_id,
       q.customer_id,
       q.accepted_at,
       q.accepted_at + interval 5 day as deposit_due_at,
       t.total_price,
       coalesce((select sum(p.amount) from Payments p
                 where p.order_id = o.order_id and p.payment_type = 'DEPOSIT'), 0) as deposit_paid
from Orders o
join Quotations q on q.quotation_id = o.quotation_id
join v_quotation_totals t on t.quotation_id = q.quotation_id
where o.status = 'CONFIRMED'
  and q.accepted_at + interval 5 day < current_timestamp
  and coalesce((select sum(p.amount) from Payments p
                where p.order_id = o.order_id and p.payment_type = 'DEPOSIT'), 0)
      < round(t.total_price * 0.30, 2);

-- KVKK / GDPR masking
create view v_customers_masked as
select customer_id,
       concat(left(full_name, 1), '***')                               as full_name_masked,
       concat(left(email, 2), '***@', substring_index(email, '@', -1)) as email_masked
from Customers;

-- delivery address is high-sensitivity data (Lab 2, section 4)
create view v_orders_masked as
select order_id,
       status,
       concat(left(delivery_address, 3), '***') as delivery_address_masked
from Orders;

/* ---------------------------------------------------------
   4  TRIGGERS
   --------------------------------------------------------- */
delimiter $$

-- BR-01: the option must belong to the quoted product
create trigger trg_quotationoptions_bi before insert on QuotationOptions
for each row
begin
    if not exists (select 1
                   from Quotations q
                   join CustomizationOptions c on c.product_id = q.product_id
                   where q.quotation_id = new.quotation_id and c.option_id = new.option_id) then
        signal sqlstate '45000' set message_text = 'Option does not belong to the quoted product';
    end if;
    if exists (select 1 from Quotations
               where quotation_id = new.quotation_id and status <> 'ISSUED') then
        signal sqlstate '45000' set message_text = 'Options can be added only to an ISSUED quotation';
    end if;
end$$

-- BR-02, BR-12: quoted prices are frozen
create trigger trg_quotationoptions_bu before update on QuotationOptions
for each row
begin
    signal sqlstate '45000' set message_text = 'Quotation options are immutable';
end$$

create trigger trg_quotationoptions_bd before delete on QuotationOptions
for each row
begin
    signal sqlstate '45000' set message_text = 'Quotation options cannot be deleted directly';
end$$

-- BR-03: every quotation starts as ISSUED; acceptance is a later step
create trigger trg_quotations_bi before insert on Quotations
for each row
begin
    if new.status <> 'ISSUED' or new.accepted_at is not null then
        signal sqlstate '45000' set message_text = 'A new quotation must start as ISSUED';
    end if;
end$$

create trigger trg_quotations_bu before update on Quotations
for each row
begin
    if new.customer_id <> old.customer_id
       or new.product_id <> old.product_id
       or not (new.revision_of <=> old.revision_of)
       or new.base_price_at_quote <> old.base_price_at_quote
       or new.delivery_fee <> old.delivery_fee
       or new.issued_at <> old.issued_at
       or new.valid_until <> old.valid_until then
        signal sqlstate '45000' set message_text = 'Issued quotation is immutable; create a revision';
    end if;
    if new.status <> old.status
       and not (old.status = 'ISSUED' and new.status in ('ACCEPTED','SUPERSEDED'))
       and not (old.status = 'ACCEPTED' and new.status = 'SUPERSEDED') then
        signal sqlstate '45000' set message_text = 'Invalid quotation status change';
    end if;
    if old.accepted_at is not null and not (new.accepted_at <=> old.accepted_at) then
        signal sqlstate '45000' set message_text = 'Acceptance time cannot be changed';
    end if;
end$$

-- BR-03: an order needs an accepted quotation
create trigger trg_orders_bi before insert on Orders
for each row
begin
    if new.status <> 'CONFIRMED' then
        signal sqlstate '45000' set message_text = 'A new order must start as CONFIRMED';
    end if;
    if not exists (select 1 from Quotations
                   where quotation_id = new.quotation_id and status = 'ACCEPTED') then
        signal sqlstate '45000' set message_text = 'Quotation is not accepted';
    end if;
    if not exists (select 1 from QuotationOptions where quotation_id = new.quotation_id) then
        signal sqlstate '45000' set message_text = 'Quotation has no options';
    end if;
    if exists (with recursive chain as (
                   select quotation_id, revision_of from Quotations
                   where quotation_id = new.quotation_id
                   union all
                   select q.quotation_id, q.revision_of
                   from Quotations q join chain c on q.quotation_id = c.revision_of)
               select 1 from chain c join Orders o on o.quotation_id = c.quotation_id
               where o.status <> 'CANCELLED') then
        signal sqlstate '45000' set message_text = 'An earlier revision already has an active order';
    end if;
end$$

create trigger trg_orders_ai after insert on Orders
for each row
begin
    insert into OrderStatusHistory (order_id, from_status, to_status)
    values (new.order_id, null, new.status);
end$$

-- BR-04, 05, 06, 09, 10, 11
create trigger trg_orders_bu before update on Orders
for each row
begin
    declare v_total       decimal(12,2);
    declare v_deposit     decimal(12,2);
    declare v_paid        decimal(12,2);
    declare v_options     int;
    declare v_result      varchar(4) default null;
    declare v_inspected   timestamp default null;
    declare v_qc_entered  timestamp default null;
    declare v_product     int;
    declare v_material    int;
    declare v_need        decimal(12,3);
    declare v_shipment    int;
    declare v_available   decimal(12,3);
    declare v_done        int default 0;

    -- BR-12: before production, an order can be moved to an accepted revision
    if new.quotation_id <> old.quotation_id then
        if old.status <> 'CONFIRMED' or new.status <> 'CONFIRMED' then
            signal sqlstate '45000' set message_text = 'Revision is allowed only before production';
        end if;
        if not exists (select 1
                       from Quotations n
                       join Quotations o on o.quotation_id = old.quotation_id
                       where n.quotation_id = new.quotation_id
                         and n.status = 'ACCEPTED'
                         and o.status = 'SUPERSEDED'
                         and n.customer_id = o.customer_id) then
            signal sqlstate '45000' set message_text = 'Need an accepted revision of the same customer';
        end if;
        if not exists (with recursive chain as (
                           select quotation_id, revision_of from Quotations
                           where quotation_id = new.quotation_id
                           union all
                           select q.quotation_id, q.revision_of
                           from Quotations q join chain c on q.quotation_id = c.revision_of)
                       select 1 from chain where quotation_id = old.quotation_id) then
            signal sqlstate '45000' set message_text = 'New quotation is not a revision of the old one';
        end if;
        if not exists (select 1 from QuotationOptions where quotation_id = new.quotation_id) then
            signal sqlstate '45000' set message_text = 'Quotation has no options';
        end if;
        if exists (select 1 from IssuedDocuments where order_id = old.order_id for share) then
            signal sqlstate '45000' set message_text = 'An invoiced order cannot be revised';
        end if;
        select total_price into v_total
        from v_quotation_totals where quotation_id = new.quotation_id;
        select coalesce(sum(amount), 0) into v_paid
        from Payments where order_id = old.order_id and payment_type in ('DEPOSIT','BALANCE')
        for share;
        if v_paid > v_total then
            signal sqlstate '45000' set message_text = 'Paid amount exceeds the revised total';
        end if;
    end if;

    if new.status <> old.status then
        -- BR-06: allowed workflow
        if not (
               (old.status = 'CONFIRMED'          and new.status in ('IN_PRODUCTION','CANCELLED'))
            or (old.status = 'IN_PRODUCTION'      and new.status in ('QUALITY_CHECK','CANCELLED'))
            or (old.status = 'QUALITY_CHECK'      and new.status in ('READY_FOR_DELIVERY','IN_PRODUCTION','CANCELLED'))
            or (old.status = 'READY_FOR_DELIVERY' and new.status in ('DISPATCHED','CANCELLED'))
            or (old.status = 'DISPATCHED'         and new.status = 'DELIVERED')
        ) then
            signal sqlstate '45000' set message_text = 'Invalid order status transition';
        end if;

        select total_price into v_total
        from v_quotation_totals where quotation_id = old.quotation_id;

        -- BR-04 and BR-05: first production start only (rework consumes nothing)
        if old.status = 'CONFIRMED' and new.status = 'IN_PRODUCTION' then
            -- BR-12: a pending revision blocks production
            if exists (select 1 from Quotations
                       where quotation_id = old.quotation_id and status <> 'ACCEPTED') then
                signal sqlstate '45000' set message_text = 'A revision is waiting for approval';
            end if;

            select coalesce(sum(amount), 0) into v_deposit
            from Payments where order_id = old.order_id and payment_type = 'DEPOSIT';
            if v_deposit < round(v_total * 0.30, 2) then
                signal sqlstate '45000' set message_text = 'The 30 percent deposit is not paid';
            end if;

            select product_id into v_product
            from Quotations where quotation_id = old.quotation_id;

            -- FIFO consumption, materials locked in a fixed order to limit deadlocks
            begin
                declare c_materials cursor for
                    select material_id, qty_required from ProductMaterials
                    where product_id = v_product order by material_id;
                declare continue handler for not found set v_done = 1;

                open c_materials;
                materials_loop: loop
                    set v_done = 0;
                    fetch c_materials into v_material, v_need;
                    if v_done = 1 then
                        leave materials_loop;
                    end if;

                    while v_need > 0 do
                        set v_done = 0;
                        select shipment_id, qty_remaining into v_shipment, v_available
                        from Shipments
                        where material_id = v_material and qty_remaining > 0
                        order by received_at, shipment_id
                        limit 1
                        for update;

                        if v_done = 1 then
                            signal sqlstate '45000' set message_text = 'Insufficient material stock';
                        end if;

                        update Shipments
                        set qty_remaining = qty_remaining - least(v_available, v_need)
                        where shipment_id = v_shipment;
                        set v_need = v_need - least(v_available, v_need);
                    end while;
                end loop;
                close c_materials;
            end;
        end if;

        -- BR-09: after production starts, more than two options blocks cancellation
        if new.status = 'CANCELLED' and old.status <> 'CONFIRMED' then
            select count(*) into v_options
            from QuotationOptions where quotation_id = old.quotation_id;
            if v_options > 2 then
                signal sqlstate '45000' set message_text = 'Cannot cancel: more than two customized parts';
            end if;
        end if;

        -- BR-10: latest inspection of the current QC round must be PASS
        if new.status = 'READY_FOR_DELIVERY' then
            select max(changed_at) into v_qc_entered
            from OrderStatusHistory
            where order_id = old.order_id and to_status = 'QUALITY_CHECK';

            select max(inspected_at) into v_inspected
            from QualityInspections where order_id = old.order_id for share;

            if v_inspected is not null then
                select result into v_result
                from QualityInspections
                where order_id = old.order_id
                order by inspected_at desc, inspection_id desc
                limit 1
                for share;
            end if;

            if v_result is null or v_result <> 'PASS' or v_inspected < v_qc_entered then
                signal sqlstate '45000' set message_text = 'A passing quality inspection is required';
            end if;
        end if;

        -- BR-11: no dispatch with an open balance
        if new.status = 'DISPATCHED' then
            select coalesce(sum(amount), 0) into v_paid
            from Payments where order_id = old.order_id and payment_type in ('DEPOSIT','BALANCE');
            if v_paid < v_total then
                signal sqlstate '45000' set message_text = 'Outstanding balance must be paid first';
            end if;
        end if;
    end if;
end$$

create trigger trg_orders_au after update on Orders
for each row
begin
    if new.status <> old.status then
        insert into OrderStatusHistory (order_id, from_status, to_status)
        values (new.order_id, old.status, new.status);
    end if;
end$$

-- BR-04, BR-08, BR-11: payment and refund rules
create trigger trg_payments_bi before insert on Payments
for each row
begin
    declare v_status    varchar(20) default null;
    declare v_quotation int;
    declare v_total     decimal(12,2);
    declare v_paid      decimal(12,2);
    declare v_refunded  decimal(12,2);
    declare v_deposited decimal(12,2);
    declare v_from      varchar(20) default null;
    declare v_cancelled timestamp default null;
    declare v_percent   decimal(5,2) default null;
    declare continue handler for not found begin end;

    -- lock the order so concurrent payments are serialized
    select status, quotation_id into v_status, v_quotation
    from Orders where order_id = new.order_id for update;

    select total_price into v_total
    from v_quotation_totals where quotation_id = v_quotation;

    select coalesce(sum(case when payment_type <> 'REFUND' then amount else 0 end), 0),
           coalesce(sum(case when payment_type = 'REFUND' then amount else 0 end), 0),
           coalesce(sum(case when payment_type = 'DEPOSIT' then amount else 0 end), 0)
    into v_paid, v_refunded, v_deposited
    from Payments where order_id = new.order_id
    for share;   -- read the latest committed rows, not an older snapshot

    if new.payment_type = 'REFUND' then
        if v_status <> 'CANCELLED' then
            signal sqlstate '45000' set message_text = 'Refund is allowed only for cancelled orders';
        end if;

        select from_status, changed_at into v_from, v_cancelled
        from OrderStatusHistory
        where order_id = new.order_id and to_status = 'CANCELLED'
        order by history_id desc limit 1;

        select refund_percent into v_percent
        from RefundPolicies
        where from_status = v_from and effective_from <= v_cancelled
        order by effective_from desc limit 1;

        if v_percent is null then
            signal sqlstate '45000' set message_text = 'No refund policy for this cancellation';
        end if;
        if v_refunded + new.amount > round(v_paid * v_percent / 100, 2) then
            signal sqlstate '45000' set message_text = 'Refund exceeds the allowed amount';
        end if;
    else
        if v_status = 'CANCELLED' then
            signal sqlstate '45000' set message_text = 'Cancelled orders accept only refunds';
        end if;
        if v_paid + new.amount > v_total then
            signal sqlstate '45000' set message_text = 'Payment exceeds the outstanding balance';
        end if;
        if new.payment_type = 'DEPOSIT' and v_deposited + new.amount < round(v_total * 0.30, 2) then
            signal sqlstate '45000' set message_text = 'Total deposit must reach 30 percent';
        end if;
        if new.payment_type = 'BALANCE' and v_deposited < round(v_total * 0.30, 2) then
            signal sqlstate '45000' set message_text = 'Pay the 30 percent deposit first';
        end if;
        if new.payment_type = 'BALANCE' and new.amount <> v_total - v_paid then
            signal sqlstate '45000' set message_text = 'Balance payment must equal the remaining amount';
        end if;
    end if;
end$$

-- BR-10: inspections only during quality check
create trigger trg_inspections_bi before insert on QualityInspections
for each row
begin
    if not exists (select 1 from Orders
                   where order_id = new.order_id and status = 'QUALITY_CHECK') then
        signal sqlstate '45000' set message_text = 'Order is not in QUALITY_CHECK';
    end if;
end$$

-- Append-only records (CRUD matrix: no update, no delete)
create trigger trg_payments_bu before update on Payments for each row
begin signal sqlstate '45000' set message_text = 'Payments are append-only'; end$$
create trigger trg_payments_bd before delete on Payments for each row
begin signal sqlstate '45000' set message_text = 'Payments are append-only'; end$$
create trigger trg_history_bu before update on OrderStatusHistory for each row
begin signal sqlstate '45000' set message_text = 'Status history is append-only'; end$$
create trigger trg_history_bd before delete on OrderStatusHistory for each row
begin signal sqlstate '45000' set message_text = 'Status history is append-only'; end$$
create trigger trg_inspections_bu before update on QualityInspections for each row
begin signal sqlstate '45000' set message_text = 'Inspections are append-only'; end$$
create trigger trg_inspections_bd before delete on QualityInspections for each row
begin signal sqlstate '45000' set message_text = 'Inspections are append-only'; end$$
create trigger trg_documents_bu before update on IssuedDocuments for each row
begin signal sqlstate '45000' set message_text = 'Issued documents are immutable'; end$$
create trigger trg_documents_bd before delete on IssuedDocuments for each row
begin signal sqlstate '45000' set message_text = 'Issued documents are immutable'; end$$

/* ---------------------------------------------------------
   5  INVOICE NUMBERING: no gaps
   Do not call inside an open transaction.
   --------------------------------------------------------- */
create procedure sp_issue_invoice(in p_order_id int)
begin
    declare v_year   smallint default year(current_date);
    declare v_number int;
    declare exit handler for sqlexception
    begin
        rollback;
        resignal;
    end;

    start transaction;

    if not exists (select 1 from Orders
                   where order_id = p_order_id and status <> 'CANCELLED' for share) then
        signal sqlstate '45000' set message_text = 'Order not found or cancelled';
    end if;

    -- the counter row stays locked until commit; rollback also undoes the increment
    insert into DocumentSequences (doc_type, doc_year, last_number)
    values ('INVOICE', v_year, 1)
    on duplicate key update last_number = last_number + 1;

    select last_number into v_number
    from DocumentSequences
    where doc_type = 'INVOICE' and doc_year = v_year
    for update;

    insert into IssuedDocuments (doc_type, doc_year, doc_number, order_id)
    values ('INVOICE', v_year, v_number, p_order_id);

    commit;

    select v_year as doc_year, v_number as doc_number;
end$$

/* ---------------------------------------------------------
   6  DAILY JOB: cancel unpaid orders (BR-04)
   --------------------------------------------------------- */
create event ev_cancel_overdue_deposits
on schedule every 1 day
do
begin
    drop temporary table if exists tmp_overdue;
    create temporary table tmp_overdue as select order_id from v_overdue_deposits;
    update Orders set status = 'CANCELLED'
    where status = 'CONFIRMED' and order_id in (select order_id from tmp_overdue);
    drop temporary table tmp_overdue;
end$$

delimiter ;
