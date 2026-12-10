ALTER POLICY shared_images_read ON public.shared_product_images
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.company_members AS member
    WHERE member.user_id = (SELECT auth.uid())
      AND member.status = 'attivo'
  )
  OR EXISTS (
    SELECT 1
    FROM public.platform_team_members AS member
    WHERE member.user_id = (SELECT auth.uid())
      AND member.status = 'attivo'
  )
);

COMMENT ON POLICY shared_images_read ON public.shared_product_images IS 'Shared gallery metadata is readable only by callers with active company or platform membership; signup alone grants no access. The library intentionally remains shared, not uploader-owned.';