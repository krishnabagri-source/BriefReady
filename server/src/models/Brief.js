import mongoose from 'mongoose';

const briefSchema = new mongoose.Schema(
  {
    clientId: {
      type: String,
      required: true,
      index: true,
    },
    deviceId: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    rawText: {
      type: String,
      required: true,
      maxlength: 5000,
    },
    status: {
      type: String,
      enum: ['pending', 'completed'],
      default: 'pending',
    },
    currentStep: {
      type: String,
      default: 'analyze',
    },
    completedSteps: {
      type: [String],
      default: ['input', 'analyze'],
    },
    provider: {
      type: String,
      default: 'demo',
    },
    analysis: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    briefSections: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    revisions: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

briefSchema.index({ deviceId: 1, clientId: 1 }, { unique: true });
briefSchema.index({ deviceId: 1, updatedAt: -1 });

export const Brief = mongoose.model('Brief', briefSchema);
