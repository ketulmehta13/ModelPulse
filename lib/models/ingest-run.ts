import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { ADAPTERS } from "../constants";

const ingestRunSchema = new Schema({
  source: { type: String, enum: ADAPTERS, required: true },
  startedAt: { type: Date, required: true },
  finishedAt: { type: Date },
  itemsIn: { type: Number, default: 0 },
  saved: { type: Number, default: 0 },
  rejected: { type: Number, default: 0 },
  // Valid, but filtered out by the adapter.
  skipped: { type: Number, default: 0 },
  error: { type: String },
});

ingestRunSchema.index({ source: 1, startedAt: -1 });

export type IngestRunData = InferSchemaType<typeof ingestRunSchema>;
export const IngestRun: Model<IngestRunData> =
  (mongoose.models.IngestRun as Model<IngestRunData> | undefined) ??
  mongoose.model<IngestRunData>("IngestRun", ingestRunSchema);
