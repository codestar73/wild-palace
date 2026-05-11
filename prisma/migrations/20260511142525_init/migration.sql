-- CreateTable
CREATE TABLE "KeywordCandidate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en-us',
    "intentJson" TEXT NOT NULL,
    "clusterKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "matchedCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PlpPage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "keywordCandidateId" TEXT,
    "primaryKeyword" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en-us',
    "slug" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "intentJson" TEXT NOT NULL,
    "productIdsJson" TEXT NOT NULL,
    "contentJson" TEXT,
    "seoJson" TEXT,
    "shopifyPageId" TEXT,
    "canonicalPlpId" TEXT,
    "noindex" BOOLEAN NOT NULL DEFAULT true,
    "productCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PlpPage_keywordCandidateId_fkey" FOREIGN KEY ("keywordCandidateId") REFERENCES "KeywordCandidate" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppSettings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "aiProvider" TEXT NOT NULL DEFAULT 'mock',
    "aiModel" TEXT NOT NULL DEFAULT 'mock-seo-writer',
    "defaultLocales" TEXT NOT NULL DEFAULT 'en-us',
    "brandTone" TEXT NOT NULL DEFAULT 'Premium, practical, interior-design-led',
    "competitorUrls" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "KeywordCandidate_shop_status_idx" ON "KeywordCandidate"("shop", "status");

-- CreateIndex
CREATE INDEX "KeywordCandidate_shop_clusterKey_idx" ON "KeywordCandidate"("shop", "clusterKey");

-- CreateIndex
CREATE INDEX "PlpPage_shop_status_idx" ON "PlpPage"("shop", "status");

-- CreateIndex
CREATE INDEX "PlpPage_shop_primaryKeyword_idx" ON "PlpPage"("shop", "primaryKeyword");

-- CreateIndex
CREATE UNIQUE INDEX "PlpPage_shop_locale_slug_key" ON "PlpPage"("shop", "locale", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "AppSettings_shop_key" ON "AppSettings"("shop");
