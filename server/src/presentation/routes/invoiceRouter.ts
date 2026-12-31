import { Router, type Request } from 'express';
import { issueInvoice } from '../../application/services/taxInvoiceService';
import { ForbiddenError } from '../../application/services/dashboardService';
import { NotFoundError, ValidationError } from '../../application/services/operationsService';
import { requestedScope } from '../middleware/authScopeMiddleware';

export const invoiceRouter = Router();
invoiceRouter.post('/issue', async (req: Request, res, next) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) throw new ValidationError('Dữ liệu hóa đơn không hợp lệ.');
    const actor = req.maisonanActor!;
    const result = await issueInvoice(actor, () => {
      const scope = requestedScope(req, actor);
      if (!scope) throw new ForbiddenError('Phạm vi yêu cầu nằm ngoài quyền truy cập.');
      return scope;
    }, req.body);
    res.status(result.status === 'ISSUING' ? 202 : 200).json(result);
  } catch (error) {
    if (error instanceof ForbiddenError) res.status(403).json({ error: error.message });
    else if (error instanceof NotFoundError) res.status(404).json({ error: error.message });
    else if (error instanceof ValidationError) res.status(400).json({ error: error.message });
    else next(error);
  }
});

