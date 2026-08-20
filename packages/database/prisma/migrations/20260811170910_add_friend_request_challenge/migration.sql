-- CreateTable
CREATE TABLE "friend_request_challenge" (
    "roblox_user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "friend_request_challenge_pkey" PRIMARY KEY ("roblox_user_id")
);

-- CreateTable
CREATE TABLE "friend_request_challenge_bot" (
    "challenge_id" TEXT NOT NULL,
    "bot_id" TEXT NOT NULL,

    CONSTRAINT "friend_request_challenge_bot_pkey" PRIMARY KEY ("challenge_id","bot_id")
);

-- AddForeignKey
ALTER TABLE "friend_request_challenge_bot" ADD CONSTRAINT "friend_request_challenge_bot_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "friend_request_challenge"("roblox_user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "friend_request_challenge_bot" ADD CONSTRAINT "friend_request_challenge_bot_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
