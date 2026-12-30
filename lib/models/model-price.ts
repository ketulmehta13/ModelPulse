import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

/** What it costs to use a model over the internet, and how people rate its answers. Rewritten once a day. */
const modelPriceSchema = new Schema({
  /** OpenRouter's name for it: "openai/gpt-oss-120b". */
  key: { type: String, required: true },
  name: { type: String, required: true },
  maker: { type: String, required: true },
  /** The same model on Hugging Face, when it can be downloaded. */
  huggingfaceId: { type: String },
  /** US dollars for a million tokens. */
  input: { type: Number, required: true },
  output: { type: Number, required: true },
  /** Tokens it can take in at once. */
  context: { type: Number, required: true },
  releasedAt: { type: Date, required: true },
  /** Arena score of its best tested setting. */
  score: { type: Number },
  codingScore: { type: Number },
  votes: { type: Number },
  /** The day the scores were published. */
  scoredAt: { type: Date },
  updatedAt: { type: Date, required: true },
});

modelPriceSchema.index({ key: 1 }, { unique: true });
modelPriceSchema.index({ huggingfaceId: 1 });

export type ModelPriceData = InferSchemaType<typeof modelPriceSchema>;
export const ModelPrice: Model<ModelPriceData> =
  (mongoose.models.ModelPrice as Model<ModelPriceData> | undefined) ?? mongoose.model<ModelPriceData>("ModelPrice", modelPriceSchema);
