import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const TWO_DAYS = 2 * 86_400;

/** How many questions were asked in a day, in total and by one visitor. The key is a hash: no address is stored. */
const askCountSchema = new Schema({
  key: { type: String, required: true },
  count: { type: Number, default: 0 },
  at: { type: Date, required: true },
});
askCountSchema.index({ key: 1 }, { unique: true });
askCountSchema.index({ at: 1 }, { expireAfterSeconds: TWO_DAYS });

/** Answers kept for a day, so the same question doesn't use the AI twice. The question is stored only as a hash. */
const askAnswerSchema = new Schema({
  key: { type: String, required: true },
  answer: { type: String, required: true },
  sources: { type: [new Schema({ title: String, path: String }, { _id: false })], default: [] },
  at: { type: Date, required: true },
});
askAnswerSchema.index({ key: 1 }, { unique: true });
askAnswerSchema.index({ at: 1 }, { expireAfterSeconds: TWO_DAYS / 2 });

export type AskCountData = InferSchemaType<typeof askCountSchema>;
export type AskAnswerData = InferSchemaType<typeof askAnswerSchema>;
export const AskCount: Model<AskCountData> =
  (mongoose.models.AskCount as Model<AskCountData> | undefined) ?? mongoose.model<AskCountData>("AskCount", askCountSchema);
export const AskAnswer: Model<AskAnswerData> =
  (mongoose.models.AskAnswer as Model<AskAnswerData> | undefined) ?? mongoose.model<AskAnswerData>("AskAnswer", askAnswerSchema);
