import mongoose from 'mongoose';

/**
 * Persistent Platform & Admin Audit Log Schema
 * Powers the Live Platform Logs feed in the Admin Portal (Proposal Section 3)
 */
const auditLogSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ['MODERATION', 'SECURITY', 'BOOKING', 'HOLD', 'REVIEW', 'SYSTEM'],
      default: 'SYSTEM',
      index: true,
    },
    severity: {
      type: String,
      enum: ['info', 'success', 'warning', 'danger'],
      default: 'info',
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: {
      type: String,
      trim: true,
      default: 'System',
    },
    targetEntity: {
      type: String,
      enum: ['TURF', 'USER', 'BOOKING', 'SLOT_HOLD', 'REVIEW', 'SYSTEM'],
      default: 'SYSTEM',
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    targetLabel: {
      type: String,
      trim: true,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ category: 1, createdAt: -1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;
