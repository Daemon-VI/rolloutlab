import { Router } from 'express';
import { actorOf } from '../middleware/requireAuth.js';
import { createFlagSchema, deleteFlagSchema, updateFlagSchema } from '../schemas/requests.js';
import * as flags from '../services/flagService.js';

export const flagRoutes = Router();

flagRoutes.get('/', async (_req, res) => {
  res.json(await flags.listFlags());
});

flagRoutes.post('/', async (req, res) => {
  res.status(201).json(await flags.createFlag(createFlagSchema.parse(req.body), actorOf(res)));
});

flagRoutes.get('/:key', async (req, res) => {
  res.json(await flags.getFlag(req.params.key));
});

flagRoutes.patch('/:key', async (req, res) => {
  res.json(await flags.updateFlag(req.params.key, updateFlagSchema.parse(req.body), actorOf(res)));
});

flagRoutes.delete('/:key', async (req, res) => {
  const { version } = deleteFlagSchema.parse(req.query);
  await flags.deleteFlag(req.params.key, version, actorOf(res));
  res.status(204).end();
});

flagRoutes.get('/:key/history', async (req, res) => {
  res.json(await flags.listHistory(req.params.key));
});
