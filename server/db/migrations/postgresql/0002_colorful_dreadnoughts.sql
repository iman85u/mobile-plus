ALTER TABLE "products" ADD COLUMN "weightGrams" integer DEFAULT 500 NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "packageLengthCm" integer DEFAULT 22 NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "packageWidthCm" integer DEFAULT 14 NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "packageHeightCm" integer DEFAULT 10 NOT NULL;