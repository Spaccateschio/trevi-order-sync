"""Exercise the deployed shared-gallery metadata predicate with isolated SQL rows."""
import re
import sqlite3
import unittest
from pathlib import Path

MIGRATION = Path(__file__).resolve().parents[1] / "drizzle/migrations/0170_shared_image_metadata_authorized_read.sql"


class SharedImageMetadataAccess(unittest.TestCase):
    def setUp(self):
        match = re.search(r"USING \((.*)\);", MIGRATION.read_text(), re.S)
        if match is None:
            self.fail("Metadata authorization predicate missing")
        self.predicate = match.group(1).replace("(SELECT auth.uid())", ":caller")
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript("""
            ATTACH DATABASE ':memory:' AS public;
            CREATE TABLE public.shared_product_images(id TEXT);
            CREATE TABLE public.company_members(user_id TEXT, status TEXT);
            CREATE TABLE public.platform_team_members(user_id TEXT, status TEXT);
            INSERT INTO public.shared_product_images VALUES ('shared-image');
            INSERT INTO public.company_members VALUES ('buyer', 'attivo'), ('inactive-buyer', 'disattivato');
            INSERT INTO public.platform_team_members VALUES ('admin', 'attivo'), ('revoked-admin', 'revocato');
        """)

    def allowed(self, caller):
        row = self.db.execute(
            f"SELECT EXISTS(SELECT 1 FROM public.shared_product_images WHERE {self.predicate})",
            {"caller": caller},
        ).fetchone()
        return row == (1,)

    def test_active_company_member_can_read_shared_metadata(self):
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


if __name__ == "__main__":
    unittest.main()
