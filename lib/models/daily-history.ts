import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

/**
 * An item's main number at the end of each day (UTC), kept for good. Snapshots expire; this doesn't.
 * One document holds a month, so a year takes 12 small documents instead of 365.
 */
const dailyHistorySchema = new Schema({
  itemId: { type: Schema.Types.ObjectId, ref: "Item", required: true },
  /** "2026-12" */
  month: { type: String, required: true },
  /** Day of the month, "01" to "31", and the value. */
  days: { type: Map, of: Number, required: true },
  /** Midnight of the newest day in here. The next run continues from the newest one of all. */
  lastDay: { type: Date, required: true },
});

dailyHistorySchema.index({ itemId: 1, month: 1 }, { unique: true });
dailyHistorySchema.index({ lastDay: -1 });

export type DailyHistoryData = Omit<InferSchemaType<typeof dailyHistorySchema>, "days"> & { days: Record<string, number> };
export const DailyHistory: Model<DailyHistoryData> =
  (mongoose.models.DailyHistory as Model<DailyHistoryData> | undefined) ??
  mongoose.model<DailyHistoryData>("DailyHistory", dailyHistorySchema as unknown as Schema<DailyHistoryData>);
