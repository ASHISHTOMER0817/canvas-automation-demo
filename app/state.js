const ACTIVE_TOGGLE_MS = 4000;
const BALANCE_TICK_MS = 1000;
const BALANCE_INCREMENT = 1;

export function createAppState() {
  let active = false;
  let balance = 0;
  let toggleTimer = null;
  let balanceTimer = null;

  function getSnapshot() {
    return {
      active,
      balance,
      timestamp: Date.now(),
    };
  }

  function start() {
    if (toggleTimer || balanceTimer) {
      return;
    }

    toggleTimer = setInterval(() => {
      active = !active;
    }, ACTIVE_TOGGLE_MS);

    balanceTimer = setInterval(() => {
      balance += BALANCE_INCREMENT;
    }, BALANCE_TICK_MS);
  }

  function stop() {
    if (toggleTimer) {
      clearInterval(toggleTimer);
      toggleTimer = null;
    }

    if (balanceTimer) {
      clearInterval(balanceTimer);
      balanceTimer = null;
    }
  }

  return {
    getSnapshot,
    start,
    stop,
  };
}
