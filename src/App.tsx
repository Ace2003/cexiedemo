import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Brain, Clock, MessageCircle, Eye, Sparkles, RefreshCw, Send } from 'lucide-react';
import { requestProfileAnalysis } from './services/aiProfile';

interface AnalysisSection {
  title: string;
  content: string;
}

interface AnalysisResult {
  rawText: string;
  sections: AnalysisSection[];
}

const SectionCard: React.FC<{
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  delay: number;
}> = ({ title, icon, children, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay }}
    className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-6 mb-6"
  >
    <div className="flex items-center gap-3 mb-4">
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-slate-100">{title}</h3>
    </div>
    {children}
  </motion.div>
);

const StreamingText: React.FC<{ text: string; delay?: number }> = ({ text, delay = 0 }) => {
  const cleanText = text
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/#/g, '')
    .replace(/\[|\]/g, '')
    .replace(/`/g, '');

  const lines = cleanText.split('\n').filter(line => line.trim());

  return (
    <div className="space-y-2">
      {lines.map((line, index) => {
        const cleanLine = line.trim();

        if (cleanLine.match(/^模块[一二三四五]/)) {
          return null;
        }

        return (
          <motion.p
            key={index}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: delay + index * 0.03, duration: 0.3 }}
            className="text-slate-300 leading-relaxed"
          >
            {cleanLine.startsWith('•') || cleanLine.startsWith('-') ? (
              <span className="flex items-start gap-2">
                <span className="text-indigo-400 mt-1">•</span>
                <span>{cleanLine.replace(/^[•\-]\s*/, '')}</span>
              </span>
            ) : cleanLine.match(/^\d+\./) ? (
              <span className="flex items-start gap-2">
                <span className="text-indigo-400 font-medium min-w-[1.5rem]">{cleanLine.match(/^\d+/)?.[0]}.</span>
                <span>{cleanLine.replace(/^\d+\.\s*/, '')}</span>
              </span>
            ) : (
              cleanLine
            )}
          </motion.p>
        );
      })}
    </div>
  );
};

const App: React.FC = () => {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleAnalyze = async () => {
    if (!input.trim()) return;
    
    setIsAnalyzing(true);
    setStreamingText('');
    setError(null);
    setResult(null);
    
    abortControllerRef.current = new AbortController();
    
    try {
      let fullText = '';
      await requestProfileAnalysis(
        input,
        (chunk) => {
          fullText += chunk;
          setStreamingText(fullText);
        },
        { signal: abortControllerRef.current.signal }
      );
      
      setResult({
        rawText: fullText,
        sections: parseSections(fullText)
      });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError((err as Error).message || '分析失败，请重试');
      }
    } finally {
      setIsAnalyzing(false);
      abortControllerRef.current = null;
    }
  };

  const parseSections = (text: string): AnalysisSection[] => {
    const sections: AnalysisSection[] = [];
    const lines = text.split('\n');
    let currentTitle = '';
    let currentContent: string[] = [];
    
    const sectionPatterns = [
      /模块[一二三四五]/,
      /高频生活切片/,
      /核心防御与生存焦虑/,
      /时机评测与衰减曲线/,
      /真诚破冰与好感指南/,
      /上帝视角的终极结语/
    ];
    
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      
      const isSectionHeader = sectionPatterns.some(pattern => pattern.test(trimmed));
      
      if (isSectionHeader) {
        if (currentTitle && currentContent.length > 0) {
          sections.push({
            title: currentTitle,
            content: currentContent.join('\n')
          });
        }
        currentTitle = trimmed.replace(/^[#【\[]+|[#】\]]+$/g, '').trim();
        currentContent = [];
      } else {
        currentContent.push(trimmed);
      }
    }
    
    if (currentTitle && currentContent.length > 0) {
      sections.push({
        title: currentTitle,
        content: currentContent.join('\n')
      });
    }
    
    return sections;
  };

  const handleReset = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setInput('');
    setResult(null);
    setStreamingText('');
    setError(null);
  };

  const getSectionIcon = (title: string) => {
    if (title.includes('生活')) return <User className="w-5 h-5 text-white" />;
    if (title.includes('防御') || title.includes('焦虑')) return <Brain className="w-5 h-5 text-white" />;
    if (title.includes('时机')) return <Clock className="w-5 h-5 text-white" />;
    if (title.includes('破冰')) return <MessageCircle className="w-5 h-5 text-white" />;
    return <Eye className="w-5 h-5 text-white" />;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/20 border border-indigo-500/30 mb-6">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span className="text-sm text-indigo-300">The Hacker Profiler</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            带枪的天命师
          </h1>
          <p className="text-slate-400 text-lg max-w-2xl mx-auto">
            我的双眼洞察、神明
          </p>
        </motion.div>

        <AnimatePresence mode="wait">
          {!result ? (
            <motion.div
              key="input"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-3xl p-8"
            >
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-300 mb-3">
                  描述你观察到的瞬间细节
                </label>
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="例如：她在人群中突然低头看手机，手指快速滑动屏幕但眼神空洞..."
                  className="w-full h-32 bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 resize-none transition-all"
                />
              </div>
              
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 p-4 bg-red-900/30 border border-red-500/30 rounded-xl text-red-300"
                >
                  {error}
                </motion.div>
              )}
              
              <motion.button
                onClick={handleAnalyze}
                disabled={!input.trim() || isAnalyzing}
                whileHover={{ scale: input.trim() ? 1.02 : 1 }}
                whileTap={{ scale: input.trim() ? 0.98 : 1 }}
                className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-semibold rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isAnalyzing ? (
                  <>
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                    >
                      <RefreshCw className="w-5 h-5" />
                    </motion.div>
                    正在侧写分析...
                  </>
                ) : (
                  <>
                    <Brain className="w-5 h-5" />
                    开始侧写分析
                  </>
                )}
              </motion.button>
              
              {isAnalyzing && streamingText && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-6 p-6 bg-slate-900/50 rounded-xl border border-slate-700/50"
                >
                  <div className="flex items-center gap-2 mb-4 text-indigo-400">
                    <motion.div
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    >
                      <Sparkles className="w-4 h-4" />
                    </motion.div>
                    <span className="text-sm font-medium">AI 正在生成侧写报告...</span>
                  </div>
                  <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
                    {streamingText}
                    <motion.span
                      animate={{ opacity: [1, 0] }}
                      transition={{ duration: 0.8, repeat: Infinity }}
                      className="inline-block w-2 h-4 bg-indigo-400 ml-1"
                    />
                  </div>
                </motion.div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="result"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-6"
            >
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2 text-slate-400 text-sm">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <span>基于 AI 深度分析生成</span>
                </div>
                <motion.button
                  onClick={handleReset}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-4 py-2 bg-slate-700/50 hover:bg-slate-700 text-slate-300 rounded-lg flex items-center gap-2 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  重新分析
                </motion.button>
              </div>

              {result.sections.length > 0 ? (
                result.sections.map((section, index) => (
                  <SectionCard
                    key={index}
                    title={section.title}
                    icon={getSectionIcon(section.title)}
                    delay={index * 0.1}
                  >
                    <StreamingText text={section.content} delay={index * 0.1} />
                  </SectionCard>
                ))
              ) : (
                <SectionCard
                  title="侧写分析报告"
                  icon={<Eye className="w-5 h-5 text-white" />}
                  delay={0}
                >
                  <StreamingText text={result.rawText} delay={0} />
                </SectionCard>
              )}

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="bg-gradient-to-r from-indigo-600/20 via-purple-600/20 to-pink-600/20 border border-indigo-500/30 rounded-2xl p-6 text-center"
              >
                <p className="text-slate-400 text-sm">
                  情绪窗口期的极限输出
                </p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default App;
