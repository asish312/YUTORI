import { mount } from './index.mjs';
import { privateTransport } from '../shared/transport/index.mjs';
/** Read navigation intent only; never capture payloads or secrets in a URL. @returns {Promise<string>} */
function launchView() {
  return new Promise((resolve) => {
    const w =
      /** @type {Window & {google?:{script?:{url?:{getLocation:(cb:(location:{parameter?:Record<string,string>})=>void)=>void}}}}} */ (
        window
      );
    const api = w.google?.script?.url;
    if (!api) {
      resolve('');
      return;
    }
    const timeout = window.setTimeout(() => resolve(''), 1500);
    api.getLocation((location) => {
      clearTimeout(timeout);
      resolve(location.parameter?.view || '');
    });
  });
}
mount(privateTransport(), launchView);
