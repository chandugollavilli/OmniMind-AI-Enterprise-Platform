import { Router } from 'express';
import multer from 'multer';
import { DocumentsController } from './documents.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validation.middleware';
import { getDocumentSchema, deleteDocumentSchema, chatDocumentsSchema } from './documents.schema';

const router = Router();

// Multer configured to hold uploaded files in memory buffers
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB limit
});

// API Routes mounting
router.post('/upload', authenticate, upload.single('file'), DocumentsController.uploadDocument);
router.get('/', authenticate, DocumentsController.listDocuments);
router.get('/:id', authenticate, validate(getDocumentSchema), DocumentsController.getDocumentDetails);
router.delete('/:id', authenticate, validate(deleteDocumentSchema), DocumentsController.deleteDocument);
router.post('/chat', authenticate, validate(chatDocumentsSchema), DocumentsController.chatDocuments);

export default router;
