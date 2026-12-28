import { create } from 'zustand';

const SLOW_AFTER_MS = 5000;

export const SERVER_ASLEEP_MESSAGE = 'The server is asleep. Press "Wake the server" to start it.';

interface LoadStatusState {
  slowCount: number;
  hasFailed: boolean;
  isAsleep: boolean;
}

export const useLoadStatusStore = create<LoadStatusState>(() => ({
  slowCount: 0,
  hasFailed: false,
  isAsleep: false,
}));

/** Runs a data request, recording when it is slow or fails so the page can say so. */
export async function trackLoading(send: () => Promise<Response>): Promise<Response> {
  let isSlow = false;
  const timer = setTimeout(() => {
    isSlow = true;
    useLoadStatusStore.setState(state => ({ slowCount: state.slowCount + 1 }));
  }, SLOW_AFTER_MS);

  try {
    const response = await send();
    if (!response.ok) useLoadStatusStore.setState({ hasFailed: true });
    return response;
  } catch (error) {
    useLoadStatusStore.setState({ hasFailed: true });
    throw error;
  } finally {
    clearTimeout(timer);
    if (isSlow) useLoadStatusStore.setState(state => ({ slowCount: state.slowCount - 1 }));
  }
}
