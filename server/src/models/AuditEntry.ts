import { Schema, model } from 'mongoose';

const changeSchema = new Schema(
  {
    field: { type: String, required: true },
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
  },
  { _id: false },
);

const auditEntrySchema = new Schema(
  {
    flagKey: { type: String, required: true },
    action: { type: String, enum: ['created', 'updated', 'deleted'], required: true },
    actor: { type: String, required: true },
    changes: { type: [changeSchema], required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

// History is always read per flag, newest first.
auditEntrySchema.index({ flagKey: 1, createdAt: -1 });

export const AuditEntry = model('AuditEntry', auditEntrySchema);
