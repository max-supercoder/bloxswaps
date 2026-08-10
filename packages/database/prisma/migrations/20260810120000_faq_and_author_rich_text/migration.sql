-- Three plain-text columns become the same Tiptap document shape the post and page bodies
-- already use, so one editor and one renderer serve all of them.
--
-- Everything converts in place rather than dropping and re-adding: these hold live author bios
-- and published FAQ answers, and a drop would lose them silently.
--
-- An empty string becomes an empty paragraph, because a text node with no text is not valid
-- Tiptap and would break the renderer.

-- AlterTable: FAQ answers become rich text
ALTER TABLE "faq_translation"
  ALTER COLUMN "answer" TYPE JSONB USING (
    CASE
      WHEN "answer" = '' THEN
        '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb
      ELSE
        jsonb_build_object('type', 'doc', 'content', jsonb_build_array(
          jsonb_build_object('type', 'paragraph', 'content', jsonb_build_array(
            jsonb_build_object('type', 'text', 'text', "answer")))))
    END
  );

-- AlterTable: author bio becomes rich text, staying NULL when unset
ALTER TABLE "author"
  ALTER COLUMN "bio" TYPE JSONB USING (
    CASE
      WHEN "bio" IS NULL THEN NULL
      WHEN "bio" = '' THEN
        '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb
      ELSE
        jsonb_build_object('type', 'doc', 'content', jsonb_build_array(
          jsonb_build_object('type', 'paragraph', 'content', jsonb_build_array(
            jsonb_build_object('type', 'text', 'text', "bio")))))
    END
  );

-- AlterTable: social links gain a platform label. Existing rows keep their URL with an empty
-- label; the author page falls back to deriving the network from the hostname, as it does today.
-- Done as add/populate/rename because Postgres rejects a subquery inside ALTER ... USING, and
-- unnesting the array needs one.
ALTER TABLE "author" ADD COLUMN "social_links_json" JSONB NOT NULL DEFAULT '[]';

UPDATE "author"
SET "social_links_json" = COALESCE(
  (
    SELECT jsonb_agg(jsonb_build_object('label', '', 'url', link))
    FROM unnest("social_links") AS link
  ),
  '[]'::jsonb
);

ALTER TABLE "author" DROP COLUMN "social_links";
ALTER TABLE "author" RENAME COLUMN "social_links_json" TO "social_links";
