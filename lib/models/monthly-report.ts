import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { AI_TAGS, ITEM_TYPES } from "../constants";

const counted = { count: { type: Number, required: true } } as const;

/** What happened in one month. Rewritten during the month, then left alone. */
const monthlyReportSchema = new Schema({
  /** "2026-12" */
  month: { type: String, required: true },
  updatedAt: { type: Date, required: true },
  /** The first day we have numbers for. Later than the 1st only in the month ModelPulse started. */
  since: { type: Date, required: true },
  /** Fastest growers, best first within each type. */
  entries: {
    type: [new Schema({ itemId: { type: Schema.Types.ObjectId, ref: "Item", required: true }, growth: { type: Number, required: true } }, { _id: false })],
    default: [],
  },
  /** Published this month: per type, topic and programming language. */
  found: { type: [new Schema({ type: { type: String, enum: ITEM_TYPES, required: true }, ...counted }, { _id: false })], default: [] },
  topics: { type: [new Schema({ tag: { type: String, enum: AI_TAGS, required: true }, ...counted }, { _id: false })], default: [] },
  languages: { type: [new Schema({ name: { type: String, required: true }, ...counted }, { _id: false })], default: [] },
});

monthlyReportSchema.index({ month: -1 }, { unique: true });

export type MonthlyReportData = InferSchemaType<typeof monthlyReportSchema>;
export const MonthlyReport: Model<MonthlyReportData> =
  (mongoose.models.MonthlyReport as Model<MonthlyReportData> | undefined) ?? mongoose.model<MonthlyReportData>("MonthlyReport", monthlyReportSchema);
