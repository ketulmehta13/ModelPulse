import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

/** One week's top items, best first within each type. Rewritten during its week, then left alone. */
const digestSchema = new Schema({
  week: { type: String, required: true },
  updatedAt: { type: Date, required: true },
  entries: {
    type: [new Schema({
      itemId: { type: Schema.Types.ObjectId, ref: "Item", required: true },
      // Growth over seven days, as it was that week.
      growth: { type: Number, required: true },
    }, { _id: false })],
    default: [],
  },
});

digestSchema.index({ week: -1 }, { unique: true });

export type DigestData = InferSchemaType<typeof digestSchema>;
export const Digest: Model<DigestData> =
  (mongoose.models.Digest as Model<DigestData> | undefined) ?? mongoose.model<DigestData>("Digest", digestSchema);
