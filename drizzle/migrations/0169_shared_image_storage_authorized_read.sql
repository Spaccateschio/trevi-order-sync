ALTER POLICY shared_images_storage_read ON storage.objects
TO authenticated
USING (
  bucket_id = 'shared-product-images'
  AND EXISTS (
    SELECT 1 FROM public.shared_product_images AS image
    WHERE image.image_path = storage.objects.name
  )
  AND (
    EXISTS (
      SELECT 1 FROM public.company_members AS member
      WHERE member.user_id = (SELECT auth.uid())
        AND member.status = 'attivo'
    )
    OR EXISTS (
      SELECT 1 FROM public.platform_team_members AS member
      WHERE member.user_id = (SELECT auth.uid())
        AND member.status = 'attivo'
    )
  )
);
COMMENT ON POLICY shared_images_storage_read ON storage.objects IS 'Registered shared gallery files only; active company or platform membership of the caller is required. Library files intentionally remain shared, not uploader-owned.';