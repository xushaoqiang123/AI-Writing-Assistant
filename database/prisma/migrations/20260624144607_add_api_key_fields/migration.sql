-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT,
    "avatar_url" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'zh-CN',
    "quotaDaily" INTEGER NOT NULL DEFAULT 20,
    "quotaUsed" INTEGER NOT NULL DEFAULT 0,
    "quota_reset_at" DATETIME,
    "deepseek_api_key" TEXT,
    "preferred_model" TEXT NOT NULL DEFAULT 'deepseek-v4-pro',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);
INSERT INTO "new_users" ("avatar_url", "created_at", "email", "id", "locale", "name", "password_hash", "quotaDaily", "quotaUsed", "quota_reset_at", "updated_at") SELECT "avatar_url", "created_at", "email", "id", "locale", "name", "password_hash", "quotaDaily", "quotaUsed", "quota_reset_at", "updated_at" FROM "users";
DROP TABLE "users";
ALTER TABLE "new_users" RENAME TO "users";
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
