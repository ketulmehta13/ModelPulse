import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { SNAPSHOT_TTL_DAYS } from "../constants";

const snapshotSchema = new Schema({
  itemId: { type: Schema.Types.ObjectId, ref: "Item", required: true },
  at: { type: Date, required: true },
  likes: { type: Number, default: 0 },
  downloads: { type: Number, default: 0 },
  stars: { type: Number, default: 0 },
  upvotes: { type: Number, default: 0 },
});

snapshotSchema.index({ itemId: 1, at: -1 });
snapshotSchema.index({ at: 1 }, { expireAfterSeconds: SNAPSHOT_TTL_DAYS * 86_400 });

export type MetricSnapshotData = InferSchemaType<typeof snapshotSchema>;
export const MetricSnapshot: Model<MetricSnapshotData> =
  (mongoose.models.MetricSnapshot as Model<MetricSnapshotData> | undefined) ??
  mongoose.model<MetricSnapshotData>("MetricSnapshot", snapshotSchema);
