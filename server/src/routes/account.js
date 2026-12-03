import { Router } from 'express';
import { deleteAccount, deleteAccountSchema, exportAccount } from '../controllers/account.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);
router.get('/export', exportAccount);
router.delete('/', validateBody(deleteAccountSchema), deleteAccount);

export default router;
