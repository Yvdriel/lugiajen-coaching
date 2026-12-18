CREATE TYPE "public"."transcript_language" AS ENUM('nl', 'en');--> statement-breakpoint
CREATE TYPE "public"."transcript_status" AS ENUM('transcribing', 'ready', 'failed');--> statement-breakpoint
CREATE TABLE "feedback_transcripts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"athlete_id" uuid NOT NULL,
	"feedback_id" uuid,
	"status" "transcript_status" DEFAULT 'transcribing' NOT NULL,
	"language" "transcript_language" DEFAULT 'nl' NOT NULL,
	"duration_sec" integer NOT NULL,
	"audio_pathname" text,
	"segments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"speaker_names" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "feedback_transcripts" ADD CONSTRAINT "feedback_transcripts_athlete_id_athletes_id_fk" FOREIGN KEY ("athlete_id") REFERENCES "public"."athletes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_transcripts" ADD CONSTRAINT "feedback_transcripts_feedback_id_feedback_forms_id_fk" FOREIGN KEY ("feedback_id") REFERENCES "public"."feedback_forms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "feedback_transcripts_feedback_idx" ON "feedback_transcripts" USING btree ("feedback_id");--> statement-breakpoint
CREATE INDEX "feedback_transcripts_athlete_idx" ON "feedback_transcripts" USING btree ("athlete_id");