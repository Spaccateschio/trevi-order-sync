"""Exercise the deployed storage predicate with isolated, in-memory SQL rows."""
import re
import sqlite3
import unittest
from pathlib import Path

MIGRATION = Path(__file__).resolve().parents[1] / "drizzle/migrations/0169_shared_image_storage_authorized_read.sql"


class SharedImageStorageAccess(unittest.TestCase):
    def setUp(self):
        match = re.search(r"USING \((.*)\);", MIGRATION.read_text(), re.S)
        if match is None:
            self.fail("Storage authorization predicate missing")
        self.predicate = match.group(1).replace("(SELECT auth.uid())", ":caller").replace("storage.objects.name", "objects.name")
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript("""
            ATTACH DATABASE ':memory:' AS public;
            ATTACH DATABASE ':memory:' AS storage;
            CREATE TABLE public.shared_product_images(image_path TEXT);
            CREATE TABLE public.company_members(user_id TEXT, status TEXT);
            CREATE TABLE public.platform_team_members(user_id TEXT, status TEXT);
            CREATE TABLE storage.objects(bucket_id TEXT, name TEXT);
            INSERT INTO public.shared_product_images VALUES ('shared.webp');
            INSERT INTO public.company_members VALUES ('buyer', 'attivo'), ('inactive-buyer', 'disattivato');
            INSERT INTO public.platform_team_members VALUES ('admin', 'attivo'), ('revoked-admin', 'revocato');
        """)

    def allowed(self, caller, bucket="shared-product-images", path="shared.webp"):
        self.db.execute("DELETE FROM storage.objects")
        self.db.execute("INSERT INTO storage.objects VALUES (?, ?)", (bucket, path))
        row = self.db.execute(f"SELECT EXISTS(SELECT 1 FROM storage.objects AS objects WHERE {self.predicate})", {"caller": caller}).fetchone()
        return row == (1,)

    def test_active_company_member_can_read_another_uploaders_shared_image(self):
        self.assertTrue(self.allowed("buyer"))

    def test_active_platform_member_without_a_company_can_read(self):
        self.assertTrue(self.allowed("admin"))

    def test_signup_alone_does_not_grant_access(self):
        self.assertFalse(self.allowed("new-signup"))

    def test_anonymous_access_is_denied(self):
        self.assertFalse(self.allowed(None))

    def test_inactive_company_member_is_denied(self):
        self.assertFalse(self.allowed("inactive-buyer"))

    def test_revoked_platform_member_is_denied(self):
        self.assertFalse(self.allowed("revoked-admin"))

    def test_unregistered_file_is_denied_even_to_admin(self):
        self.assertFalse(self.allowed("admin", path="orphan.webp"))

    def test_other_buckets_are_not_opened_by_the_shared_gallery_policy(self):
        self.assertFalse(self.allowed("buyer", bucket="product-images"))


if __name__ == "__main__":
    unittest.main()