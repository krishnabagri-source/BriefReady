import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { aiService } from '../services/ai/aiService.js';
import { isDbConnected } from '../config/db.js';
import { Brief } from '../models/Brief.js';
import {
  analyzeRequestSchema,
  clarificationsRequestSchema,
  clarificationChatSchema,
  listBriefsQuerySchema,
  briefUpsertSchema,
  briefIdParamSchema,
} from '../validators/briefValidators.js';
import { AppError } from '../middleware/errorHandler.js';

function formatBriefDoc(doc) {
  return {
    id: doc.clientId || String(doc._id),
    _id: String(doc._id),
    deviceId: doc.deviceId,
    title: doc.title,
    rawText: doc.rawText,
    status: doc.status,
    currentStep: doc.currentStep,
    completedSteps: doc.completedSteps || ['input', 'analyze'],
    provider: doc.provider || 'demo',
    analysis: doc.analysis,
    briefSections: doc.briefSections || {},
    revisions: Array.isArray(doc.revisions) ? doc.revisions : [],
    createdAt: doc.createdAt?.toISOString?.() || doc.createdAt,
    updatedAt: doc.updatedAt?.toISOString?.() || doc.updatedAt,
  };
}

function ensureDatabaseAvailable() {
  if (!isDbConnected()) {
    throw new AppError(
      503,
      'DB_UNAVAILABLE',
      'Cloud database is not connected. Falling back to device storage.'
    );
  }
}

function buildDeviceBriefFilter(deviceId, id) {
  const conditions = [{ clientId: id }];
  if (mongoose.Types.ObjectId.isValid(id)) {
    conditions.push({ _id: id });
  }
  return { deviceId, $or: conditions };
}

export function getHealth(_req, res) {
  res.json({
    ok: true,
    status: 'healthy',
    aiProvider: aiService.getProviderName(),
    aiConfigured: aiService.isConfigured(),
    dbConnected: isDbConnected(),
    timestamp: new Date().toISOString(),
  });
}

export async function analyzeBrief(req, res, next) {
  try {
    const parsed = analyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        parsed.error.errors[0]?.message || 'Invalid client request payload.'
      );
    }

    const result = await aiService.analyzeRequirements(parsed.data.rawText, req.requestId);

    res.status(200).json({
      analysis: result.analysis,
      meta: {
        isDemo: result.isDemo,
        provider: result.provider,
        requestId: req.requestId,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function submitClarifications(req, res, next) {
  try {
    const parsed = clarificationsRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        parsed.error.errors[0]?.message || 'Invalid clarification payload.'
      );
    }

    const result = await aiService.applyClarifications({
      rawText: parsed.data.rawText,
      analysis: parsed.data.analysis,
      answers: parsed.data.answers,
      requestId: req.requestId,
    });

    res.status(200).json({
      analysis: result.analysis,
      meta: {
        isDemo: result.isDemo,
        provider: result.provider,
        requestId: req.requestId,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function chatClarification(req, res, next) {
  try {
    const parsed = clarificationChatSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        parsed.error.errors[0]?.message || 'Invalid chat request payload.'
      );
    }

    const result = await aiService.clarificationChat({
      rawText: parsed.data.rawText,
      analysis: parsed.data.analysis,
      message: parsed.data.message,
      history: parsed.data.history,
      requestId: req.requestId,
    });

    res.status(200).json({
      chat: result.chat,
      meta: {
        isDemo: result.isDemo,
        provider: result.provider,
        requestId: req.requestId,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listBriefs(req, res, next) {
  try {
    ensureDatabaseAvailable();
    const parsed = listBriefsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid query parameters.');
    }

    const { page, limit, search, status, dateFilter } = parsed.data;
    const filter = { deviceId: req.deviceId };

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (dateFilter && dateFilter !== 'all') {
      const now = new Date();
      let since;
      if (dateFilter === 'today') {
        since = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      } else if (dateFilter === '7d') {
        since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      } else if (dateFilter === '30d') {
        since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      }
      if (since) {
        filter.updatedAt = { $gte: since };
      }
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { rawText: { $regex: escaped, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      Brief.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
      Brief.countDocuments(filter),
    ]);

    res.json({
      briefs: docs.map(formatBriefDoc),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createBrief(req, res, next) {
  try {
    ensureDatabaseAvailable();
    const parsed = briefUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        parsed.error.errors[0]?.message || 'Invalid brief payload.'
      );
    }

    const payload = parsed.data;
    const clientId = payload.id || `brief-${crypto.randomUUID()}`;

    const doc = await Brief.findOneAndUpdate(
      { deviceId: req.deviceId, clientId },
      {
        $set: {
          clientId,
          deviceId: req.deviceId,
          title: payload.title,
          rawText: payload.rawText,
          status: payload.status,
          currentStep: payload.currentStep,
          completedSteps: payload.completedSteps,
          provider: payload.provider,
          analysis: payload.analysis,
          briefSections: payload.briefSections || {},
          revisions: payload.revisions || [],
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    res.status(201).json({ brief: formatBriefDoc(doc) });
  } catch (err) {
    next(err);
  }
}

export async function getBriefById(req, res, next) {
  try {
    ensureDatabaseAvailable();
    const paramParsed = briefIdParamSchema.safeParse(req.params);
    if (!paramParsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid brief ID.');
    }

    const doc = await Brief.findOne(
      buildDeviceBriefFilter(req.deviceId, paramParsed.data.id)
    ).lean();

    if (!doc) {
      throw new AppError(404, 'BRIEF_NOT_FOUND', 'Brief not found for this device.');
    }

    res.json({ brief: formatBriefDoc(doc) });
  } catch (err) {
    next(err);
  }
}

export async function updateBriefById(req, res, next) {
  try {
    ensureDatabaseAvailable();
    const paramParsed = briefIdParamSchema.safeParse(req.params);
    if (!paramParsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid brief ID.');
    }

    const bodyParsed = briefUpsertSchema.partial().safeParse(req.body);
    if (!bodyParsed.success) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        bodyParsed.error.errors[0]?.message || 'Invalid brief update payload.'
      );
    }

    const updates = { ...bodyParsed.data };
    delete updates.id;

    const doc = await Brief.findOneAndUpdate(
      buildDeviceBriefFilter(req.deviceId, paramParsed.data.id),
      { $set: updates },
      { new: true }
    ).lean();

    if (!doc) {
      throw new AppError(404, 'BRIEF_NOT_FOUND', 'Brief not found for this device.');
    }

    res.json({ brief: formatBriefDoc(doc) });
  } catch (err) {
    next(err);
  }
}

export async function deleteBriefById(req, res, next) {
  try {
    ensureDatabaseAvailable();
    const paramParsed = briefIdParamSchema.safeParse(req.params);
    if (!paramParsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid brief ID.');
    }

    const result = await Brief.findOneAndDelete(
      buildDeviceBriefFilter(req.deviceId, paramParsed.data.id)
    ).lean();

    if (!result) {
      throw new AppError(404, 'BRIEF_NOT_FOUND', 'Brief not found for this device.');
    }

    res.json({ deleted: true, id: paramParsed.data.id });
  } catch (err) {
    next(err);
  }
}

export async function clearDeviceBriefs(req, res, next) {
  try {
    ensureDatabaseAvailable();
    await Brief.deleteMany({ deviceId: req.deviceId });
    res.json({ cleared: true });
  } catch (err) {
    next(err);
  }
}
