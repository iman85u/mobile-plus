ALTER TABLE "orders" ADD COLUMN "provinceCode" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cityCode" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shippingProvider" varchar(20);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shippingService" varchar(50);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shippingTrackingCode" varchar(100);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shippingWeightGrams" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shippingPackageWeightGrams" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shippingLengthCm" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shippingWidthCm" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shippingHeightCm" integer;