// The AI सहायक's Worker (docs/ASSISTANT.md). Its entry module exports only the handler: everything
// else, tested on its own, is in ask.ts.
import { handle, type Env } from './ask.ts';

export default {
  fetch: (request: Request, env: Env) => handle(request, env),
} satisfies ExportedHandler<Env>;
