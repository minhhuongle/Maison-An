import { RequestHandler, Router } from 'express';
import { readDashboardWorkspace, runWorkspace } from '../../dataAccess/prisma/workspaceStore';

export function transactionalWorkspace(router: Router): RequestHandler {
  return (req, res, next) => {
    const send = res.json;
    const work = () => new Promise<{ status: number; payload: unknown }>((resolve, reject) => {
      res.json = (payload: unknown) => {
        resolve({ status: res.statusCode, payload });
        return res;
      };
      router(req, res, (error?: unknown) => {
        if (error) reject(error);
        else resolve({ status: 404, payload: { error: 'Không tìm thấy API.' } });
      });
    });
    const result = req.method === 'GET' && req.path === '/dashboard/executive' && req.maisonanActor && req.baseUrl === '/api/v1'
      ? readDashboardWorkspace(req.maisonanActor, work)
      : runWorkspace(req.maisonanActor, work, ({ status }) => status < 400, req.method !== 'GET' && req.method !== 'HEAD');
    void result.then(({ status, payload }) => {
      res.json = send;
      res.status(status).json(payload);
    }).catch((error: unknown) => {
      res.json = send;
      next(error);
    });
  };
}

