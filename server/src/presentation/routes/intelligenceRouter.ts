import { Request, Response, Router } from 'express';
import { ForbiddenError } from '../../application/services/dashboardService';
import { NotFoundError, ValidationError } from '../../application/services/operationsService';
import { isLanguage } from '../../domain/entities/language';
import { ResolvedScope } from '../../domain/services/rbacPolicy';
import { copilotOrchestrator, lumiAction } from '../../intelligence/copilotOrchestrator';
import { intelligenceControl as service, requireIntelligence } from '../../intelligence/intelligenceControl';

export const intelligenceRouter = Router();

function handle(work: (scope: ResolvedScope, request: Request) => unknown) {
  return (request: Request, response: Response) => {
    try {
      const scope = request.maisonanScope!;
      requireIntelligence(scope);
      response.json(work(scope, request));
    } catch (err) {
      const status = err instanceof ForbiddenError ? 403 : err instanceof ValidationError ? 400 : err instanceof NotFoundError ? 404 : 500;
      if (status === 500) console.error('Intelligence request failed', err);
      response.status(status).json({ error: status === 500 ? 'Không thể xử lý yêu cầu Intelligence.' : (err as Error).message });
    }
  };
}
intelligenceRouter.get('/workspace', handle((scope) => service.workspace(scope)));
intelligenceRouter.get('/recommendations', handle((scope) => service.recommendations(scope)));
intelligenceRouter.get('/tools/forecasts', handle((scope) => service.forecast(scope)));
intelligenceRouter.get('/tools/monthly-revpar', handle((scope) => service.revpar(scope)));
intelligenceRouter.get('/tools/vip-arrivals', handle((scope) => service.vip(scope)));
intelligenceRouter.get('/tools/low-stock', handle((scope) => service.stock(scope)));
intelligenceRouter.get('/tools/risks', handle((scope) => service.risks(scope)));
intelligenceRouter.post('/drafts/purchase-request', handle((scope) => service.draftPurchases(scope)));
intelligenceRouter.post('/drafts/vip-tasks', handle((scope) => service.draftVipTasks(scope)));
intelligenceRouter.post('/proposals/:id/decision', handle((scope, request) =>
  service.decide(scope, String(request.params.id), request.body?.decision, request.body?.reason, request.header('x-maisonan-review-key'))));
intelligenceRouter.post('/risks/:id/review', handle((scope, request) =>
  service.reviewRisk(scope, String(request.params.id), request.body?.reason, request.header('x-maisonan-review-key'))));
function responseLanguage(scope: ResolvedScope, value: unknown) {
  return isLanguage(value) ? value : scope.user.preferredLanguage ?? 'vi';
}

intelligenceRouter.post('/copilot/proposals/:id/decision', handle((scope, request) =>
  lumiAction(scope, service.decide(scope, String(request.params.id), request.body?.decision, request.body?.reason, request.header('x-maisonan-review-key')),
    responseLanguage(scope, request.body?.language))));
intelligenceRouter.post('/copilot', handle((scope, request) => {
  const { currentPage = 'dashboard', question } = request.body ?? {};
  if (typeof currentPage !== 'string' || currentPage.length > 80 || (question !== undefined && (typeof question !== 'string' || question.length > 1000))) {
    throw new ValidationError('Câu hỏi tối đa 1.000 ký tự và trang hiện tại phải hợp lệ.');
  }
  return copilotOrchestrator.generateBrief({ scope, currentPage, question, language: responseLanguage(scope, request.body?.language) });
}));

