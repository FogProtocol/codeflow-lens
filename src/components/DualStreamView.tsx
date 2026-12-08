import React, { useState, useRef, useEffect } from 'react';
import { 
  Lightbulb, 
  MessageSquare, 
  Send, 
  Sparkles, 
  HelpCircle,
  CornerDownRight,
  ChevronDown,
  ChevronUp,
  Zap,
  ShieldCheck,
  Cpu,
  Layers,
  Play,
  Terminal,
  RotateCcw,
  CheckCircle2,
  Bot,
  X,
  ChevronLeft,
  ChevronRight,
  PanelRightClose,
  PanelRightOpen,
  PanelRight,
  PanelBottom,
  Move,
  Maximize2,
  Minimize2,
  GripHorizontal,
  MessageCircle
} from 'lucide-react';
import { LineByLineExplanation, WhyBuiltRationale, AudienceLevel, BlockQuery, CodeSummary } from '../types';
import { askBlockQueryWithAI, simulateCodeRun, getActiveAIStatus } from '../services/gemini';

interface DualStreamViewProps {
  fileName: string;
  content: string;
  language: string;
  summary?: string;
  codeSummary?: CodeSummary;
  lineExplanations: LineByLineExplanation[];
  whyBuiltRationales: WhyBuiltRationale[];
  queries: BlockQuery[];
  activeLineHighlight: number | null;
  onLineClick: (line: number) => void;
  audienceLevel: AudienceLevel | null;
  onAddQuery?: (query: BlockQuery) => void;
  onOpenSettings?: () => void;
  isCodeOnly?: boolean;
  onToggleCodeOnly?: () => void;
  splitRatio?: number;
  onUpdateSplitRatio?: (ratio: number) => void;
  isChatbotOpen?: boolean;
  onToggleChatbot?: () => void;
}

export const DualStreamView: React.FC<DualStreamViewProps> = ({
  fileName,
  content,
  language,
  summary,
  codeSummary,
  lineExplanations,
  whyBuiltRationales,
  queries,
  activeLineHighlight,
  onLineClick,
  audienceLevel,
  onAddQuery,
  onOpenSettings,
  isCodeOnly = false,
  onToggleCodeOnly,
  splitRatio = 50,
  onUpdateSplitRatio,
  isChatbotOpen: isChatbotOpenProp,
  onToggleChatbot,
}) => {
  const [hoveredLineId, setHoveredLineId] = useState<string | null>(null);
  const [activeLineId, setActiveLineId] = useState<string | null>(null);

  // Resizable split ratio between code and explanation
  const [internalSplitRatio, setInternalSplitRatio] = useState<number>(splitRatio || 50);
  const [mobileSplitRatio, setMobileSplitRatio] = useState<number>(42);
  const [mobileViewMode, setMobileViewMode] = useState<'split' | 'code' | 'explain'>('split');
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);
  const splitContainerRef = useRef<HTMLDivElement>(null);

  // Floating AI Chatbot state (controlled if parent passes prop, otherwise internal)
  const [internalChatbotOpen, setInternalChatbotOpen] = useState(false);
  const isChatbotOpen = isChatbotOpenProp !== undefined ? isChatbotOpenProp : internalChatbotOpen;
  const handleToggleChatbot = () => {
    if (onToggleChatbot) {
      onToggleChatbot();
    } else {
      setInternalChatbotOpen(prev => !prev);
    }
  };
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Chatbot Window Positioning & Resizing State ('dock-right' | 'dock-bottom' | 'float')
  // Defaults to 'dock-right' so it NEVER masks the code or explanation behind it!
  const [chatMode, setChatMode] = useState<'dock-right' | 'dock-bottom' | 'float'>('dock-right');
  const [chatDockWidth, setChatDockWidth] = useState<number>(430);
  const [chatDockHeight, setChatDockHeight] = useState<number>(340);
  const [floatPos, setFloatPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.max(24, Math.round((window.innerWidth - 520) / 2)) : 120,
    y: typeof window !== 'undefined' ? Math.max(76, Math.round((window.innerHeight - 600) / 2)) : 90,
  }));
  const [floatSize, setFloatSize] = useState<{ width: number; height: number }>({
    width: 520,
    height: 600,
  });
  const [isMaximizedFloat, setIsMaximizedFloat] = useState(false);
  const [isDraggingChat, setIsDraggingChat] = useState(false);
  const [isResizingChat, setIsResizingChat] = useState(false);
  const outerContainerRef = useRef<HTMLDivElement>(null);

  const handleDockWidthResize = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizingChat(true);
    const startX = e.clientX;
    const initialWidth = chatDockWidth;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = startX - moveEvent.clientX; // dragging left widens right dock
      const maxAllowed = Math.min(760, (outerContainerRef.current?.getBoundingClientRect().width || 1100) - 260);
      setChatDockWidth(Math.min(maxAllowed, Math.max(300, initialWidth + deltaX)));
    };

    const handleMouseUp = () => {
      setIsResizingChat(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleDockHeightResize = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizingChat(true);
    const startY = e.clientY;
    const initialHeight = chatDockHeight;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = startY - moveEvent.clientY; // dragging up raises bottom dock
      const maxAllowed = Math.min(620, (outerContainerRef.current?.getBoundingClientRect().height || 800) - 180);
      setChatDockHeight(Math.min(maxAllowed, Math.max(220, initialHeight + deltaY)));
    };

    const handleMouseUp = () => {
      setIsResizingChat(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleChatHeaderDragStart = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const initialMode = chatMode;
    const currentX = floatPos.x;
    const currentY = floatPos.y;
    let poppedOut = initialMode === 'float';

    if (poppedOut) {
      setIsDraggingChat(true);
    }

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      // If docked and user drags header > 6px, automatically pop out into Free Float mode at cursor!
      if (!poppedOut && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
        poppedOut = true;
        setIsDraggingChat(true);
        setChatMode('float');
        setIsMaximizedFloat(false);
      }

      if (poppedOut) {
        const winW = window.innerWidth;
        const winH = window.innerHeight;
        const boxW = isMaximizedFloat ? winW - 48 : floatSize.width;
        const originX = initialMode === 'float' ? currentX : Math.max(16, moveEvent.clientX - Math.round(boxW / 2));
        const originY = initialMode === 'float' ? currentY : Math.max(16, moveEvent.clientY - 22);

        const nextX = initialMode === 'float' ? originX + dx : originX;
        const nextY = initialMode === 'float' ? originY + dy : originY;

        setFloatPos({
          x: Math.min(winW - 120, Math.max(12, nextX)),
          y: Math.min(winH - 80, Math.max(12, nextY)),
        });
      }
    };

    const handleMouseUp = () => {
      setIsDraggingChat(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleFloatResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizingChat(true);
    setIsMaximizedFloat(false);

    const startX = e.clientX;
    const startY = e.clientY;
    const initialW = floatSize.width;
    const initialH = floatSize.height;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const nextW = Math.min(window.innerWidth - floatPos.x - 16, Math.max(340, initialW + (moveEvent.clientX - startX)));
      const nextH = Math.min(window.innerHeight - floatPos.y - 16, Math.max(320, initialH + (moveEvent.clientY - startY)));
      setFloatSize({ width: nextW, height: nextH });
    };

    const handleMouseUp = () => {
      setIsResizingChat(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  useEffect(() => {
    if (splitRatio !== undefined) {
      setInternalSplitRatio(splitRatio);
    }
  }, [splitRatio]);

  useEffect(() => {
    if (isChatbotOpen && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isChatbotOpen, queries]);

  const handleStartSplitResize = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDraggingSplit(true);

    const startX = e.clientX;
    const initialRatio = internalSplitRatio;
    const containerWidth = splitContainerRef.current?.getBoundingClientRect().width || 800;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newRatio = Math.min(80, Math.max(20, Math.round(initialRatio + (deltaX / containerWidth) * 100)));
      setInternalSplitRatio(newRatio);
      onUpdateSplitRatio?.(newRatio);
    };

    const handleMouseUp = () => {
      setIsDraggingSplit(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleStartMobileVerticalResize = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDraggingSplit(true);
    const startY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const initialRatio = mobileSplitRatio;
    const containerHeight = splitContainerRef.current?.getBoundingClientRect().height || 600;

    const handleMove = (clientY: number) => {
      const deltaY = clientY - startY;
      const newRatio = Math.min(75, Math.max(20, Math.round(initialRatio + (deltaY / containerHeight) * 100)));
      setMobileSplitRatio(newRatio);
    };

    const handleMouseMove = (moveEvent: MouseEvent) => handleMove(moveEvent.clientY);
    const handleTouchMove = (touchEvent: TouchEvent) => {
      if (touchEvent.touches[0]) handleMove(touchEvent.touches[0].clientY);
    };

    const handleEnd = () => {
      setIsDraggingSplit(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleEnd);
  };

  // In-card query input state
  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);

  // Interactive Execution state
  const [isRunningConsoleOpen, setIsRunningConsoleOpen] = useState(false);
  const [testInput, setTestInput] = useState(() => {
    if (content.includes('len(num) == 6') || content.includes('startswith("25")')) {
      return '215622';
    }
    if (content.includes('add(a, b)')) {
      return '5 10';
    }
    return '';
  });
  const [consoleLogs, setConsoleLogs] = useState<Array<{ type: 'input' | 'output' | 'step'; text: string; status?: 'success' | 'rejected' | 'error' }>>([]);

  const handleExecuteTest = (customVal?: string) => {
    const val = customVal !== undefined ? customVal : testInput;
    setIsRunningConsoleOpen(true);
    const result = simulateCodeRun(content, val, language);
    
    const newEntries = [
      { type: 'input' as const, text: `$ python ${fileName}` },
      { type: 'input' as const, text: `> Input provided: "${val}"` },
      ...result.steps.map(s => ({ type: 'step' as const, text: s })),
      ...result.stdout.map(o => ({ type: 'output' as const, text: `> ${o}`, status: result.status })),
    ];

    setConsoleLogs(prev => [...prev, ...newEntries]);
  };

  // Deep Dive & Mental Model expansion state
  const [expandedDeepDives, setExpandedDeepDives] = useState<Record<string, boolean>>({});
  const [expandAll, setExpandAll] = useState<boolean>(false);

  const deepDiveCount = React.useMemo(() => {
    return lineExplanations.filter(e => Boolean(e.deepDive)).length;
  }, [lineExplanations]);

  const isDeepDiveOpen = (id: string) => {
    if (expandedDeepDives[id] !== undefined) {
      return expandedDeepDives[id];
    }
    return expandAll;
  };

  const toggleDeepDive = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedDeepDives(prev => ({
      ...prev,
      [id]: !(prev[id] ?? expandAll)
    }));
  };

  const handleToggleExpandAll = () => {
    const next = !expandAll;
    setExpandAll(next);
    const newMap: Record<string, boolean> = {};
    lineExplanations.forEach(exp => {
      if (exp.deepDive) {
        newMap[exp.id] = next;
      }
    });
    setExpandedDeepDives(newMap);
  };

  // Refs for smooth bi-directional scrolling
  const codeContainerRef = useRef<HTMLDivElement>(null);
  const cardsContainerRef = useRef<HTMLDivElement>(null);
  const codeLineRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const explanationRowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const isAutoScrollingRef = useRef(false);

  const lines = content.split('\n');

  // Map each line number to its corresponding explanation object
  const lineToExplanationMap = React.useMemo(() => {
    const map = new Map<number, LineByLineExplanation>();
    lineExplanations.forEach(exp => {
      for (let l = exp.lineNumber; l <= exp.endLineNumber; l++) {
        map.set(l, exp);
      }
    });
    return map;
  }, [lineExplanations]);

  // Scroll code line to the EXACT center of the left frame
  const scrollToCodeLine = (lineNum: number) => {
    if (isAutoScrollingRef.current) return;
    const lineEl = codeLineRefs.current.get(lineNum);
    if (lineEl && codeContainerRef.current) {
      isAutoScrollingRef.current = true;
      lineEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => { isAutoScrollingRef.current = false; }, 350);
    }
  };

  // Scroll explanation card to the EXACT center of the right frame (in the middle!)
  const scrollToExplanationRow = (rowId: string) => {
    if (isAutoScrollingRef.current) return;
    const expEl = explanationRowRefs.current.get(rowId);
    if (expEl && cardsContainerRef.current) {
      isAutoScrollingRef.current = true;
      expEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => { isAutoScrollingRef.current = false; }, 350);
    }
  };

  const handleExplanationMouseEnter = (exp: LineByLineExplanation) => {
    setHoveredLineId(exp.id);
    setActiveLineId(exp.id);
    scrollToCodeLine(exp.lineNumber);
  };

  const handleCodeLineMouseEnter = (lineNum: number) => {
    const exp = lineToExplanationMap.get(lineNum);
    if (exp) {
      setHoveredLineId(exp.id);
      setActiveLineId(exp.id);
      scrollToExplanationRow(exp.id);
    }
  };

  const handleCodeLineClick = (lineNum: number) => {
    onLineClick(lineNum);
    const exp = lineToExplanationMap.get(lineNum);
    if (exp) {
      setActiveLineId(exp.id);
      scrollToExplanationRow(exp.id);
    }
  };

  const handleAskQuestion = async (customQ?: string) => {
    const q = (customQ || questionInput).trim();
    if (!q) return;

    setIsAsking(true);
    setQuestionInput('');

    try {
      const result = await askBlockQueryWithAI(
        content,
        fileName,
        q,
        lineExplanations.map(e => `L${e.lineNumber}: ${e.explanation}`).join('; '),
        audienceLevel || 'intermediate',
        undefined,
        undefined,
        activeLineHighlight
      );

      const newQ: BlockQuery = {
        id: `q-${Date.now()}`,
        question: q,
        answer: result.answer,
        provider: result.provider,
      };

      onAddQuery?.(newQ);
    } catch (err: any) {
      onAddQuery?.({
        id: `q-${Date.now()}`,
        question: q,
        answer: `Note: ${err.message || 'Could not fetch response. Enter API key in settings or try again.'}`,
        provider: 'Error Notice'
      });
    } finally {
      setIsAsking(false);
    }
  };

  const renderChatbotInner = () => (
    <>
      {/* Chatbot Header (Draggable to pop out & place anywhere!) */}
      <div
        onMouseDown={handleChatHeaderDragStart}
        className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-b border-slate-800 shrink-0 cursor-move select-none"
        title="Drag header to move anywhere in window"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-400/30 shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold flex items-center gap-1.5 truncate">
              <span>CodeFlow AI Assistant</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            </div>
            <div className="text-[10px] text-slate-400 flex items-center gap-1 truncate">
              {(() => {
                const aiStatus = getActiveAIStatus();
                return (
                  <>
                    <span className={aiStatus.hasLiveKey ? 'text-emerald-300 font-medium' : 'text-amber-300'}>
                      {aiStatus.displayName}
                    </span>
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="text-blue-300 hover:text-white underline cursor-pointer shrink-0"
                    >
                      {aiStatus.hasLiveKey ? '(settings)' : '(add API key)'}
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Position & Size Mode Switcher */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setChatMode('dock-right')}
            className={`p-1 rounded-md transition-colors cursor-pointer ${
              chatMode === 'dock-right'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-white/10'
            }`}
            title="Dock Right Side (No code overlap)"
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setChatMode('dock-bottom')}
            className={`p-1 rounded-md transition-colors cursor-pointer ${
              chatMode === 'dock-bottom'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-white/10'
            }`}
            title="Dock Bottom (No code overlap)"
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setChatMode('float');
              setIsMaximizedFloat(false);
            }}
            className={`p-1 rounded-md transition-colors cursor-pointer ${
              chatMode === 'float'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-white/10'
            }`}
            title="Free Float Mode — Drag anywhere & resize freely"
          >
            <Move className="w-3.5 h-3.5" />
          </button>
          {chatMode === 'float' && (
            <button
              type="button"
              onClick={() => setIsMaximizedFloat(prev => !prev)}
              className="p-1 text-slate-400 hover:text-white rounded-md hover:bg-white/10 transition-colors cursor-pointer"
              title={isMaximizedFloat ? "Restore Size" : "Expand Larger"}
            >
              {isMaximizedFloat ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleChatbot}
            className="p-1 text-slate-400 hover:text-red-300 rounded-md hover:bg-white/10 transition-colors cursor-pointer ml-0.5"
            title="Minimize Chatbot"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Focused Line Context Indicator */}
      {activeLineHighlight && (
        <div className="px-3.5 py-1.5 bg-blue-50/90 border-b border-blue-100 flex items-center justify-between text-[11px] text-blue-900 shrink-0">
          <div className="flex items-center gap-1.5 truncate">
            <span className="font-bold text-blue-700">📍 Line {activeLineHighlight}:</span>
            <span className="font-mono text-slate-600 truncate max-w-[210px]">
              {lines[activeLineHighlight - 1]?.trim() || `Line ${activeLineHighlight}`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleAskQuestion(`Explain Line ${activeLineHighlight} in detail and why it was written this way`)}
            className="text-[10px] text-blue-600 hover:text-blue-800 font-bold underline shrink-0 cursor-pointer"
          >
            Explain this
          </button>
        </div>
      )}

      {/* Chat Message Stream */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/60">
        {(!queries || queries.length === 0) ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-3">
            <div className="p-3 rounded-2xl bg-blue-100 text-blue-700">
              <Sparkles className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-900">Side-by-Side AI Mentor (Zero Overlap)</h4>
              <p className="text-[11px] text-slate-500 mt-1 max-w-[300px]">
                Read code & explanations undisturbed while asking questions, or drag the dark title bar to place this window anywhere!
              </p>
            </div>
            {/* Starter Suggestions */}
            <div className="w-full max-w-[340px] space-y-1.5 pt-1 text-left">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Quick Prompts:</div>
              <button
                type="button"
                onClick={() => handleAskQuestion("What does this code do in plain English?")}
                className="w-full text-left text-[11px] p-2.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-700 transition-colors shadow-2xs font-medium cursor-pointer"
              >
                💬 What does this code do in plain English?
              </button>
              <button
                type="button"
                onClick={() => handleAskQuestion("How efficient is this code and what is its Big-O complexity?")}
                className="w-full text-left text-[11px] p-2.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-700 transition-colors shadow-2xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>How efficient is this code (Big-O)?</span>
              </button>
              <button
                type="button"
                onClick={() => handleAskQuestion("What packages or libraries are used here?")}
                className="w-full text-left text-[11px] p-2.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-700 transition-colors shadow-2xs font-medium cursor-pointer"
              >
                📦 What packages or libraries are used?
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {queries.map((q) => (
              <div key={q.id} className="space-y-1.5">
                {/* User Question */}
                <div className="flex justify-end">
                  <div className="max-w-[85%] bg-blue-600 text-white rounded-2xl rounded-tr-xs px-3 py-2 text-xs font-medium shadow-xs">
                    {q.question}
                  </div>
                </div>
                {/* AI Answer */}
                <div className="flex justify-start">
                  <div className="max-w-[94%] bg-white border border-slate-200 rounded-2xl rounded-tl-xs p-3 text-xs text-slate-800 shadow-2xs space-y-1.5">
                    <div className="leading-relaxed whitespace-pre-line font-sans">
                      {q.answer}
                    </div>
                    {q.provider && (
                      <div className="text-[9px] font-mono font-semibold text-slate-400 pt-1 border-t border-slate-100 flex items-center gap-1">
                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500" />
                        <span>Generated by {q.provider}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {isAsking && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-xs p-3 text-xs text-slate-500 shadow-2xs flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 animate-spin" />
                  <span>Thinking with AI mentor...</span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}
      </div>

      {/* Chatbot Input Footer (extra bottom margin when docked right/bottom keeps input above Netlify badge) */}
      <div className={`p-3 bg-white border-t border-slate-200 shrink-0 ${chatMode === 'dock-right' || chatMode === 'dock-bottom' ? 'pb-11 lg:pb-12' : ''}`}>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (chatInput.trim()) {
                  handleAskQuestion(chatInput);
                  setChatInput('');
                }
              }
            }}
            placeholder={activeLineHighlight ? `Ask about Line ${activeLineHighlight}...` : "Ask any doubt about this code..."}
            className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
          <button
            type="button"
            disabled={isAsking || !chatInput.trim()}
            onClick={() => {
              if (chatInput.trim()) {
                handleAskQuestion(chatInput);
                setChatInput('');
              }
            }}
            className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl transition-colors shadow-2xs cursor-pointer flex items-center gap-1 text-xs font-bold"
            title="Send Question"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400 px-0.5">
          <span>Drag header to float anywhere • Use dock buttons to pin side/bottom</span>
        </div>
      </div>

      {/* Bottom-Right Resize Grip for Float Mode */}
      {chatMode === 'float' && !isMaximizedFloat && (
        <div
          onMouseDown={handleFloatResizeStart}
          className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-1 text-slate-400 hover:text-blue-600 z-20"
          title="Drag corner to resize chatbot window"
        >
          <svg className="w-3 h-3" viewBox="0 0 12 12" fill="currentColor">
            <path d="M10 2L2 10H4L10 4V2ZM10 6L6 10H8L10 8V6Z" />
          </svg>
        </div>
      )}
    </>
  );

  return (
    <div
      ref={outerContainerRef}
      className={`flex ${
        isChatbotOpen && chatMode === 'dock-bottom'
          ? 'flex-col'
          : isChatbotOpen && chatMode === 'dock-right'
          ? 'flex-col md:flex-row'
          : 'flex-row'
      } bg-white h-full w-full overflow-hidden relative ${
        isDraggingSplit || isDraggingChat || isResizingChat ? 'select-none' : ''
      }`}
    >
      {/* ================= PRIMARY WORKSPACE: CODE + EXPLANATIONS ================= */}
      <div 
        ref={splitContainerRef}
        className={`flex-1 min-w-0 min-h-0 flex flex-col md:flex-row bg-white overflow-hidden relative ${
          isDraggingSplit ? 'cursor-col-resize' : ''
        }`}
      >

      {/* MOBILE (< md) QUICK SWITCH BAR SO EXPLANATIONS ARE ALWAYS 1-TAP ACCESSIBLE */}
      {!isCodeOnly && (
        <div className="flex md:hidden items-center justify-between px-3 py-1.5 bg-slate-100 border-b border-slate-200 shrink-0 text-[11px]">
          <span className="font-bold text-slate-600 uppercase tracking-wider text-[10px]">Layout:</span>
          <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setMobileViewMode('split')}
              className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                mobileViewMode === 'split' ? 'bg-blue-600 text-white' : 'text-slate-600'
              }`}
            >
              Split
            </button>
            <button
              type="button"
              onClick={() => setMobileViewMode('explain')}
              className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                mobileViewMode === 'explain' ? 'bg-blue-600 text-white' : 'text-slate-600'
              }`}
            >
              Explanations
            </button>
            <button
              type="button"
              onClick={() => setMobileViewMode('code')}
              className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                mobileViewMode === 'code' ? 'bg-blue-600 text-white' : 'text-slate-600'
              }`}
            >
              Code
            </button>
          </div>
        </div>
      )}
      
      {/* ================= LEFT COLUMN: CODE STREAM ================= */}
      <div 
        ref={codeContainerRef}
        style={{
          '--code-split': isCodeOnly ? '100%' : `${internalSplitRatio}%`,
          '--mobile-code-h': isCodeOnly || mobileViewMode === 'code' ? '100%' : `${mobileSplitRatio}%`,
        } as React.CSSProperties}
        className={`${
          !isCodeOnly && mobileViewMode === 'explain' ? 'hidden md:block' : 'block'
        } w-full md:w-[var(--code-split)] ${
          isCodeOnly ? 'h-full' : 'h-[var(--mobile-code-h)] md:h-full'
        } min-h-0 overflow-y-auto overflow-x-auto p-3 md:p-4 bg-slate-50/60 font-mono text-xs selection:bg-blue-100 scroll-smooth relative transition-[width] duration-75 shrink-0`}
      >
        {/* Floating pill inside code frame when in code-only mode to restore explanations */}
        {isCodeOnly && (
          <div className="sticky top-2 float-right z-20 mb-2">
            <button
              type="button"
              onClick={onToggleCodeOnly}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 shadow-xs font-semibold text-xs transition-colors cursor-pointer"
              title="Restore side-by-side line explanations"
            >
              <PanelRightOpen className="w-3.5 h-3.5 text-blue-600" />
              <span>Show Explanations (Split View)</span>
            </button>
          </div>
        )}

        {/* Generous bottom padding so even the last lines can easily be centered in the viewport */}
        <div className="min-w-max pb-[50vh]">
          {lines.map((lineText, idx) => {
            const lineNum = idx + 1;
            const exp = lineToExplanationMap.get(lineNum);
            const isHovered = hoveredLineId && exp?.id === hoveredLineId;
            const isLineActive = (activeLineId && exp?.id === activeLineId) || (activeLineHighlight === lineNum);

            return (
              <div
                key={lineNum}
                ref={(el) => {
                  if (el) codeLineRefs.current.set(lineNum, el);
                  else codeLineRefs.current.delete(lineNum);
                }}
                onClick={() => handleCodeLineClick(lineNum)}
                onMouseEnter={() => handleCodeLineMouseEnter(lineNum)}
                className={`code-line group flex items-start px-2 py-0.5 rounded cursor-pointer transition-all duration-150 ${
                  isHovered || isLineActive
                    ? 'bg-blue-100/90 border-l-4 border-blue-600 shadow-xs font-semibold'
                    : 'hover:bg-slate-100 border-l-4 border-transparent'
                }`}
              >
                {/* Line Number */}
                <span className={`w-8 shrink-0 select-none text-right pr-3 text-[11px] font-medium transition-colors ${
                  isHovered || isLineActive ? 'text-blue-700 font-bold' : 'text-slate-400'
                }`}>
                  {lineNum}
                </span>

                {/* Code Text with clean light syntax highlighting */}
                <span className={`whitespace-pre flex-1 ${
                  lineText.trim().startsWith('#') || lineText.trim().startsWith('//')
                    ? 'text-slate-400 italic font-normal'
                    : lineText.trim().startsWith('from ') || lineText.trim().startsWith('import ')
                    ? 'text-indigo-600 font-semibold'
                    : lineText.trim().startsWith('def ') || lineText.trim().startsWith('class ') || lineText.trim().startsWith('function ')
                    ? 'text-blue-700 font-bold'
                    : lineText.includes('return ') || lineText.includes('if ') || lineText.includes('for ') || lineText.includes('while ')
                    ? 'text-purple-700 font-semibold'
                    : lineText.includes('"') || lineText.includes("'")
                    ? 'text-emerald-700 font-medium'
                    : 'text-slate-900'
                }`}>
                  {lineText || ' '}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ================= MOBILE HORIZONTAL RESIZE DIVIDER (< md) ================= */}
      {!isCodeOnly && mobileViewMode === 'split' && (
        <div
          onMouseDown={handleStartMobileVerticalResize}
          onTouchStart={handleStartMobileVerticalResize}
          className="flex md:hidden h-3 w-full cursor-row-resize bg-slate-200 hover:bg-blue-500 active:bg-blue-600 transition-colors items-center justify-center shrink-0 z-20 select-none touch-none"
          title="Drag up or down to adjust code vs explanation height"
        >
          <div className="h-1 w-12 rounded-full bg-slate-400" />
        </div>
      )}

      {/* ================= DRAGGABLE RESIZE DIVIDER (DESKTOP / TABLET >= md) ================= */}
      {!isCodeOnly && (
        <div
          onMouseDown={handleStartSplitResize}
          className={`hidden md:flex w-2.5 hover:w-3.5 active:w-3.5 h-full cursor-col-resize bg-slate-200/90 hover:bg-blue-500 active:bg-blue-600 transition-colors flex-col items-center justify-center shrink-0 z-20 group select-none relative ${
            isDraggingSplit ? 'bg-blue-600 w-3.5' : ''
          }`}
          title="Drag left or right to adjust frame size between code and explanation"
        >
          <div className="w-1 h-8 rounded-full bg-slate-400 group-hover:bg-white group-active:bg-white transition-colors" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCodeOnly?.();
            }}
            className="mt-2 p-0.5 rounded-full bg-white hover:bg-blue-50 text-slate-500 hover:text-blue-700 border border-slate-300 shadow-2xs opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            title="Collapse explanations (Code Only view)"
          >
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* ================= RIGHT COLUMN: LINE-BY-LINE EXPLANATIONS ================= */}
      {!isCodeOnly && (
        <div 
          ref={cardsContainerRef}
          className={`${
            mobileViewMode === 'code' ? 'hidden md:block' : 'block'
          } flex-1 min-w-0 min-h-0 md:h-full overflow-y-auto p-3 md:p-4 bg-white space-y-3 scroll-smooth relative`}
        >
        {lineExplanations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center p-6 text-slate-500">
            <HelpCircle className="w-10 h-10 mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">Analyzing code...</p>
            <p className="text-xs mt-1 text-slate-500 max-w-xs">
              Line-by-line flow and architecture will appear here automatically.
            </p>
          </div>
        ) : (
          /* Generous bottom padding so any line (including line 63 or the last line) is centered right in the middle */
          <div className="pb-[50vh] space-y-2">
            
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1 flex flex-wrap items-center justify-between gap-2 pb-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span>Line-by-Line Flow & Meaning</span>
                {deepDiveCount > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleExpandAll}
                    className="text-[10px] lowercase tracking-normal font-semibold px-2 py-0.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                    title="Toggle mental models and deep dive notes for all lines"
                  >
                    <Sparkles className="w-3 h-3 text-indigo-600" />
                    <span>{expandAll ? 'Collapse Dives' : `Deep Dives (${deepDiveCount})`}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsRunningConsoleOpen(!isRunningConsoleOpen)}
                  className={`text-[10px] lowercase tracking-normal font-semibold px-2 py-0.5 rounded-full transition-all flex items-center gap-1 cursor-pointer shadow-2xs ${
                    isRunningConsoleOpen 
                      ? 'bg-emerald-600 text-white' 
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300'
                  }`}
                  title="Open interactive terminal to test code execution and inputs"
                >
                  <Play className="w-3 h-3 text-emerald-600" />
                  <span>{isRunningConsoleOpen ? 'Close Runner' : '⚡ Run & Test Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleChatbot}
                  className={`text-[10px] lowercase tracking-normal font-semibold px-2 py-0.5 rounded-full transition-all flex items-center gap-1 cursor-pointer shadow-2xs ${
                    isChatbotOpen
                      ? 'bg-indigo-600 text-white'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
                  }`}
                  title="Ask AI Chatbot about any line without scrolling down"
                >
                  <Bot className={`w-3 h-3 ${isChatbotOpen ? 'text-white' : 'text-blue-600'}`} />
                  <span>{isChatbotOpen ? 'Close AI Chat' : 'Ask AI Chat'}</span>
                </button>
              </div>
              {audienceLevel && (
                <span className="text-[10px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 font-semibold">
                  {audienceLevel.toUpperCase()}
                </span>
              )}
            </div>

            {/* INTERACTIVE CODE EXECUTION & TEST CONSOLE */}
            {isRunningConsoleOpen && (
              <div className="my-2.5 p-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-100 space-y-3 shadow-md">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-white font-mono">Terminal Console ($ python {fileName})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {consoleLogs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setConsoleLogs([])}
                        className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Clear</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsRunningConsoleOpen(false)}
                      className="text-xs text-slate-400 hover:text-white font-bold p-1"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* Quick Test Presets */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono text-slate-400">Quick Test Input Presets:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {content.includes('startswith("25")') || content.includes('len(num) == 6') ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setTestInput('215622');
                            handleExecuteTest('215622');
                          }}
                          className="text-[10px] px-2 py-0.5 rounded bg-red-950/80 text-red-300 hover:bg-red-900 border border-red-800/80 font-mono transition-colors"
                        >
                          Test 215622 (Reject check)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTestInput('251234');
                            handleExecuteTest('251234');
                          }}
                          className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 hover:bg-emerald-900 border border-emerald-800/80 font-mono transition-colors"
                        >
                          Test 251234 (Accept check)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTestInput('269999');
                            handleExecuteTest('269999');
                          }}
                          className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 hover:bg-emerald-900 border border-emerald-800/80 font-mono transition-colors"
                        >
                          Test 269999 (Accept check)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTestInput('123');
                            handleExecuteTest('123');
                          }}
                          className="text-[10px] px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 hover:bg-amber-900 border border-amber-800/80 font-mono transition-colors"
                        >
                          Test 123 (Length error)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTestInput('exit');
                            handleExecuteTest('exit');
                          }}
                          className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700 font-mono transition-colors"
                        >
                          Test 'exit' (Break loop)
                        </button>
                      </>
                    ) : content.includes('add(a, b)') ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setTestInput('5 10');
                            handleExecuteTest('5 10');
                          }}
                          className="text-[10px] px-2 py-0.5 rounded bg-blue-950 text-blue-300 hover:bg-blue-900 border border-blue-800 font-mono transition-colors"
                        >
                          Test a=5, b=10
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTestInput('100 250');
                            handleExecuteTest('100 250');
                          }}
                          className="text-[10px] px-2 py-0.5 rounded bg-blue-950 text-blue-300 hover:bg-blue-900 border border-blue-800 font-mono transition-colors"
                        >
                          Test a=100, b=250
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleExecuteTest(testInput || 'sample')}
                        className="text-[10px] px-2 py-0.5 rounded bg-blue-950 text-blue-300 hover:bg-blue-900 border border-blue-800 font-mono transition-colors"
                      >
                        Run Execution Test
                      </button>
                    )}
                  </div>
                </div>

                {/* Custom Input Box */}
                <div className="flex items-center gap-2 pt-1">
                  <div className="flex-1 flex items-center bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 font-mono text-xs text-slate-200">
                    <span className="text-emerald-400 mr-2">$</span>
                    <input
                      type="text"
                      value={testInput}
                      onChange={(e) => setTestInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleExecuteTest();
                        }
                      }}
                      placeholder="Type test input (e.g. 215622)..."
                      className="bg-transparent w-full focus:outline-none text-white text-xs placeholder-slate-600 font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExecuteTest()}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Run</span>
                  </button>
                </div>

                {/* Output Window */}
                <div className="bg-slate-950 rounded-xl p-3 font-mono text-xs max-h-56 overflow-y-auto space-y-1 border border-slate-800/80">
                  {consoleLogs.length === 0 ? (
                    <span className="text-slate-600 italic">Terminal ready. Type an input above or click any preset to see the live output.</span>
                  ) : (
                    consoleLogs.map((log, idx) => (
                      <div
                        key={idx}
                        className={`${
                          log.type === 'input'
                            ? 'text-slate-400 font-semibold'
                            : log.type === 'step'
                            ? 'text-indigo-400 text-[11px] pl-2'
                            : log.status === 'rejected'
                            ? 'text-red-400 font-bold text-xs pl-2 bg-red-950/40 p-1.5 rounded border border-red-900/50'
                            : 'text-emerald-400 font-bold text-xs pl-2 bg-emerald-950/40 p-1.5 rounded border border-emerald-900/50'
                        }`}
                      >
                        {log.text}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 1. LINE-BY-LINE LIST (CENTERED VERTICALLY IN FRAME ON HOVER) */}
            {lineExplanations.map((exp) => {
              const isHovered = hoveredLineId === exp.id;
              const isActive = activeLineId === exp.id;
              const isOpen = isDeepDiveOpen(exp.id);

              return (
                <div
                  key={exp.id}
                  ref={(el) => {
                    if (el) explanationRowRefs.current.set(exp.id, el);
                    else explanationRowRefs.current.delete(exp.id);
                  }}
                  onMouseEnter={() => handleExplanationMouseEnter(exp)}
                  onMouseLeave={() => setHoveredLineId(null)}
                  className={`flex flex-col p-2.5 rounded-xl border transition-all duration-150 cursor-pointer ${
                    isHovered || isActive
                      ? 'bg-blue-50/90 border-blue-500 ring-2 ring-blue-400/30 shadow-md translate-x-1'
                      : 'bg-slate-50/50 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start gap-3 w-full">
                    {/* Line badge */}
                    <div className={`shrink-0 font-mono text-[11px] font-bold px-2 py-0.5 rounded shadow-2xs transition-colors ${
                      isHovered || isActive ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
                    }`}>
                      {exp.lineNumber === exp.endLineNumber ? `L${exp.lineNumber}` : `L${exp.lineNumber}-${exp.endLineNumber}`}
                    </div>

                    {/* Direct plain-spoken explanation */}
                    <div className={`flex-1 text-xs font-sans leading-relaxed pt-0.5 ${
                      isHovered || isActive ? 'text-blue-950 font-medium' : 'text-slate-800'
                    }`}>
                      {exp.explanation}
                    </div>
                  </div>

                  {/* Deep Dive & Mental Model Section */}
                  {exp.deepDive && (
                    <div className="mt-2 pt-2 border-t border-slate-200/70 w-full">
                      <button
                        type="button"
                        onClick={(e) => toggleDeepDive(exp.id, e)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                          isOpen
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80'
                        }`}
                      >
                        <Sparkles className={`w-3.5 h-3.5 ${isOpen ? 'text-amber-300' : 'text-indigo-600'}`} />
                        <span>Core Mental Model & Deep Dive</span>
                        {isOpen ? <ChevronUp className="w-3.5 h-3.5 ml-0.5" /> : <ChevronDown className="w-3.5 h-3.5 ml-0.5" />}
                      </button>

                      {isOpen && (
                        <div className="mt-2.5 space-y-2 text-xs">
                          {/* 1. Real-World Analogy */}
                          {exp.deepDive.analogy && (
                            <div className="p-2.5 rounded-lg bg-amber-50/90 border border-amber-200 text-amber-950 space-y-1">
                              <div className="flex items-center gap-1.5 font-bold text-[11px] text-amber-900">
                                <span>🍔 Real-World Mental Model (How to Picture This):</span>
                              </div>
                              <p className="leading-relaxed text-[11px] font-sans pl-1">
                                {exp.deepDive.analogy}
                              </p>
                            </div>
                          )}

                          {/* 2. Clever Trick / Pitfall Avoided */}
                          {exp.deepDive.cleverTrick && (
                            <div className="p-2.5 rounded-lg bg-indigo-50/90 border border-indigo-200 text-indigo-950 space-y-1">
                              <div className="flex items-center gap-1.5 font-bold text-[11px] text-indigo-900">
                                <Zap className="w-3.5 h-3.5 text-indigo-600" />
                                <span>The Clever Trick & Pitfall Avoided:</span>
                              </div>
                              <p className="leading-relaxed text-[11px] font-sans pl-1">
                                {exp.deepDive.cleverTrick}
                              </p>
                            </div>
                          )}

                          {/* 3. Misconception Clarified */}
                          {exp.deepDive.misconceptionClarified && (
                            <div className="p-2.5 rounded-lg bg-emerald-50/90 border border-emerald-200 text-emerald-950 space-y-1">
                              <div className="flex items-center gap-1.5 font-bold text-[11px] text-emerald-900">
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Misconception Clarified:</span>
                              </div>
                              <p className="leading-relaxed text-[11px] font-sans pl-1">
                                {exp.deepDive.misconceptionClarified}
                              </p>
                            </div>
                          )}

                          {/* 4. Under the Hood */}
                          {exp.deepDive.underTheHood && (
                            <div className="p-2.5 rounded-lg bg-slate-100/90 border border-slate-200 text-slate-800 space-y-1 text-[11px]">
                              <div className="flex items-center gap-1.5 font-bold text-slate-900 font-sans">
                                <Cpu className="w-3.5 h-3.5 text-slate-600" />
                                <span>Under The Hood (OS / Runtime):</span>
                              </div>
                              <p className="leading-relaxed pl-1 font-sans">
                                {exp.deepDive.underTheHood}
                              </p>
                            </div>
                          )}

                          {/* 5. Suggested Questions (Click to Ask) */}
                          {exp.deepDive.suggestedQuestions && exp.deepDive.suggestedQuestions.length > 0 && (
                            <div className="pt-1.5 space-y-1.5">
                              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                <span>💡 1-Click Questions (Click to ask instantly):</span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {exp.deepDive.suggestedQuestions.map((qText, qIdx) => (
                                  <button
                                    key={qIdx}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleAskQuestion(qText);
                                    }}
                                    className="text-[10px] px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs transition-all font-medium flex items-center gap-1 cursor-pointer hover:border-blue-400"
                                    title="Click to ask this question"
                                  >
                                    <span>💬</span>
                                    <span>{qText}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* 2. EXECUTIVE CODE SUMMARY & EFFICIENCY PROFILE */}
            {codeSummary && (
              <div className="mt-8 pt-6 border-t-2 border-slate-200 space-y-3.5">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                        <span>Executive Code Summary & Efficiency Profile</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 capitalize">
                          {audienceLevel || 'Intermediate'} View
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        High-level operational overview, computational efficiency, and architectural assessment
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section A: What this code actually does */}
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>What This Code Actually Does:</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed font-sans">
                    {codeSummary.overview}
                  </p>

                  {/* Workflow Steps */}
                  {codeSummary.workflow && codeSummary.workflow.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Execution Flow & Data Journey:
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {codeSummary.workflow.map((step, sIdx) => (
                          <div key={sIdx} className="flex items-start gap-2 text-xs text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/60 font-sans">
                            <span className="w-5 h-5 rounded-md bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                              {sIdx + 1}
                            </span>
                            <span className="pt-0.5">{step}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Section B: How efficient it is */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <Zap className="w-4 h-4 text-emerald-400" />
                      <span>Computational Efficiency & Complexity:</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        {codeSummary.efficiency.timeComplexity}
                      </span>
                      <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40">
                        {codeSummary.efficiency.spaceComplexity}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed font-sans">
                    {codeSummary.efficiency.explanation}
                  </p>

                  {/* Key Strengths */}
                  {codeSummary.efficiency.keyStrengths && codeSummary.efficiency.keyStrengths.length > 0 && (
                    <div className="pt-2.5 border-t border-slate-700/80 space-y-1.5">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Key Architectural Advantages:
                      </div>
                      <div className="space-y-1">
                        {codeSummary.efficiency.keyStrengths.map((str, strIdx) => (
                          <div key={strIdx} className="flex items-start gap-2 text-xs text-slate-300">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{str}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. WHY BUILT IN SUCH WAY RATIONALE SECTION */}
            {whyBuiltRationales.length > 0 && (
              <div className="mt-8 pt-4 border-t border-slate-200">
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-1 rounded-md bg-amber-100 text-amber-800">
                    <Lightbulb className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Architectural Rationale: Why Built In Such Way?
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Why specific constructs and design patterns were chosen over alternatives
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {whyBuiltRationales.map((rationale, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/90 space-y-1.5"
                    >
                      <div className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0" />
                        <span>{rationale.topic}</span>
                      </div>
                      <p className="text-xs text-amber-900 leading-relaxed font-sans pl-3">
                        {rationale.explanation}
                      </p>
                      {rationale.analogy && (
                        <div className="mt-1.5 pt-1.5 border-t border-amber-200/70 pl-3 flex items-start gap-1.5 text-xs text-amber-900">
                          <span className="font-semibold shrink-0">🍔 Everyday Metaphor:</span>
                          <span className="italic">{rationale.analogy}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. IN-CARD QUERY BOX */}
            <div className="mt-8 pt-4 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                  <span>Ask a Question About Any Line or Function:</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="text-[10px] text-slate-600 hover:text-blue-700 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded-lg border border-slate-300 transition-colors flex items-center gap-1 font-medium cursor-pointer"
                  title="Configure AI Model (Sonnet / Gemini / OpenAI) in Settings"
                >
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  <span>AI Engine: {getActiveAIStatus().displayName}</span>
                </button>
              </div>

              {queries && queries.length > 0 && (
                <div className="space-y-2 mb-3">
                  {queries.map((q) => (
                    <div key={q.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1.5">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <span className="text-blue-600 font-mono">Q:</span>
                        <span>{q.question}</span>
                      </div>
                      <div className="text-slate-700 flex flex-col gap-1 pl-2 border-l-2 border-emerald-500 pt-0.5">
                        <div className="flex items-start gap-1.5">
                          <CornerDownRight className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="leading-relaxed whitespace-pre-line">{q.answer}</span>
                        </div>
                        {q.provider && (
                          <div className="text-[10px] font-semibold text-slate-400 pl-5 flex items-center gap-1 font-mono">
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500" />
                            <span>Generated by {q.provider}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Suggestions */}
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                <button
                  type="button"
                  onClick={() => handleAskQuestion("How efficient is this code and what is its Big-O complexity?")}
                  className="text-[10px] px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors font-medium flex items-center gap-1"
                >
                  <Zap className="w-3 h-3 text-emerald-600" />
                  <span>How efficient is this code?</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAskQuestion("Why was this approach chosen instead of a simpler method?")}
                  className="text-[10px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-colors font-medium"
                >
                  Why choose this approach?
                </button>
                <button
                  type="button"
                  onClick={() => handleAskQuestion("What packages or libraries are used here?")}
                  className="text-[10px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-colors font-medium"
                >
                  What packages are used?
                </button>
              </div>

              {/* Input */}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAskQuestion();
                    }
                  }}
                  placeholder="Ask any question about this code..."
                  className="flex-1 px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => handleAskQuestion()}
                  disabled={isAsking}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors disabled:opacity-50"
                >
                  {isAsking ? (
                    <Sparkles className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Ask</span>
                </button>
              </div>

            </div>

          </div>
        )}
      </div>
      )}
      </div>
      {/* End PRIMARY WORKSPACE */}

      {/* ================= DOCKED RIGHT AI CHATBOT PANEL (NON-MASKING) ================= */}
      {isChatbotOpen && chatMode === 'dock-right' && (
        <>
          <div
            onMouseDown={handleDockWidthResize}
            className="hidden md:flex w-2.5 hover:w-3 h-full cursor-col-resize bg-slate-200 hover:bg-indigo-500 active:bg-indigo-600 transition-colors flex-col items-center justify-center shrink-0 z-20 group"
            title="Drag left or right to resize AI Chatbot panel"
          >
            <div className="w-1 h-10 rounded-full bg-slate-400 group-hover:bg-white transition-colors" />
          </div>
          <div
            style={{ '--chat-dock-w': `${chatDockWidth}px` } as React.CSSProperties}
            className="w-full md:w-[var(--chat-dock-w)] h-[48%] md:h-full md:max-w-[65%] flex flex-col bg-white border-t md:border-t-0 md:border-l border-slate-200 shrink-0 shadow-xs relative z-20"
          >
            {renderChatbotInner()}
          </div>
        </>
      )}

      {/* ================= DOCKED BOTTOM AI CHATBOT PANEL (NON-MASKING) ================= */}
      {isChatbotOpen && chatMode === 'dock-bottom' && (
        <>
          <div
            onMouseDown={handleDockHeightResize}
            className="h-2.5 hover:h-3 w-full cursor-row-resize bg-slate-200 hover:bg-indigo-500 active:bg-indigo-600 transition-colors flex items-center justify-center shrink-0 z-20 group"
            title="Drag up or down to resize AI Chatbot panel"
          >
            <div className="h-1 w-12 rounded-full bg-slate-400 group-hover:bg-white transition-colors" />
          </div>
          <div
            style={{ height: `${chatDockHeight}px` }}
            className="w-full max-h-[70%] flex flex-col bg-white border-t border-slate-200 shrink-0 shadow-xs relative z-20"
          >
            {renderChatbotInner()}
          </div>
        </>
      )}

      {/* ================= MINIMIZED FLOATING PILL (BOTTOM-LEFT: CLEAR OF HOSTING BADGES) ================= */}
      {!isChatbotOpen && (
        <button
          type="button"
          onClick={handleToggleChatbot}
          className="absolute bottom-5 left-5 z-40 flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-800 text-white rounded-full shadow-xl hover:shadow-2xl transition-all transform hover:-translate-y-0.5 active:translate-y-0 border border-blue-400/40 backdrop-blur-md group cursor-pointer"
          title="Open AI Codeflow Chatbot — Opens docked beside code with zero overlap!"
        >
          <div className="relative">
            <Bot className="w-4 h-4 text-white group-hover:rotate-12 transition-transform" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
          <span className="text-xs font-bold tracking-tight">
            {activeLineHighlight ? `Ask AI (Line ${activeLineHighlight})` : 'Ask AI Chatbot'}
          </span>
          {queries && queries.length > 0 && (
            <span className="text-[10px] bg-white/25 text-white px-1.5 py-0.2 rounded-full font-bold">
              {queries.length}
            </span>
          )}
        </button>
      )}

      {/* ================= FREE-FLOATING DRAGGABLE & RESIZABLE WINDOW (PLACE ANYWHERE!) ================= */}
      {isChatbotOpen && chatMode === 'float' && (
        <div
          style={
            isMaximizedFloat
              ? { top: '24px', left: '24px', right: '24px', bottom: '56px' }
              : {
                  top: `${floatPos.y}px`,
                  left: `${floatPos.x}px`,
                  width: `${floatSize.width}px`,
                  height: `${floatSize.height}px`,
                }
          }
          className="fixed z-50 flex flex-col bg-white border border-slate-300 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in duration-150 max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)]"
        >
          {renderChatbotInner()}
        </div>
      )}

    </div>
  );
};
