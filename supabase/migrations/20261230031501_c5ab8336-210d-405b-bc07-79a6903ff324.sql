CREATE OR REPLACE FUNCTION public.place_customer_order(
  _customer_id uuid,
  _items jsonb,
  _delivery_name text,
  _delivery_phone text,
  _delivery_panchayath_id uuid,
  _delivery_ward_number integer,
  _delivery_address text,
  _notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_row record;
  v_product public.products%ROWTYPE;
  v_unit_price numeric(10,2);
  v_subtotal numeric(10,2) := 0;
  v_first_image text;
BEGIN
  IF _customer_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.customers WHERE id = _customer_id) THEN
    RAISE EXCEPTION 'CUSTOMER_NOT_FOUND';
  END IF;

  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'EMPTY_ORDER';
  END IF;

  INSERT INTO public.orders (
    customer_id, status, payment_method, payment_status,
    subtotal, stitching_total, total_amount,
    delivery_name, delivery_phone, delivery_panchayath_id,
    delivery_ward_number, delivery_address, notes
  ) VALUES (
    _customer_id, 'placed', 'pending', 'pending',
    0, 0, 0,
    trim(_delivery_name), trim(_delivery_phone), _delivery_panchayath_id,
    _delivery_ward_number, trim(coalesce(_delivery_address, '')), NULLIF(trim(coalesce(_notes, '')), '')
  )
  RETURNING id INTO v_order_id;

  -- Same product listed twice is added up; products are locked in a fixed order.
  FOR v_row IN
    SELECT (item->>'product_id')::uuid AS product_id,
           SUM((item->>'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(_items) AS item
    GROUP BY 1
    ORDER BY 1
  LOOP
    IF v_row.quantity IS NULL OR v_row.quantity <= 0 THEN
      RAISE EXCEPTION 'INVALID_QUANTITY';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = v_row.product_id AND is_active = true
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'PRODUCT_UNAVAILABLE';
    END IF;

    IF v_product.stock_quantity < v_row.quantity THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK:%', v_product.id;
    END IF;

    UPDATE public.products
    SET stock_quantity = stock_quantity - v_row.quantity
    WHERE id = v_product.id;

    v_unit_price := coalesce(v_product.sale_price, v_product.price);

    v_first_image := CASE
      WHEN jsonb_typeof(v_product.images) = 'array' AND jsonb_array_length(v_product.images) > 0
      THEN v_product.images->>0
      ELSE NULL
    END;

    INSERT INTO public.order_items (
      order_id, product_id, product_name_snapshot, product_image_snapshot,
      unit_price_snapshot, stitching_price_snapshot, quantity,
      stitching_required, line_total
    ) VALUES (
      v_order_id, v_product.id,
      CASE WHEN trim(v_product.name_ml) <> '' THEN v_product.name_ml || ' (' || v_product.name || ')' ELSE v_product.name END,
      v_first_image, v_unit_price, 0, v_row.quantity, false,
      v_unit_price * v_row.quantity
    );

    v_subtotal := v_subtotal + (v_unit_price * v_row.quantity);
  END LOOP;

  UPDATE public.orders
  SET subtotal = v_subtotal, stitching_total = 0, total_amount = v_subtotal
  WHERE id = v_order_id;

  RETURN v_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.place_customer_order(uuid, jsonb, text, text, uuid, integer, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.place_customer_order(uuid, jsonb, text, text, uuid, integer, text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_customer_order(uuid, jsonb, text, text, uuid, integer, text, text) TO service_role;