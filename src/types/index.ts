export type AudienceLevel = 'beginner' | 'intermediate' | 'advanced';

export type AIProvider = 'gemini' | 'anthropic' | 'openai' | 'openrouter';

export type SupportedLanguage = 
  | 'python' 
  | 'javascript' 
  | 'typescript' 
  | 'c' 
  | 'cpp' 
  | 'csharp' 
  | 'java' 
  | 'go' 
  | 'rust' 
  | 'yaml' 
  | 'json' 
  | 'sql' 
  | 'bash' 
  | 'dockerfile'
  | 'html' 
  | 'css';

export interface CrossFileReference {
  targetFileName: string;
  targetSymbol: string;
  targetLine?: number;
  note?: string;
}

export interface BlockQuery {
  id: string;
  question: string;
  answer: string;
  provider?: string;
  isLoading?: boolean;
}

export interface DeepDiveInfo {
  analogy?: string;                // Real-world everyday metaphor (e.g. restaurant buzzer, IKEA box)
  cleverTrick?: string;            // The clever architectural trick / what bug it avoids
  misconceptionClarified?: string; // Common doubt resolved (e.g. Does it bypass permissions?)
  underTheHood?: string;           // Exact runtime/OS mechanics (e.g. memory bounds, shell injection)
  suggestedQuestions?: string[];   // Quick questions the user can click to ask
}

export interface LineByLineExplanation {
  id: string;
  lineNumber: number;
  endLineNumber: number;
  codeSnippet: string;
  explanation: string;             // Plain, direct, raw explanation like handwritten notes
  deepDive?: DeepDiveInfo;         // Core deep-dive information for beginners and returners
}

export interface WhyBuiltRationale {
  topic: string;                  // e.g. "Why for-loop instead of while or do-while?"
  explanation: string;            // In-depth architectural / choice rationale
  analogy?: string;               // Optional real-world analogy for the architectural choice
}

export interface EfficiencyProfile {
  timeComplexity: string;         // e.g. "O(N) Linear Time" or "O(1) Constant Time"
  spaceComplexity: string;        // e.g. "O(1) Memory Invariant" or "O(M) Cache Size"
  explanation: string;            // Deep explanation of runtime characteristics and bottlenecks
  keyStrengths: string[];         // Architectural and runtime strengths
}

export interface CodeSummary {
  overview: string;               // What this code actually does in plain terms
  efficiency: EfficiencyProfile;  // Time, space, and runtime performance analysis
  workflow: string[];             // Step-by-step data journey through the snippet
}

export interface FilePaneData {
  id: string;
  fileName: string;
  language: SupportedLanguage;
  content: string;
  summary?: string;
  codeSummary?: CodeSummary;
  lineExplanations: LineByLineExplanation[];
  whyBuiltRationales: WhyBuiltRationale[];
  queries: BlockQuery[];
  isAnalyzing: boolean;
  isEditingCode?: boolean;
  isCodeOnly?: boolean;
  splitRatio?: number;
  error?: string;
}

export interface SampleProject {
  id: string;
  title: string;
  subtitle: string;
  ecosystem: string;
  tags: string[];
  files: {
    fileName: string;
    language: SupportedLanguage;
    content: string;
    summary: Record<AudienceLevel, string>;
    codeSummary?: Record<AudienceLevel, CodeSummary>;
    lineExplanations: Record<AudienceLevel, LineByLineExplanation[]>;
    whyBuiltRationales: Record<AudienceLevel, WhyBuiltRationale[]>;
  }[];
}
