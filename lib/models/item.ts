import mongoose, { Schema, type HydratedDocument, type InferSchemaType, type Model } from "mongoose";
import { AI_TAGS, DESCRIPTION_MAX, ITEM_STATUSES, ITEM_TYPES, LEVELS, SOURCES } from "../constants";

const itemRef = { type: Schema.Types.ObjectId, ref: "Item" } as const;

const aiSchema = new Schema(
  {
    summary: { type: String, required: true },
    whyItMatters: { type: String, required: true },
    level: { type: String, enum: LEVELS, required: true },
    model: { type: String, required: true },
    generatedAt: { type: Date, required: true },
    contentHash: { type: String, required: true },
    // When the source text was last compared with contentHash.
    checkedAt: { type: Date },
  },
  { _id: false },
);

const itemSchema = new Schema(
  {
    type: { type: String, enum: ITEM_TYPES, required: true },
    source: { type: String, enum: SOURCES, required: true },
    sourceId: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true },
    url: { type: String, required: true },
    orgOrAuthors: { type: [String], default: [] },
    description: { type: String, default: "", maxlength: DESCRIPTION_MAX },
    // Papers only: shown collapsed on the paper page and used for the AI summary.
    abstract: { type: String },
    // Papers only: "owner/name" of the code on GitHub, when the source names it.
    githubRepo: { type: String },
    tags: { type: [String], default: [] },
    aiTags: { type: [{ type: String, enum: AI_TAGS }], default: [] },
    license: { type: String },
    pipelineTag: { type: String },
    // Repos only: main programming language in lower case, and ids from lib/frameworks.ts that the repo names.
    // Not called "language": the text index would read that as the language the text is written in.
    stack: { type: String },
    frameworks: { type: [String], default: undefined },
    // Models only: number of parameters. Null once checked without finding a usable number.
    params: { type: Number },
    // Models only: the model it was made from, and how. See ingest/types.ts.
    baseModel: { type: String },
    baseKind: { type: String },
    metrics: {
      likes: { type: Number, default: 0, min: 0 },
      downloads: { type: Number, default: 0, min: 0 },
      stars: { type: Number, default: 0, min: 0 },
      upvotes: { type: Number, default: 0, min: 0 },
    },
    trend: {
      score: { type: Number, default: 0 },
      delta24h: { type: Number, default: 0 },
      delta7d: { type: Number, default: 0 },
    },
    ai: { type: aiSchema },
    // Set when no usable summary could be written, so the item isn't retried on every run.
    aiSkippedAt: { type: Date },
    // arXiv ids the source mentions. Kept so a link can be made later,
    // when the paper itself arrives after the model or repo.
    arxivIds: { type: [String], default: [] },
    links: {
      paperId: itemRef,
      modelIds: { type: [itemRef], default: [] },
      repoIds: { type: [itemRef], default: [] },
    },
    publishedAt: { type: Date, required: true },
    firstSeenAt: { type: Date, required: true },
    // Repos only: the first day we listed it and its stars then. Written once by ingest/spotted.ts.
    spotted: { type: new Schema({ at: { type: Date, required: true }, stars: { type: Number, required: true } }, { _id: false }) },
    // Hidden items only: the slug of the page that took over, after a project got a new name.
    movedTo: { type: String },
    // When its source said that it no longer exists.
    goneAt: { type: Date },
    // Repos only: when its README was last checked by ingest/lookalikes.ts.
    readmeCheckedAt: { type: Date },
    lastSeenAt: { type: Date, required: true },
    status: { type: String, enum: ITEM_STATUSES, default: "active" },
  },
  { timestamps: true },
);

itemSchema.index({ source: 1, sourceId: 1 }, { unique: true });
itemSchema.index({ slug: 1 }, { unique: true });
itemSchema.index({ title: "text", description: "text" }, { weights: { title: 5, description: 1 } });
// _id is the tie-breaker for cursor pagination.
itemSchema.index({ type: 1, "trend.score": -1, _id: -1 });
itemSchema.index({ "trend.score": -1, _id: -1 });
itemSchema.index({ aiTags: 1, "trend.score": -1, _id: -1 });
itemSchema.index({ stack: 1, "trend.score": -1, _id: -1 });
itemSchema.index({ frameworks: 1, "trend.score": -1, _id: -1 });
itemSchema.index({ publishedAt: -1 });
itemSchema.index({ firstSeenAt: -1 });

export type ItemData = InferSchemaType<typeof itemSchema>;
export type ItemDoc = HydratedDocument<ItemData>;
export const Item: Model<ItemData> =
  (mongoose.models.Item as Model<ItemData> | undefined) ?? mongoose.model<ItemData>("Item", itemSchema);
