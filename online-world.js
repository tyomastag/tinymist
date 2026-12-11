// Serialize snapshots and mutations so a delayed poll cannot rewind a newer action.
function connectTinymistWorld(session, { apply, interrupted, resumed, rejected }) {
  let timer, inFlight = false, recovering = false, needsJoin = false, pending = null;
  let delay = 1000, nextRequest, pollDelay = 1250;

  async function read(action, args = {}, requestId = null) {
    const snapshot = await session.rpc('tm_world', { p_action: action, p_args: args, p_request: requestId });
    if (!snapshot?.nextRequest) throw new Error('The world server is updating. Try signing in again.');
    nextRequest = snapshot.nextRequest;
    pollDelay = snapshot.battle?.status === 'active' ? 350 : snapshot.players?.length || snapshot.mobs?.some(mob => mob.alerted) ? 400 : 1250;
    return snapshot;
  }

  function schedule(ms) {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(exchange, ms);
  }

  async function exchange() {
    if (inFlight || document.hidden) return;
    inFlight = true;
    const join = needsJoin;
    const command = join ? null : pending;
    if (join) needsJoin = false;
    try {
      const action = join ? 'join' : command?.action || 'sync';
      const snapshot = await read(action, command?.args, command?.id);
      apply(snapshot, action, command?.args);
      if (command) pending = null;
      if (recovering) {
        recovering = false;
        resumed();
      }
      delay = 1000;
    } catch (error) {
      // A transport failure may happen after COMMIT. Keep the UUID until the
      // server acknowledges the command, even across a join after reconnect.
      if (command && (error.code === '40001' || [400, 403, 404, 409, 422].includes(error.status))) {
        pending = null;
        needsJoin = true;
        rejected(error);
      } else {
        recovering = true;
        needsJoin = true;
        delay = Math.min(delay * 2, 15000);
        interrupted(error);
      }
    } finally {
      inFlight = false;
      schedule(recovering ? delay : (pending || needsJoin ? 0 : pollDelay));
    }
  }

  function refresh() {
    needsJoin = true;
    schedule(0);
  }

  return {
    async start() {
      apply(await read('join'), 'join');
      document.addEventListener('visibilitychange', () => document.hidden ? clearTimeout(timer) : refresh());
      window.addEventListener('online', refresh);
      schedule(pollDelay);
    },
    refresh,
    get busy() { return !!pending || recovering || needsJoin; },
    send(action, args) {
      if (this.busy || document.hidden) return false;
      pending = { action, args, id: nextRequest };
      schedule(0);
      return true;
    }
  };
}
