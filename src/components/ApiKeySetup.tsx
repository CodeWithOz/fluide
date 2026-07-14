import { useState, useEffect, useRef } from 'react';
import { Settings, Eye, EyeOff, Trash2 } from 'lucide-react';
import {
  getSessionStatus,
  revokeApiKey,
  saveApiKey,
  ApiKeySessionError,
} from '../services/apiKeyService';

interface ApiKeySetupProps {
  onClose: () => void;
  onSave?: () => void;
  onRevoke?: () => void;
  hasApiKey?: boolean;
  /** Shown when opened because the provider rejected the stored key. */
  initialError?: string | null;
}

export function ApiKeySetup({
  onClose,
  onSave,
  onRevoke,
  hasApiKey,
  initialError = null,
}: ApiKeySetupProps) {
  const [geminiKey, setGeminiKey] = useState('');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [isSaving, setIsSaving] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [hasConfiguredKey, setHasConfiguredKey] = useState(hasApiKey ?? false);
  const [isLoadingStatus, setIsLoadingStatus] = useState(hasApiKey === undefined);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (hasApiKey !== undefined) {
      setHasConfiguredKey(hasApiKey);
      setIsLoadingStatus(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const status = await getSessionStatus();
        if (!cancelled) setHasConfiguredKey(status.hasApiKey);
      } catch {
        if (!cancelled) setHasConfiguredKey(false);
      } finally {
        if (!cancelled) setIsLoadingStatus(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hasApiKey]);

  const handleSave = async () => {
    if (!geminiKey.trim()) return;
    try {
      setError(null);
      setIsSaving(true);
      await saveApiKey(geminiKey);
      if (!mountedRef.current) return;
      setGeminiKey('');
      setHasConfiguredKey(true);
      onSave?.();
      onClose();
    } catch (err) {
      if (!mountedRef.current) return;
      const message =
        err instanceof ApiKeySessionError ? err.message : 'Failed to save API key. Please try again.';
      setError(message);
    } finally {
      if (mountedRef.current) setIsSaving(false);
    }
  };

  const handleRevoke = async () => {
    try {
      setError(null);
      setIsRevoking(true);
      await revokeApiKey();
      if (!mountedRef.current) return;
      setHasConfiguredKey(false);
      setGeminiKey('');
      onRevoke?.();
    } catch (err) {
      if (!mountedRef.current) return;
      const message =
        err instanceof ApiKeySessionError
          ? err.message
          : 'Failed to remove API key. Please try again.';
      setError(message);
    } finally {
      if (mountedRef.current) setIsRevoking(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-settings-title"
    >
      <div
        className="bg-white border border-gray-200 rounded-2xl w-full max-w-md shadow-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id="api-settings-title"
          className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2"
        >
          <Settings className="h-6 w-6 text-french-blue" />
          API Settings
        </h2>
        <div className="space-y-4">
          {isLoadingStatus ? (
            <p className="text-sm text-gray-500">Checking session…</p>
          ) : error ? (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl" role="alert">
              <p className="text-sm text-red-800 font-medium">API key rejected</p>
              <p className="text-xs text-red-700 mt-1">{error}</p>
            </div>
          ) : hasConfiguredKey ? (
            <div className="p-3 bg-green-50 border border-green-200 rounded-xl">
              <p className="text-sm text-green-800 font-medium">Gemini API key configured</p>
              <p className="text-xs text-green-700 mt-1">
                Your key has been encrypted and stored.
              </p>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="gemini-key"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              {hasConfiguredKey ? 'Replace Gemini API Key' : 'Gemini API Key'}
            </label>
            <div className="relative">
              <input
                id="gemini-key"
                type={showGeminiKey ? 'text' : 'password'}
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="Enter your Gemini API key"
                className="w-full border-2 border-gray-200 rounded-xl pl-4 pr-10 py-2 text-gray-800 text-sm focus:border-french-blue focus:ring-0 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowGeminiKey(!showGeminiKey)}
                aria-label={showGeminiKey ? 'Hide key' : 'Show key'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              >
                {showGeminiKey ? (
                  <EyeOff className="h-5 w-5" />
                ) : (
                  <Eye className="h-5 w-5" />
                )}
              </button>
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-french-blue hover:underline mt-1 inline-block"
            >
              Get a Gemini API Key →
            </a>
          </div>

          <p className="text-xs text-gray-500 bg-gray-50 p-3 rounded-xl border border-gray-100">
            {hasConfiguredKey
              ? 'Provide a new key to replace the existing one.'
              : 'Your key will be encrypted, stored, and scoped to this browser profile.'}
          </p>
        </div>

        <div className="flex gap-3 mt-6">
          {hasConfiguredKey && (
            <button
              type="button"
              onClick={handleRevoke}
              disabled={isRevoking}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl text-sm font-medium disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              {isRevoking ? 'Removing…' : 'Remove key'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!geminiKey.trim() || isSaving}
            className="flex-1 px-4 py-2 bg-french-blue hover:bg-blue-700 text-white rounded-xl text-sm font-medium disabled:opacity-50"
          >
            {isSaving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
