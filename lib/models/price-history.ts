import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

/** What a model cost, kept for good. The first price and every later change are stored, so days without a change take no space. */
const priceHistorySchema = new Schema({
  /** The same key as in ModelPrice. */
  key: { type: String, required: true },
  /** Oldest first. US dollars for a million tokens. */
  prices: {
    type: [new Schema({ at: { type: Date, required: true }, input: { type: Number, required: true }, output: { type: Number, required: true } }, { _id: false })],
    required: true,
  },
});

priceHistorySchema.index({ key: 1 }, { unique: true });

export type PriceHistoryData = InferSchemaType<typeof priceHistorySchema>;
export const PriceHistory: Model<PriceHistoryData> =
  (mongoose.models.PriceHistory as Model<PriceHistoryData> | undefined) ?? mongoose.model<PriceHistoryData>("PriceHistory", priceHistorySchema);
