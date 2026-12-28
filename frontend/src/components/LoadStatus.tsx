import { useEffect, useState } from 'react';
import { WAKE_URL } from '../lib/api';
import { useLoadStatusStore } from '../store/loadStatusStore';

const SLOW_AFTER_MS = 5000;

/** Full-page spinner that explains itself when loading takes a while. */
export function LoadingScreen() {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-6">
      <div className="text-center" role="status">
        <div className="w-8 h-8 border-4 border-[#006B4D] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs text-gray-500 font-semibold">Loading...</p>
        {isSlow && (
          <p className="text-xs text-gray-500 mt-2">The server is starting up. This can take about a minute.</p>
        )}
      </div>
    </div>
  );
}

/** Full-page error with a Retry button. */
export function LoadErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-6">
      <div className="text-center max-w-sm" role="alert">
        <h1 className="text-base font-bold text-gray-800">The page could not be loaded</h1>
        <p className="text-sm text-gray-600 mt-2">{message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 bg-[#006B4D] hover:bg-[#00583F] text-white text-sm font-semibold px-5 py-2 rounded-lg cursor-pointer"
        >
          Retry
        </button>
      </div>
    </div>
  );
}

/** Offers to wake the server. Sits above the login window, since logging in needs the server too. */
export function ServerAsleepNotice() {
  const isAsleep = useLoadStatusStore(state => state.isAsleep);
  if (!isAsleep) return null;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[10000] w-[calc(100vw-2rem)] max-w-md bg-white border border-gray-300 shadow-xl rounded-xl p-4"
      role="alert"
    >
      <p className="text-sm font-bold text-gray-900">The server is asleep</p>
      <p className="text-sm text-gray-600 mt-1">
        It sleeps when nobody has used the site for a while. Waking it takes about a minute, then you are brought back here.
      </p>
      <a
        href={WAKE_URL}
        className="mt-3 block text-center bg-[#006B4D] hover:bg-[#00583F] text-white text-sm font-semibold px-4 py-2.5 rounded-lg"
      >
        Wake the server
      </a>
    </div>
  );
}

/** Notice shown over a page while its data is slow to arrive or failed to load. */
export function DataLoadNotice({ showFailure }: { showFailure: boolean }) {
  const isSlow = useLoadStatusStore(state => state.slowCount > 0);
  const hasFailed = useLoadStatusStore(state => state.hasFailed) && showFailure;
  const isAsleep = useLoadStatusStore(state => state.isAsleep);

  // ServerAsleepNotice covers that case
  if (isAsleep || (!isSlow && !hasFailed)) return null;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-max max-w-[calc(100vw-2rem)] bg-white border border-gray-200 shadow-lg rounded-lg px-4 py-3 flex items-center gap-3 text-xs font-semibold text-gray-700"
      role={hasFailed ? 'alert' : 'status'}
    >
      {hasFailed ? (
        <>
          <span>Some records could not be loaded, so figures here may be missing.</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="shrink-0 bg-[#006B4D] hover:bg-[#00583F] text-white px-3 py-1.5 rounded-md cursor-pointer"
          >
            Retry
          </button>
        </>
      ) : (
        <span>This is taking longer than usual. Please wait a moment.</span>
      )}
    </div>
  );
}
