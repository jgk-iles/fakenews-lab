-- INSERT INTO users (clerk_user_id, stripe_customer_id) VALUES ('user_test', 'cus_test');
-- INSERT INTO subscriptions (stripe_subscription_id, clerk_user_id, stripe_customer_id, status)
-- VALUES ('sub_test', 'user_test', 'cus_test', 'active');

DELETE FROM subscriptions WHERE clerk_user_id = 'user_test';
DELETE FROM users WHERE clerk_user_id = 'user_test';