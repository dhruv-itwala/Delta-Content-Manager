import mongoose from 'mongoose';

/**
 * SystemIncident Model
 * Durable system-level security, integrity, and compensation audit log.
 *
 * CRITICAL DESIGN GUARANTEE:
 * This collection is deliberately NOT included in any brand deletion cascade
 * or tenant purge operation. Records created here persist indefinitely
 * across brand deletions to provide an immutable operational audit trail.
 */
const systemIncidentSchema = new mongoose.Schema(
  {
    incidentType: {
      type: String,
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
      default: 'CRITICAL',
      index: true,
    },
    brandId: {
      type: mongoose.Schema.Types.Mixed,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.Mixed,
      index: true,
    },
    entityType: {
      type: String,
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.Mixed,
    },
    error: {
      type: String,
      required: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    resolved: {
      type: Boolean,
      default: false,
      index: true,
    },
    resolvedAt: {
      type: Date,
    },
    resolvedBy: {
      type: String,
    },
  },
  {
    timestamps: true,
    bufferCommands: false,
  }
);

export const SystemIncident =
  mongoose.models.SystemIncident || mongoose.model('SystemIncident', systemIncidentSchema);

/**
 * Durably records a system integrity incident to the database.
 * Fails gracefully to stderr if database write fails, ensuring the primary
 * execution thread is not blocked by logging failures while preserving audit visibility.
 */
export async function recordSystemIncident(incidentData) {
  try {
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      return await SystemIncident.create({
        ...incidentData,
        severity: incidentData.severity || 'CRITICAL',
      });
    }
  } catch (err) {
    console.error('[CRITICAL AUDIT INCIDENT] Failed to write incident to SystemIncident collection:', err.message);
  }
  return null;
}
