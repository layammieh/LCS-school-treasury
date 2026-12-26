import { useEffect, useState } from 'react';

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
