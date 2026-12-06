-- CreateTable
CREATE TABLE "SectionVisit" (
    "day" DATE NOT NULL,
    "section" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SectionVisit_pkey" PRIMARY KEY ("day","section")
);
