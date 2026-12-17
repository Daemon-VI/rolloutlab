import { Schema, model } from 'mongoose';

const flagSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, immutable: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    enabled: { type: Boolean, required: true, default: false },
    rolloutPercentage: { type: Number, required: true, min: 0, max: 100, default: 0 },
    allowlist: { type: [String], required: true, default: [] },
    // Goes up by one on every save, so a save based on stale data can be rejected.
    version: { type: Number, required: true, default: 1 },
  },
  { timestamps: true, versionKey: false },
);

export const Flag = model('Flag', flagSchema);
