// The map uses authoritative x/y for actions. Only the drawn sprite follows this queue.
function syncPeerMotion(actor, peer, reset = false, stepDuration) {
  const trail = peer.steps || [];
  const latest = trail.at(-1);
  function place(x, y) {
    actor.renderX = x;
    actor.renderY = y;
    actor.motionQueue = [];
    actor.motionElapsed = 0;
  }
  if (reset || !actor.motionQueue || !latest || latest[3] !== peer.x || latest[4] !== peer.y) {
    place(peer.x, peer.y);
  } else {
    const fresh = trail.filter(step => step[0] > actor.motionStamp);
    if (fresh.length) {
      // Reconnects and teleports can leave a gap before the available history.
      if (actor.x !== fresh[0][1] || actor.y !== fresh[0][2]) place(fresh[0][1], fresh[0][2]);
      for (let i = 0; i < fresh.length; i++) {
        const [stamp, fromX, fromY, x, y] = fresh[i];
        const interval = stamp - (i ? fresh[i - 1][0] : actor.motionStamp);
        const duration = stepDuration ?? Math.max(100, Math.min(210, interval || 155));
        actor.motionQueue.push({ fromX, fromY, x, y, duration });
      }
    }
  }
  actor.motionStamp = latest?.[0] || 0;
}

function advancePeerMotion(actor, dt, elevationAt, localY = y => y) {
  const queue = actor.motionQueue;
  if (!queue.length) {
    actor.renderElev = elevationAt(actor.renderX, actor.renderY);
    return;
  }
  // Recover from packet jitter without cutting diagonally across corners.
  actor.motionElapsed += dt * 1000 * (queue.length > 4 ? 1.5 : 1);
  while (queue.length) {
    const step = queue[0];
    const t = Math.min(1, actor.motionElapsed / step.duration);
    actor.renderX = step.fromX + (step.x - step.fromX) * t;
    // Change the storage band only after interpolating in physical coordinates.
    actor.renderY = step.y + (localY(step.fromY) - localY(step.y)) * (1 - t);
    actor.renderElev = elevationAt(step.fromX, step.fromY) * (1 - t) + elevationAt(step.x, step.y) * t;
    if (t < 1) return;
    actor.motionElapsed -= step.duration;
    queue.shift();
  }
  actor.motionElapsed = 0;
}
