CREATE TYPE "public"."booking_boarding_status" AS ENUM('not_started', 'boarded', 'completed');--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "boarding_token" text NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "boarding_status" "booking_boarding_status" DEFAULT 'not_started' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_boarding_token_idx" ON "bookings" USING btree ("boarding_token");