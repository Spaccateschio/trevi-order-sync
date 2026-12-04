REVOKE ALL ON public.hopper_station_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.hopper_stations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.hopper_stations TO authenticated;