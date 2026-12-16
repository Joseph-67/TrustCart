-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(36) NOT NULL,
    `fullName` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `stellarPublicKey` VARCHAR(191) NULL,
    `avatarUrl` VARCHAR(512) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    UNIQUE INDEX `users_stellarPublicKey_key`(`stellarPublicKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_roles` (
    `id` VARCHAR(36) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `role` VARCHAR(50) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `user_roles_userId_role_key`(`userId`, `role`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `escrows` (
    `id` VARCHAR(36) NOT NULL,
    `category` VARCHAR(50) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `amount` VARCHAR(32) NOT NULL,
    `currency` VARCHAR(8) NOT NULL DEFAULT 'XLM',
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `initiatorId` VARCHAR(36) NOT NULL,
    `initiatorRole` VARCHAR(50) NOT NULL,
    `counterpartyId` VARCHAR(36) NOT NULL,
    `counterpartyRole` VARCHAR(50) NOT NULL,
    `contractId` VARCHAR(64) NULL,
    `txHash` VARCHAR(64) NULL,
    `expiresAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `escrows_initiatorId_idx`(`initiatorId`),
    INDEX `escrows_counterpartyId_idx`(`counterpartyId`),
    INDEX `escrows_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `milestones` (
    `id` VARCHAR(36) NOT NULL,
    `escrowId` VARCHAR(36) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `amount` VARCHAR(32) NOT NULL,
    `dueDate` DATETIME(3) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `milestones_escrowId_idx`(`escrowId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `escrow_transactions` (
    `id` VARCHAR(36) NOT NULL,
    `escrowId` VARCHAR(36) NOT NULL,
    `type` VARCHAR(32) NOT NULL,
    `txHash` VARCHAR(64) NOT NULL,
    `amount` VARCHAR(32) NOT NULL,
    `currency` VARCHAR(8) NOT NULL DEFAULT 'XLM',
    `fromAddress` VARCHAR(64) NOT NULL,
    `toAddress` VARCHAR(64) NOT NULL,
    `ledger` INTEGER NULL,
    `memo` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `escrow_transactions_txHash_key`(`txHash`),
    INDEX `escrow_transactions_escrowId_idx`(`escrowId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `escrow_events` (
    `id` VARCHAR(36) NOT NULL,
    `escrowId` VARCHAR(36) NOT NULL,
    `actorId` VARCHAR(36) NOT NULL,
    `type` VARCHAR(64) NOT NULL,
    `metadata` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `escrow_events_escrowId_idx`(`escrowId`),
    INDEX `escrow_events_actorId_idx`(`actorId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `escrows` ADD CONSTRAINT `escrows_initiatorId_fkey` FOREIGN KEY (`initiatorId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `escrows` ADD CONSTRAINT `escrows_counterpartyId_fkey` FOREIGN KEY (`counterpartyId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `milestones` ADD CONSTRAINT `milestones_escrowId_fkey` FOREIGN KEY (`escrowId`) REFERENCES `escrows`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `escrow_transactions` ADD CONSTRAINT `escrow_transactions_escrowId_fkey` FOREIGN KEY (`escrowId`) REFERENCES `escrows`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `escrow_events` ADD CONSTRAINT `escrow_events_escrowId_fkey` FOREIGN KEY (`escrowId`) REFERENCES `escrows`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `escrow_events` ADD CONSTRAINT `escrow_events_actorId_fkey` FOREIGN KEY (`actorId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
