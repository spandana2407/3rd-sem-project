import { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, Clock, Lightbulb, Search } from 'lucide-react';
import { LITERACY_ARTICLES, type LiteracyArticle } from '../data/literacyArticles';

const TOPICS = ['All', 'Foundations', 'Budgeting', 'Savings', 'Banking', 'Protection', 'Borrowing', 'Growth', 'Security'];

export function LiteracyView() {
  const [selectedTopic, setSelectedTopic] = useState('All');
  const [search, setSearch] = useState('');
  const [activeArticle, setActiveArticle] = useState<LiteracyArticle | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return LITERACY_ARTICLES.filter((art) => {
      if (selectedTopic !== 'All' && art.topic !== selectedTopic) return false;
      if (q) {
        const hay = `${art.title} ${art.summary} ${art.topic}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedTopic, search]);

  if (activeArticle) {
    const hasImage = activeArticle.image && !failedImages[activeArticle.id];
    return (
      <article className="max-w-3xl mx-auto space-y-6 animate-fade-in">
        <button
          type="button"
          onClick={() => setActiveArticle(null)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-navy-800 dark:text-emerald-400 hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to All Guides
        </button>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {hasImage ? (
            <div className="h-56 sm:h-72 w-full bg-navy-900 overflow-hidden">
              <img
                src={activeArticle.image}
                alt={activeArticle.title}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [activeArticle.id]: true }))
                }
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="h-28 bg-gradient-to-r from-navy-900 via-navy-800 to-emerald-900 flex items-end px-8 pb-5">
              <span className="text-sm font-semibold text-emerald-300 font-mono tabular-nums">
                Guide {activeArticle.number}
              </span>
            </div>
          )}

          <div className="p-6 sm:p-8 space-y-8">
            <header>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-3">
                <span>Guide {activeArticle.number}</span>
                <span aria-hidden="true">·</span>
                <span>{activeArticle.topic}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {activeArticle.readMinutes} min read
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                {activeArticle.title}
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
                {activeArticle.summary}
              </p>
            </header>

            <section className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 p-5">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Key Takeaways
              </h2>
              <ul className="space-y-2.5">
                {activeArticle.keyTakeaways.map((point, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>

            <div className="space-y-6">
              {activeArticle.sections.map((sec, idx) => (
                <section key={idx} className="space-y-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {sec.heading}
                  </h2>
                  <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                    {sec.body}
                  </p>
                </section>
              ))}
            </div>

            <section className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 space-y-2">
              <h2 className="text-sm font-bold text-emerald-900 dark:text-emerald-300">
                Simple Example: {activeArticle.example.title}
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong>Scenario:</strong> {activeArticle.example.scenario}
              </p>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                <strong>Result:</strong> {activeArticle.example.outcome}
              </p>
            </section>

            <section className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 mb-3">
                <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Practical Tips to Apply Today
                </h2>
              </div>
              <ol className="space-y-2.5 list-decimal list-inside text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeArticle.tips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Financial Literacy Hub
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Nine beginner-friendly guides with real examples and everyday money habits.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guides..."
            aria-label="Search literacy guides"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
        </div>
      </div>

      {/* Topic Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TOPICS.map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => setSelectedTopic(topic)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedTopic === topic
                ? 'bg-navy-900 text-white dark:bg-emerald-600'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {topic}
          </button>
        ))}
      </div>

      {/* Articles Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No guides match your filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedTopic('All');
              setSearch('');
            }}
            className="mt-4 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Show All Guides
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((article) => {
            const hasImage = article.image && !failedImages[article.id];
            return (
              <button
                key={article.id}
                type="button"
                onClick={() => setActiveArticle(article)}
                className="group text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-navy-700 dark:hover:border-emerald-600 overflow-hidden transition-colors cursor-pointer flex flex-col"
              >
                {hasImage ? (
                  <div className="h-44 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={article.image}
                      alt={article.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [article.id]: true }))
                      }
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                ) : (
                  <div className="h-28 w-full bg-gradient-to-br from-navy-900 to-navy-800 dark:from-slate-800 dark:to-navy-900 p-5 flex items-end justify-between">
                    <span className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
                      {article.number}
                    </span>
                    <BookOpen className="w-5 h-5 text-slate-400" />
                  </div>
                )}

                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                    {article.topic}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {article.readMinutes} min read
                  </p>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-navy-800 dark:group-hover:text-emerald-400 transition-colors">
                    {article.title}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed flex-1">
                    {article.summary}
                  </p>
                  <span className="inline-block text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-4">
                    Read Guide →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
