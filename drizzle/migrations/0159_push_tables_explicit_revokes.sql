REVOKE ALL ON public.push_activation, public.push_user_preferences, public.push_devices, public.push_order_events, public.push_deliveries FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.push_user_preferences TO authenticated;
GRANT SELECT (id, company_id, user_id, device_id, platform, label, enabled, last_seen_at, revoked_at, created_at, updated_at) ON public.push_devices TO authenticated;
GRANT SELECT ON public.push_deliveries TO authenticated;
GRANT ALL ON public.push_activation, public.push_user_preferences, public.push_devices, public.push_order_events, public.push_deliveries TO service_role;