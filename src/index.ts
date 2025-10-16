import { Router } from './router';
import { Env } from './types/env';
import { createDatabaseService } from './database/service';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const databaseService = createDatabaseService(env.DB);
    const router = new Router(env, databaseService);
    return router.handle(request);
  },
};