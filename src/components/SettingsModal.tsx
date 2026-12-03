import React, { useState, useEffect } from 'react';
import { X, Key, Check, AlertCircle, ExternalLink, Globe, ShieldCheck, Sparkles, Cpu, Zap } from 'lucide-react';
import { 
  getStoredApiKey, 
  setStoredApiKey, 
  clearStoredApiKey,
  getStoredAIProvider,
  setStoredAIProvider,
  testAIConnection
} from '../services/gemini';
import { AIProvider } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onKeySaved: () => void;
}

const PROVIDERS: Array<{
  id: AIProvider;
  name: string;
  badge: string;
  badgeColor: string;
  description: string;
  keyUrl: string;
  placeholder: string;
}> = [
  {
    id: 'anthropic',
    name: 'Anthropic Claude (Sonnet 4.6 / 4 / 3.7)',
    badge: 'Premier Code Intelligence',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
    description: 'Universally recognized for nuanced code explanations, deep logical reasoning, and single-read satisfaction.',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    placeholder: 'sk-ant-api03-...',
  },
  {
    id: 'gemini',
    name: 'Google Gemini (Gemini 3.5 Flash Lite)',
    badge: '100% Free Forever Tier',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    description: 'Ultra-fast and cost-free via Google AI Studio. Excellent for instant walkthroughs and code querying.',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    placeholder: 'AIzaSy...',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (Claude Sonnet / DeepSeek R1)',
    badge: 'Universal Gateway',
    badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
    description: 'Direct browser access to Claude 3.5 Sonnet, DeepSeek, and leading open-weights models.',
    keyUrl: 'https://openrouter.ai/keys',
    placeholder: 'sk-or-v1-...',
  },
  {
    id: 'openai',
    name: 'OpenAI (GPT-4o / GPT-4o-mini)',
    badge: 'Reliable Standard',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
    description: 'High performance general code reasoning from OpenAI.',
    keyUrl: 'https://platform.openai.com/api-keys',
    placeholder: 'sk-proj-...',
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, onKeySaved }) => {
  const [provider, setProvider] = useState<AIProvider>(getStoredAIProvider());
  const [apiKey, setApiKey] = useState(getStoredApiKey(getStoredAIProvider()));
  const [isSaved, setIsSaved] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      const activeProv = getStoredAIProvider();
      setProvider(activeProv);
      setApiKey(getStoredApiKey(activeProv));
      setTestResult(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleProviderChange = (newProv: AIProvider) => {
    setProvider(newProv);
    setStoredAIProvider(newProv);
    setApiKey(getStoredApiKey(newProv));
    setTestResult(null);
    onKeySaved();
  };

  const handleKeyInputChange = (val: string) => {
    setApiKey(val);
    setTestResult(null);
    const trimmed = val.trim();
    if (trimmed.startsWith('sk-ant-') && provider !== 'anthropic') {
      setProvider('anthropic');
      setStoredAIProvider('anthropic');
      setStoredApiKey(trimmed, 'anthropic');
      onKeySaved();
    } else if (trimmed.startsWith('AIza') && provider !== 'gemini') {
      setProvider('gemini');
      setStoredAIProvider('gemini');
      setStoredApiKey(trimmed, 'gemini');
      onKeySaved();
    } else if (trimmed.startsWith('sk-or-') && provider !== 'openrouter') {
      setProvider('openrouter');
      setStoredAIProvider('openrouter');
      setStoredApiKey(trimmed, 'openrouter');
      onKeySaved();
    }
  };

  const handleSave = () => {
    setStoredAIProvider(provider);
    setStoredApiKey(apiKey, provider);
    setIsSaved(true);
    onKeySaved();
    setTimeout(() => setIsSaved(false), 2000);
  };

  const handleTestConnection = async () => {
    setStoredAIProvider(provider);
    setStoredApiKey(apiKey, provider);
    onKeySaved();
    setIsTesting(true);
    setTestResult(null);
    const res = await testAIConnection(provider, apiKey);
    setTestResult({ ok: res.ok, message: res.message });
    setIsTesting(false);
  };

  const handleClear = () => {
    clearStoredApiKey(provider);
    setApiKey('');
    setTestResult(null);
    onKeySaved();
  };

  const currentProviderInfo = PROVIDERS.find(p => p.id === provider) || PROVIDERS[0];
  const savedOtherProvider = PROVIDERS.find(p => p.id !== provider && Boolean(getStoredApiKey(p.id).trim()));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        
        {/* Header (Light Theme) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-100 text-blue-700 rounded-lg border border-blue-200">
              <Sparkles className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">AI Model & Deployment Setup</h2>
              <p className="text-xs text-slate-500">Configure Claude Sonnet, Gemini Flash, or Zero-Key Local Mode</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 text-sm overflow-y-auto flex-1">
          
          {/* Provider Selection Tabs */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center justify-between">
              <span>Choose AI Question-Answering Model:</span>
              <span className="text-[10px] text-blue-600 font-semibold">Active: {currentProviderInfo.name.split(' ')[0]}</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PROVIDERS.map((p) => {
                const isSelected = p.id === provider;
                const hasKeyForThis = Boolean(getStoredApiKey(p.id).trim());
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleProviderChange(p.id)}
                    className={`p-3 rounded-xl border text-left transition-all relative flex flex-col justify-between ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-500/20 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className={`text-xs font-bold ${isSelected ? 'text-blue-950' : 'text-slate-800'}`}>
                          {p.name}
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2 leading-tight">
                        {p.description}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1 flex-wrap">
                      <span className={`text-[9px] font-semibold px-2 py-0.5 rounded-full border ${p.badgeColor}`}>
                        {p.badge}
                      </span>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        hasKeyForThis
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}>
                        {hasKeyForThis ? '✓ Key Saved' : 'No Key'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Model API Key Box */}
          <div className="space-y-2 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-blue-600" />
                <span>{currentProviderInfo.name} API Key</span>
              </label>
              <a
                href={currentProviderInfo.keyUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
              >
                Get API key
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => handleKeyInputChange(e.target.value)}
                placeholder={currentProviderInfo.placeholder}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs font-mono focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all pr-24 shadow-inner"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-600 hover:text-slate-900 px-2 py-1 rounded bg-slate-200 font-medium"
              >
                {showKey ? 'Hide' : 'Show'}
              </button>
            </div>

            {!apiKey.trim() && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div>
                    <strong>No API key saved for {currentProviderInfo.name} on this site.</strong> Without a key, CodeFlow Lens uses its offline <strong>Local Smart Code Analyzer</strong> (pattern-matching engine) instead of calling a live LLM.
                  </div>
                  {savedOtherProvider && (
                    <button
                      type="button"
                      onClick={() => handleProviderChange(savedOtherProvider.id)}
                      className="text-blue-700 hover:text-blue-900 font-bold underline cursor-pointer"
                    >
                      → Switch to {savedOtherProvider.name} (Key already saved!)
                    </button>
                  )}
                </div>
              </div>
            )}

            {testResult && (
              <div className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                testResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}>
                {testResult.ok ? <Check className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />}
                <span>{testResult.message}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Saved locally in browser localStorage only (zero server exposure)</span>
              </div>
              {apiKey && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-[11px] text-red-600 hover:text-red-700 underline font-medium"
                >
                  Clear Key
                </button>
              )}
            </div>
          </div>

          {/* Zero-Config Demo Mode Available */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 flex items-start gap-2.5">
            <Cpu className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-slate-900">Zero-Config Local Mode: </span>
              Even without any API key, CodeFlow Lens operates with a built-in deterministic execution and reasoning engine. It simulates code runs, checks algorithmic Big-O complexity, and explains architecture across Beginner, Intermediate, and Senior levels.
            </div>
          </div>

          {/* Netlify Free Deployment Guide */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Globe className="w-4 h-4 text-cyan-600" />
              <span>How to Host Free on Netlify (100% Free Forever)</span>
            </div>
            <ol className="list-decimal list-inside text-xs text-slate-600 space-y-1.5 leading-relaxed pl-1 font-sans">
              <li>Open <strong className="text-slate-800">app.netlify.com/drop</strong> in your browser.</li>
              <li>Drag and drop the <code className="text-blue-700 font-semibold">dist</code> folder from this project onto the page.</li>
              <li>Your site goes live instantly with a free <code className="text-blue-700">.netlify.app</code> URL and free SSL!</li>
            </ol>
          </div>

        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-3.5 bg-slate-50 border-t border-slate-200 shrink-0">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isTesting || !apiKey.trim()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors disabled:opacity-40 cursor-pointer"
          >
            <Zap className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
            <span>{isTesting ? 'Testing...' : 'Test Live Connection'}</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Close
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              {isSaved ? <Check className="w-3.5 h-3.5" /> : null}
              <span>{isSaved ? 'Saved & Active!' : 'Save Model & Key'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
