import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  FileText,
  Mic,
  Paperclip,
  Send,
  Square,
  X,
} from 'lucide-react';

import type { ChatProcessingType } from '@/types/chatbot';

interface Props {
  onSendMessage: (message: string, mode?: ChatProcessingType) => void;
  isLoading: boolean;
  mode?: ChatProcessingType;
  onModeChange?: (mode: ChatProcessingType) => void;
}

const MODE_OPTIONS: { id: ChatProcessingType; label: string; desc: string }[] =
  [
    {
      id: 'full',
      label: 'Full Pipeline',
      desc: 'Search the dataset and check argument logic',
    },
    {
      id: 'crag',
      label: 'Dataset search',
      desc: 'Answer only from tweets in this project',
    },
    {
      id: 'fallacy',
      label: 'Logic check',
      desc: 'Detect logical fallacies in a statement',
    },
    {
      id: 'simple',
      label: 'Quick chat',
      desc: 'Fast reply without dataset lookup',
    },
  ];

type SpeechRec = {
  lang: string;
  interimResult: boolean;
  start: () => void;
  stop: () => void;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onend: () => void;
  onerror: (e: { error: string }) => void;
};

const VOICE_ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access was blocked.',
  'no-speech': 'No speech was detected. Please try again.',
  'audio-capture': 'No microphone was found.',
  network: 'Voice input needs an internet connection.',
};

const w = window as unknown as Record<string, unknown>;

// Chrome/Edge/Safari only; Firefox has none → mic button is hidden
const SpeechRecognitionCtor = (w.SpeechRecognition ??
  w.webkitSpeechRecognition) as (new () => SpeechRec) | undefined;

const ChatInputBar: React.FC<Props> = ({
  onSendMessage,
  isLoading,
  mode = 'full',
  onModeChange,
}) => {
  const [input, setInput] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [isRecording, setIsRecording] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);
  const [voiceError, setVoiceError] = useState('');

  // TODO(BE): only the file name is sent for now; the file content is not read yet.
  // See prototypes/riset/catatan-be-attach.md
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);

  const toggleVoice = () => {
    if (!SpeechRecognitionCtor) return;
    if (isRecording) {
      recRef.current?.stop();
      return;
    }

    const rec = new SpeechRecognitionCtor();
    rec.lang = 'id-ID';
    rec.interimResult = false;
    rec.onresult = (e) =>
      setInput((v) => `${v}${v ? ' ' : ''}${e.results[0][0].transcript}`);
    rec.onend = () => setIsRecording(false);
    rec.onerror = (e) => {
      setIsRecording(false);
      if (e.error === 'aborted') return;
      setVoiceError(
        VOICE_ERRORS[e.error] ?? 'Voice input failed. Please try again.',
      );
    };
    recRef.current = rec;
    setVoiceError('');
    setIsRecording(true);
    rec.start();
  };

  // Stop recording when leaving the page
  useEffect(() => () => recRef.current?.stop(), []);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (input.trim() && !isLoading) {
      onSendMessage(input, mode);
      setInput('');
      setFile(null);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const currentModeLabel =
    MODE_OPTIONS.find((m) => m.id === mode)?.label || 'Full Pipeline';

  return (
    <form
      onSubmit={handleSubmit}
      className="relative w-full animate-in fade-in slide-in-from-bottom-2 duration-500"
    >
      <div className="relative flex w-full flex-col rounded-[24px] border border-slate-200/60 bg-white p-3 shadow-[0_2px_12px_rgba(0,0,0,0.06)] transition-all hover:border-slate-300 hover:shadow-[0_4px_24px_rgba(0,0,0,0.08)] focus-within:border-slate-300 focus-within:ring-1 focus-within:ring-slate-300 focus-within:shadow-[0_4px_24px_rgba(0,0,0,0.08)]">
        {file && (
          <div className="mx-2 mb-1 flex w-fit items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
            <FileText size={14} className="text-red-600" />
            <span className="max-w-[220px] truncate font-medium">
              {file.name}
            </span>
            <span className="text-slate-400">
              {(file.size / 1024).toFixed(0)} KB
            </span>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              aria-label="Remove file"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {isRecording && (
          <div className="mx-2 mb-1 flex items-center gap-2 text-xs font-medium text-red-600">
            <span className="size-2 animate-pulse rounded-full bg-red-600" />{' '}
            Listening… click the mic again to stop
          </div>
        )}

        {voiceError && (
          <div className="mx-2 mb-1 text-xs text-amber-600">{voiceError}</div>
        )}
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask SociaChat anything about this dataset..."
          disabled={isLoading}
          rows={1}
          className="custom-scrollbar max-h-[200px] w-full resize-none overflow-y-auto bg-transparent px-3 py-2 text-[15px] font-medium text-slate-900 outline-none placeholder:text-slate-500 disabled:opacity-50"
        />

        {/* Bottom Tools Row */}
        <div className="mt-2 flex items-center justify-between px-1">
          <div className="flex items-center gap-1">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt,.pdf,.docx"
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Attach file (CSV, TXT, PDF, DOCX)"
              className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <Paperclip size={18} />
            </button>
            {SpeechRecognitionCtor && (
              <button
                type="button"
                onClick={toggleVoice}
                title={isRecording ? 'Stop recording' : 'Voice input'}
                className={`rounded-full p-2 transition ${isRecording ? 'bg-red-50 text-red-600' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'}`}
              >
                {isRecording ? (
                  <Square size={16} className="fill-current" />
                ) : (
                  <Mic size={18} />
                )}
              </button>
            )}
            {/* Mode Selector Dropdown */}
            <div className="relative ml-1" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <span>{currentModeLabel}</span>
                <ChevronDown size={12} className="text-slate-400" />
              </button>

              {isDropdownOpen && (
                <div className="absolute bottom-full left-0 mb-2 w-64 rounded-xl border border-slate-200 bg-white py-1 shadow-lg z-30 animate-in fade-in slide-in-from-bottom-2 duration-150">
                  {MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onModeChange?.(opt.id);
                        setIsDropdownOpen(false);
                      }}
                      className={`flex w-full flex-col items-start px-3 py-2 text-left text-xs transition ${
                        mode === opt.id
                          ? 'bg-slate-100 font-semibold text-slate-900'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                      <span className="text-[11px] font-normal text-slate-400">
                        {opt.desc}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className={`flex h-9 w-9 items-center justify-center rounded-full outline-none transition-all ${
              input.trim() && !isLoading
                ? 'scale-100 bg-red-600 text-white shadow-sm hover:bg-red-700'
                : 'scale-95 bg-slate-200 text-slate-400'
            }`}
          >
            <Send
              size={15}
              className={
                input.trim() && !isLoading
                  ? 'translate-x-[1px] translate-y-[-1px]'
                  : 'translate-x-[1px] translate-y-[-1px]'
              }
            />
          </button>
        </div>
      </div>

      <div className="mb-1 mt-3 text-center">
        <span className="text-[11px] font-medium text-slate-400">
          SociaChat can make mistakes. Consider verifying important information.
        </span>
      </div>
    </form>
  );
};

export default ChatInputBar;
