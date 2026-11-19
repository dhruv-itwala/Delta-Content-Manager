import express from 'express';
import { upload, handleMediaUpload } from '../controllers/mediaController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);
router.post('/upload', upload.single('file'), handleMediaUpload);

export default router;

