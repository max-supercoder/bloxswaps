-- Rename the table
ALTER TABLE "item_group_membership" RENAME TO "item_group_member";

-- Rename primary key + indexes
ALTER INDEX "item_group_membership_pkey" RENAME TO "item_group_member_pkey";
ALTER INDEX "item_group_membership_item_details_id_idx" RENAME TO "item_group_member_item_details_id_idx";
ALTER INDEX "item_group_membership_group_id_idx" RENAME TO "item_group_member_group_id_idx";
ALTER INDEX "item_group_membership_item_details_id_group_id_key" RENAME TO "item_group_member_item_details_id_group_id_key";

-- Rename foreign-key constraints
ALTER TABLE "item_group_member" RENAME CONSTRAINT "item_group_membership_item_details_id_fkey" TO "item_group_member_item_details_id_fkey";
ALTER TABLE "item_group_member" RENAME CONSTRAINT "item_group_membership_group_id_fkey" TO "item_group_member_group_id_fkey";
