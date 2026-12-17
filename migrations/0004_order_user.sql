-- Link orders to the customer's Clerk account (NULL for guest checkouts), for order history
ALTER TABLE orders ADD COLUMN user_id TEXT;
CREATE INDEX idx_orders_user ON orders (user_id, created_at);
