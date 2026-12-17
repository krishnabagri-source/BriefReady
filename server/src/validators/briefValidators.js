import { z } from 'zod';

export const analyzeRequestSchema = z.object({
  rawText: z
    .string({ required_error: 'rawText is required.' })
    .trim()
    .min(10, 'Client request must be at least 10 characters.')
    .max(5000, 'Client request cannot exceed 5000 characters.'),
});

export const clarificationAnswerItemSchema = z.object({
  questionId: z.string().min(1),
  questionText: z.string().optional(),
  relatedRequirementId: z.string().optional(),
  answer: z.string().max(1000).nullable(),
  status: z.enum(['pending', 'answered']),
  answeredBy: z.enum(['client']).nullable().optional(),
});

export const clarificationsRequestSchema = z.object({
  briefId: z.string().optional(),
  rawText: z.string().trim().min(10).max(5000),
  analysis: z.object({}).passthrough(),
  answers: z.array(clarificationAnswerItemSchema),
});

export const chatTurnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1).max(2000),
});

export const clarificationChatSchema = z.object({
  briefId: z.string().optional(),
  rawText: z.string().trim().min(10).max(5000),
  analysis: z.object({}).passthrough(),
  message: z
    .string({ required_error: 'Message is required.' })
    .trim()
    .min(1, 'Please enter a message before sending.')
    .max(1000, 'Chat message cannot exceed 1000 characters.'),
  history: z.array(chatTurnSchema).max(20).optional().default([]),
});

export const listBriefsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().max(120).optional(),
  status: z.enum(['all', 'pending', 'completed']).optional().default('all'),
  dateFilter: z.enum(['all', 'today', '7d', '30d']).optional().default('all'),
});

export const briefUpsertSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  title: z.string().trim().min(1).max(200),
  rawText: z.string().min(1).max(5000),
  status: z.enum(['pending', 'completed']).optional().default('pending'),
  currentStep: z.string().max(40).optional().default('analyze'),
  completedSteps: z.array(z.string().max(40)).optional().default(['input', 'analyze']),
  provider: z.string().max(40).optional().default('demo'),
  analysis: z.object({}).passthrough(),
  briefSections: z.object({}).passthrough().optional(),
  revisions: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        timestamp: z.string().min(1).max(60),
        action: z.string().min(1).max(160),
        completenessPct: z.number().min(0).max(100).optional(),
        answeredCount: z.number().int().min(0).optional(),
        pendingCount: z.number().int().min(0).optional(),
      })
    )
    .max(25)
    .optional(),
});

export const briefIdParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});
