import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

/** One post on one network. Saved before it is sent, so two runs can never post the same day twice. */
const socialPostSchema = new Schema({
  /** "2026-12-30" */
  day: { type: String, required: true },
  network: { type: String, required: true },
  at: { type: Date, required: true },
  itemIds: { type: [{ type: Schema.Types.ObjectId, ref: "Item" }], default: [] },
});

socialPostSchema.index({ day: 1, network: 1 }, { unique: true });

export type SocialPostData = InferSchemaType<typeof socialPostSchema>;
export const SocialPost: Model<SocialPostData> =
  (mongoose.models.SocialPost as Model<SocialPostData> | undefined) ?? mongoose.model<SocialPostData>("SocialPost", socialPostSchema);
