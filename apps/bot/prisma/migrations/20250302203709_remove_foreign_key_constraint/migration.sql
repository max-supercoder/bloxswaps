-- CreateTable
CREATE TABLE `TradeQueue` (
    `tradeId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `userName` VARCHAR(191) NOT NULL,
    `position` INTEGER NOT NULL AUTO_INCREMENT,

    UNIQUE INDEX `TradeQueue_position_key`(`position`),
    INDEX `TradeQueue_userId_idx`(`userId`),
    INDEX `TradeQueue_userName_idx`(`userName`),
    INDEX `TradeQueue_position_idx`(`position`),
    PRIMARY KEY (`tradeId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TradeHistory` (
    `tradeId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `userName` VARCHAR(191) NOT NULL,
    `status` ENUM('COMPLETED', 'CANCELLED') NOT NULL,
    `reason` VARCHAR(191) NULL,

    INDEX `TradeHistory_userId_idx`(`userId`),
    INDEX `TradeHistory_tradeId_idx`(`tradeId`),
    INDEX `TradeHistory_status_idx`(`status`),
    PRIMARY KEY (`tradeId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TradeItems` (
    `id` VARCHAR(191) NOT NULL,
    `tradeId` VARCHAR(191) NOT NULL,
    `tradeType` ENUM('GIVE', 'RECEIVE') NOT NULL,
    `category` ENUM('Weapons', 'Pets') NOT NULL,
    `inGameName` VARCHAR(191) NOT NULL,
    `displayName` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `assetId` VARCHAR(191) NOT NULL,

    INDEX `TradeItems_tradeId_idx`(`tradeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CompletedItems` (
    `id` VARCHAR(191) NOT NULL,
    `tradeId` VARCHAR(191) NOT NULL,
    `tradeType` ENUM('GIVE', 'RECEIVE') NOT NULL,
    `category` ENUM('Weapons', 'Pets') NOT NULL,
    `inGameName` VARCHAR(191) NOT NULL,
    `displayName` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `assetId` VARCHAR(191) NOT NULL,
    `status` ENUM('COMPLETED', 'CANCELLED') NOT NULL,

    INDEX `CompletedItems_tradeId_idx`(`tradeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Blacklist` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` VARCHAR(191) NOT NULL,
    `userName` VARCHAR(191) NOT NULL,
    `reason` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Blacklist_userId_idx`(`userId`),
    INDEX `Blacklist_userName_idx`(`userName`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ItemDetails` (
    `id` VARCHAR(191) NOT NULL,
    `inGameName` VARCHAR(191) NOT NULL,
    `displayName` VARCHAR(191) NULL,
    `rarity` VARCHAR(191) NULL,
    `category` ENUM('Weapons', 'Pets') NOT NULL,
    `assetId` VARCHAR(191) NOT NULL,
    `totalQuantity` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `ItemDetails_inGameName_key`(`inGameName`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BotInventory` (
    `botId` VARCHAR(191) NOT NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL,

    PRIMARY KEY (`botId`, `itemId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Bot` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `game` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `placeId` VARCHAR(191) NULL,
    `accessCode` VARCHAR(191) NULL,
    `port` INTEGER NULL,

    UNIQUE INDEX `Bot_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Cookies` (
    `id` VARCHAR(191) NOT NULL,
    `botId` VARCHAR(191) NOT NULL,
    `cookie` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `TradeItems` ADD CONSTRAINT `TradeItems_tradeQueue_fkey` FOREIGN KEY (`tradeId`) REFERENCES `TradeQueue`(`tradeId`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CompletedItems` ADD CONSTRAINT `CompletedItems_tradeHistory_fkey` FOREIGN KEY (`tradeId`) REFERENCES `TradeHistory`(`tradeId`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BotInventory` ADD CONSTRAINT `BotInventory_botId_fkey` FOREIGN KEY (`botId`) REFERENCES `Bot`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BotInventory` ADD CONSTRAINT `BotInventory_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `ItemDetails`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Cookies` ADD CONSTRAINT `Cookies_botId_fkey` FOREIGN KEY (`botId`) REFERENCES `Bot`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
