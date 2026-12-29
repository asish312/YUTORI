import { api } from '../../../contracts/api.mjs';
/** @typedef {{reconcile:()=>unknown,listGemini:()=>unknown,approveGemini:(input:import('../../../contracts/api.mjs').Input<'inbox.gemini.approve'>)=>unknown}} InboxPort */
/** @param {InboxPort} port */
export function inboxRoutes(port) {
  return {
    'inbox.reconcile': /** @param {unknown} raw */ (raw) => {
      api['inbox.reconcile'].input(raw);
      const result = port.reconcile();
      try {
        return api['inbox.reconcile'].output(result);
      } catch (_) {
        throw new Error('Invalid inbox receipt');
      }
    },
    'inbox.gemini.list': /** @param {unknown} raw */ (raw) => {
      api['inbox.gemini.list'].input(raw);
      const result = port.listGemini();
      try {
        return api['inbox.gemini.list'].output(result);
      } catch (_) {
        throw new Error('Invalid draft list');
      }
    },
    'inbox.gemini.approve': /** @param {unknown} raw */ (raw) => {
      const input = api['inbox.gemini.approve'].input(raw),
        result = port.approveGemini(input);
      try {
        return api['inbox.gemini.approve'].output(result);
      } catch (_) {
        throw new Error('Invalid draft receipt');
      }
    }
  };
}
