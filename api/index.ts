import express from 'express';
import { createMusicApiRouter } from '../musicApiRouter.js';

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use('/api', createMusicApiRouter());
app.use('/', createMusicApiRouter());

export default app;
