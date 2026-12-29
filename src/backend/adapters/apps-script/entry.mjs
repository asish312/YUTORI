import { createApplication } from '../../composition/index.mjs';
import { legacyDependencies } from './legacy-bridge.mjs';
import { Fault } from '../../platform/fault.mjs';
/** @param {string} route */
function consume(route) {
  // Separate bounded gateway quota. Release the lock before a legacy mutation takes it.
  locked_(() => {
    const props = owner_(),
      key = 'YUTORI_RPC_WINDOW',
      window = Math.floor(Date.now() / 60000);
    const raw = props.getProperty(key);
    /** @type {{window:number,count:number}|null} */
    let prior = null;
    if (raw) {
      try {
        prior = JSON.parse(raw);
      } catch (_) {
        throw new Fault('UNAVAILABLE');
      }
      if (
        !prior ||
        !Number.isInteger(prior.window) ||
        !Number.isInteger(prior.count) ||
        prior.count < 0
      )
        throw new Fault('UNAVAILABLE');
    }
    const count = prior && prior.window >= window ? prior.count : 0;
    const cost = route === 'intelligence.propose' ? 5 : 1;
    if (count + cost > 120) throw new Fault('RATE_LIMITED');
    props.setProperty(
      key,
      JSON.stringify({ window: Math.max(window, prior?.window ?? window), count: count + cost })
    );
  });
}
export function handle(/** @type {unknown} */ raw) {
  const app = createApplication(
    legacyDependencies(
      {
        getState,
        saveActivity,
        saveTask,
        setTaskStatus,
        proposeCapture,
        confirmOperations,
        reconcileInbox,
        rhythmEvidence: rhythmEvidence_,
        voidObservation: voidObservation_,
        listGeminiDrafts: listGeminiDrafts_,
        approveGeminiDraft: approveGeminiDraft_
      },
      {
        authorize: () => {
          let props;
          try {
            props = owner_();
          } catch (_) {
            throw new Fault('UNAUTHORIZED');
          }
          if (props.getProperty('STAGING_ONLY') !== 'TRUE') throw new Fault('FORBIDDEN');
        },
        consume,
        id: () => Utilities.getUuid(),
        now: () => Date.now(),
        log: (entry) => console.log(JSON.stringify(entry))
      }
    )
  );
  return app(raw);
}
