import { Plugin } from '@opencode/plugin';
import { QuotaRpc } from './rpc.ts';
import { acquireService } from './service.ts';

export default Plugin.define({
  id: 'chatgpt-quota',
  async setup(ctx) {
    const service = acquireService();
    try {
      await ctx.rpc.register(QuotaRpc, { read: async () => service.read() });
    } catch (error) {
      service.release();
      throw error;
    }
    return service.release;
  },
});
