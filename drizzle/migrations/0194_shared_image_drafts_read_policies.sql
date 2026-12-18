DROP POLICY shared_image_drafts_own_read ON public.shared_image_drafts;
CREATE POLICY shared_image_drafts_own_read ON public.shared_image_drafts FOR SELECT TO authenticated
 USING (owner_user_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.platform_team_members member WHERE member.user_id = (select auth.uid()) AND member.is_super AND member.status = 'attivo'));
DROP POLICY shared_image_versions_super_read ON public.shared_product_image_versions;
CREATE POLICY shared_image_versions_super_read ON public.shared_product_image_versions FOR SELECT TO authenticated
 USING (EXISTS (SELECT 1 FROM public.platform_team_members member WHERE member.user_id = (select auth.uid()) AND member.is_super AND member.status = 'attivo'));