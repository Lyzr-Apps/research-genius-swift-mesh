'use client'

import { useState, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Loader2, Search, ChevronDown, ChevronUp, Bookmark, BookmarkCheck, FileDown, XCircle, RefreshCw, Menu, X as CloseIcon } from 'lucide-react'

// Agent IDs
const AGENT_IDS = {
  ORCHESTRATOR: '6986f165f5a1ea08fb05f68f',
  DISCOVERY: '6986f116909c57be26680df4',
  SUMMARIZATION: '6986f12c66daebcd26150e09',
  INSIGHT_EXTRACTION: '6986f13ce31e7bbb7ef45a40',
  ARTICLE_RECOMMENDER: '6986f14f6124778c193013ff',
}

// TypeScript interfaces based on actual test responses
interface DiscoveredPaper {
  title: string
  authors: string
  publication_date: string
  source: string
  relevance_score: string
}

interface PaperSummary {
  paper_title: string
  methodology: string
  key_findings: string[]
  conclusions: string
  limitations: string
}

interface TopicCluster {
  cluster_name: string
  papers: string[]
  main_theme: string
}

interface InsightData {
  key_insights: string[]
  patterns_identified: string[]
  topic_clusters: TopicCluster[]
  emerging_trends: string[]
  research_gaps: string[]
}

interface RecommendedPaper {
  title: string
  authors: string
  relevance_reason: string
  topic_cluster: string
  priority: string
}

interface ResearchHistory {
  id: string
  query: string
  timestamp: string
  researchType: string
}

interface BookmarkedInsight {
  id: string
  text: string
  source: string
  timestamp: string
}

export default function Home() {
  // State management
  const [viewMode, setViewMode] = useState<'dashboard' | 'results'>('dashboard')
  const [searchQuery, setSearchQuery] = useState('')
  const [refineQuery, setRefineQuery] = useState('')
  const [researchType, setResearchType] = useState<'academic' | 'market' | 'both'>('both')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Research results state
  const [discoveredPapers, setDiscoveredPapers] = useState<DiscoveredPaper[]>([])
  const [paperSummaries, setPaperSummaries] = useState<PaperSummary[]>([])
  const [insights, setInsights] = useState<InsightData | null>(null)
  const [recommendations, setRecommendations] = useState<RecommendedPaper[]>([])
  const [orchestratorResponse, setOrchestratorResponse] = useState<string>('')

  // UI state
  const [expandedSummaries, setExpandedSummaries] = useState<Set<number>>(new Set())
  const [bookmarkedInsights, setBookmarkedInsights] = useState<BookmarkedInsight[]>([])
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null)
  const [researchHistory, setResearchHistory] = useState<ResearchHistory[]>([])

  // Load from localStorage
  useEffect(() => {
    const savedHistory = localStorage.getItem('researchHistory')
    const savedBookmarks = localStorage.getItem('bookmarkedInsights')
    if (savedHistory) setResearchHistory(JSON.parse(savedHistory))
    if (savedBookmarks) setBookmarkedInsights(JSON.parse(savedBookmarks))
  }, [])

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem('researchHistory', JSON.stringify(researchHistory))
  }, [researchHistory])

  useEffect(() => {
    localStorage.setItem('bookmarkedInsights', JSON.stringify(bookmarkedInsights))
  }, [bookmarkedInsights])

  // Toggle summary expansion
  const toggleSummary = (index: number) => {
    const newExpanded = new Set(expandedSummaries)
    if (newExpanded.has(index)) {
      newExpanded.delete(index)
    } else {
      newExpanded.add(index)
    }
    setExpandedSummaries(newExpanded)
  }

  // Toggle bookmark
  const toggleBookmark = (insight: string, source: string) => {
    const existingIndex = bookmarkedInsights.findIndex(b => b.text === insight)
    if (existingIndex >= 0) {
      setBookmarkedInsights(bookmarkedInsights.filter((_, i) => i !== existingIndex))
    } else {
      setBookmarkedInsights([
        ...bookmarkedInsights,
        {
          id: Date.now().toString(),
          text: insight,
          source,
          timestamp: new Date().toISOString(),
        },
      ])
    }
  }

  const isBookmarked = (insight: string) => {
    return bookmarkedInsights.some(b => b.text === insight)
  }

  // Start research
  const handleStartResearch = async () => {
    if (!searchQuery.trim()) return

    setLoading(true)
    setError(null)
    setViewMode('results')

    // Add to history
    const newHistoryItem: ResearchHistory = {
      id: Date.now().toString(),
      query: searchQuery,
      timestamp: new Date().toISOString(),
      researchType,
    }
    setResearchHistory([newHistoryItem, ...researchHistory])

    try {
      // Call Research Orchestrator (main coordinator)
      const orchestratorResult = await callAIAgent(searchQuery, AGENT_IDS.ORCHESTRATOR)

      if (orchestratorResult.success) {
        // Orchestrator returns natural language report
        if (orchestratorResult.raw_response) {
          setOrchestratorResponse(orchestratorResult.raw_response)
        }
      }

      // Call individual agents to get structured data
      // Discovery Agent
      const discoveryResult = await callAIAgent(searchQuery, AGENT_IDS.DISCOVERY)
      if (discoveryResult.success && discoveryResult.response.result?.papers_found) {
        setDiscoveredPapers(discoveryResult.response.result.papers_found)
      }

      // Summarization Agent
      const summaryResult = await callAIAgent(`Summarize research on ${searchQuery}`, AGENT_IDS.SUMMARIZATION)
      if (summaryResult.success && summaryResult.response.result?.paper_summaries) {
        setPaperSummaries(summaryResult.response.result.paper_summaries)
      }

      // Insight Extraction Agent
      const insightResult = await callAIAgent(`Extract insights from ${searchQuery}`, AGENT_IDS.INSIGHT_EXTRACTION)
      if (insightResult.success && insightResult.response.result) {
        setInsights(insightResult.response.result as InsightData)
      }

      // Article Recommender Agent
      const recommendResult = await callAIAgent(`Recommend articles related to ${searchQuery}`, AGENT_IDS.ARTICLE_RECOMMENDER)
      if (recommendResult.success && recommendResult.response.result?.recommended_papers) {
        setRecommendations(recommendResult.response.result.recommended_papers)
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Research failed')
    } finally {
      setLoading(false)
    }
  }

  // Refine query
  const handleRefineQuery = async () => {
    if (!refineQuery.trim()) return
    setSearchQuery(refineQuery)
    await handleStartResearch()
  }

  // Export report
  const handleExport = () => {
    const reportContent = `# Research Report: ${searchQuery}

## Generated: ${new Date().toLocaleString()}

## Orchestrator Summary
${orchestratorResponse}

## Discovered Papers (${discoveredPapers.length})
${discoveredPapers.map(p => `
### ${p.title}
- Authors: ${p.authors}
- Source: ${p.source}
- Published: ${p.publication_date}
- Relevance: ${p.relevance_score}
`).join('\n')}

## Paper Summaries (${paperSummaries.length})
${paperSummaries.map(s => `
### ${s.paper_title}

**Methodology:** ${s.methodology}

**Key Findings:**
${s.key_findings.map(f => `- ${f}`).join('\n')}

**Conclusions:** ${s.conclusions}

**Limitations:** ${s.limitations}
`).join('\n')}

## Insights
${insights ? `
**Key Insights:**
${insights.key_insights.map(i => `- ${i}`).join('\n')}

**Patterns Identified:**
${insights.patterns_identified.map(p => `- ${p}`).join('\n')}

**Topic Clusters:**
${insights.topic_clusters.map(tc => `
- **${tc.cluster_name}**: ${tc.main_theme}
  - Papers: ${tc.papers.join(', ')}
`).join('\n')}

**Emerging Trends:**
${insights.emerging_trends.map(t => `- ${t}`).join('\n')}

**Research Gaps:**
${insights.research_gaps.map(g => `- ${g}`).join('\n')}
` : 'No insights available'}

## Recommended Articles (${recommendations.length})
${recommendations.map(r => `
### ${r.title}
- Authors: ${r.authors}
- Topic: ${r.topic_cluster}
- Priority: ${r.priority}
- Relevance: ${r.relevance_reason}
`).join('\n')}
`

    const blob = new Blob([reportContent], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `research-report-${Date.now()}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Filter by topic
  const getFilteredData = () => {
    if (!selectedTopic) return { summaries: paperSummaries, recommendations }

    const filteredSummaries = paperSummaries.filter(s =>
      s.paper_title.toLowerCase().includes(selectedTopic.toLowerCase())
    )
    const filteredRecommendations = recommendations.filter(r =>
      r.topic_cluster.toLowerCase().includes(selectedTopic.toLowerCase())
    )

    return { summaries: filteredSummaries, recommendations: filteredRecommendations }
  }

  const filtered = getFilteredData()

  // Dashboard View
  const renderDashboard = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      <div className="w-full max-w-3xl space-y-8">
        <div className="text-center space-y-4">
          <h1 className="text-5xl font-bold text-white">Research Assistant</h1>
          <p className="text-gray-400 text-lg">Powered by AI-driven research agents</p>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-6 w-6" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleStartResearch()}
            placeholder="Enter your research topic or question..."
            className="pl-12 h-16 text-lg bg-gray-800 border-gray-700 text-white placeholder:text-gray-500"
          />
        </div>

        {/* Research Type Filter */}
        <div className="flex justify-center gap-3">
          <Button
            onClick={() => setResearchType('academic')}
            variant={researchType === 'academic' ? 'default' : 'outline'}
            className={researchType === 'academic' ? 'bg-blue-600 hover:bg-blue-700' : 'border-gray-700 text-gray-300 hover:bg-gray-800'}
          >
            Academic
          </Button>
          <Button
            onClick={() => setResearchType('market')}
            variant={researchType === 'market' ? 'default' : 'outline'}
            className={researchType === 'market' ? 'bg-blue-600 hover:bg-blue-700' : 'border-gray-700 text-gray-300 hover:bg-gray-800'}
          >
            Market Analysis
          </Button>
          <Button
            onClick={() => setResearchType('both')}
            variant={researchType === 'both' ? 'default' : 'outline'}
            className={researchType === 'both' ? 'bg-blue-600 hover:bg-blue-700' : 'border-gray-700 text-gray-300 hover:bg-gray-800'}
          >
            Both
          </Button>
        </div>

        {/* Start Research Button */}
        <div className="flex justify-center">
          <Button
            onClick={handleStartResearch}
            disabled={!searchQuery.trim() || loading}
            className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-6 text-lg h-auto"
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin mr-2 h-5 w-5" />
                Researching...
              </>
            ) : (
              <>
                <Search className="mr-2 h-5 w-5" />
                Start Research
              </>
            )}
          </Button>
        </div>

        {/* Recent Research Cards */}
        {researchHistory.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-white">Recent Research</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {researchHistory.slice(0, 4).map((item) => (
                <Card
                  key={item.id}
                  className="bg-gray-800 border-gray-700 hover:bg-gray-750 cursor-pointer transition-colors"
                  onClick={() => {
                    setSearchQuery(item.query)
                    setResearchType(item.researchType as any)
                  }}
                >
                  <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base">{item.query}</CardTitle>
                    <CardDescription className="text-gray-400 text-sm">
                      {new Date(item.timestamp).toLocaleDateString()} • {item.researchType}
                    </CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )

  // Results View
  const renderResults = () => (
    <div className="flex-1 overflow-hidden flex flex-col">
      {/* Results Header */}
      <div className="bg-gray-800 border-b border-gray-700 p-4">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                onClick={() => setViewMode('dashboard')}
                variant="outline"
                className="border-gray-700 text-gray-300 hover:bg-gray-700"
              >
                <Search className="mr-2 h-4 w-4" />
                New Search
              </Button>
              <h1 className="text-xl font-semibold text-white">{searchQuery}</h1>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleExport}
                variant="outline"
                className="border-gray-700 text-gray-300 hover:bg-gray-700"
              >
                <FileDown className="mr-2 h-4 w-4" />
                Export Report
              </Button>
            </div>
          </div>

          {/* Refine Query */}
          <div className="flex gap-2">
            <Input
              value={refineQuery}
              onChange={(e) => setRefineQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleRefineQuery()}
              placeholder="Refine your search..."
              className="bg-gray-900 border-gray-700 text-white placeholder:text-gray-500"
            />
            <Button
              onClick={handleRefineQuery}
              disabled={!refineQuery.trim() || loading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {loading ? <Loader2 className="animate-spin h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
            </Button>
          </div>

          {/* Topic Filter */}
          {insights?.topic_clusters && insights.topic_clusters.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <span className="text-gray-400 text-sm py-1">Filter by topic:</span>
              <Button
                onClick={() => setSelectedTopic(null)}
                variant={selectedTopic === null ? 'default' : 'outline'}
                size="sm"
                className={selectedTopic === null ? 'bg-blue-600 h-7 text-xs' : 'border-gray-700 text-gray-400 h-7 text-xs'}
              >
                All
              </Button>
              {insights.topic_clusters.map((cluster) => (
                <Button
                  key={cluster.cluster_name}
                  onClick={() => setSelectedTopic(cluster.cluster_name)}
                  variant={selectedTopic === cluster.cluster_name ? 'default' : 'outline'}
                  size="sm"
                  className={selectedTopic === cluster.cluster_name ? 'bg-blue-600 h-7 text-xs' : 'border-gray-700 text-gray-400 h-7 text-xs'}
                >
                  {cluster.cluster_name}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-900/20 border border-red-800 p-4 m-4 rounded-lg">
          <div className="flex items-center gap-2 text-red-400">
            <XCircle className="h-5 w-5" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <Loader2 className="animate-spin h-12 w-12 text-blue-500 mx-auto" />
            <p className="text-gray-400">Analyzing research...</p>
          </div>
        </div>
      )}

      {/* Three Column Layout */}
      {!loading && (
        <div className="flex-1 overflow-hidden">
          <div className="h-full grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 max-w-7xl mx-auto">
            {/* Left: Paper Summaries */}
            <div className="overflow-y-auto space-y-4">
              <h2 className="text-lg font-semibold text-white sticky top-0 bg-gray-900 pb-2 z-10">
                Paper Summaries ({filtered.summaries.length})
              </h2>
              {filtered.summaries.length === 0 ? (
                <p className="text-gray-500 text-sm">No summaries available</p>
              ) : (
                filtered.summaries.map((summary, index) => (
                  <Card key={index} className="bg-gray-800 border-gray-700">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-white text-base">{summary.paper_title}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <p className="text-gray-400 text-sm line-clamp-2">
                          {summary.methodology}
                        </p>
                      </div>

                      {expandedSummaries.has(index) && (
                        <div className="space-y-3 text-sm">
                          <div>
                            <h4 className="font-semibold text-white mb-1">Key Findings:</h4>
                            <ul className="list-disc list-inside space-y-1 text-gray-400">
                              {summary.key_findings.map((finding, i) => (
                                <li key={i}>{finding}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <h4 className="font-semibold text-white mb-1">Conclusions:</h4>
                            <p className="text-gray-400">{summary.conclusions}</p>
                          </div>
                          <div>
                            <h4 className="font-semibold text-white mb-1">Limitations:</h4>
                            <p className="text-gray-400">{summary.limitations}</p>
                          </div>
                        </div>
                      )}

                      <Button
                        onClick={() => toggleSummary(index)}
                        variant="ghost"
                        size="sm"
                        className="w-full text-blue-400 hover:text-blue-300 hover:bg-gray-700"
                      >
                        {expandedSummaries.has(index) ? (
                          <>
                            <ChevronUp className="mr-2 h-4 w-4" />
                            Show Less
                          </>
                        ) : (
                          <>
                            <ChevronDown className="mr-2 h-4 w-4" />
                            Expand
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>

            {/* Center: Insights by Topic */}
            <div className="overflow-y-auto space-y-4">
              <h2 className="text-lg font-semibold text-white sticky top-0 bg-gray-900 pb-2 z-10">
                Insights by Topic
              </h2>

              {insights ? (
                <div className="space-y-4">
                  {/* Key Insights */}
                  {insights.key_insights.length > 0 && (
                    <Card className="bg-gray-800 border-gray-700">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-white text-sm">Key Insights</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {insights.key_insights.map((insight, i) => (
                          <div key={i} className="flex items-start gap-2 p-2 bg-gray-900 rounded-lg">
                            <span className="text-gray-300 text-sm flex-1">{insight}</span>
                            <button
                              onClick={() => toggleBookmark(insight, 'Key Insight')}
                              className="text-gray-400 hover:text-blue-400 transition-colors"
                            >
                              {isBookmarked(insight) ? (
                                <BookmarkCheck className="h-4 w-4 text-blue-400" />
                              ) : (
                                <Bookmark className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  )}

                  {/* Topic Clusters */}
                  {insights.topic_clusters.map((cluster, i) => (
                    <Card key={i} className="bg-gray-800 border-gray-700">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-white text-sm">{cluster.cluster_name}</CardTitle>
                        <CardDescription className="text-gray-400 text-xs">
                          {cluster.papers.length} related papers
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <div className="p-2 bg-gray-900 rounded-lg">
                          <p className="text-gray-300 text-sm">{cluster.main_theme}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}

                  {/* Emerging Trends */}
                  {insights.emerging_trends.length > 0 && (
                    <Card className="bg-gray-800 border-gray-700">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-white text-sm">Emerging Trends</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {insights.emerging_trends.map((trend, i) => (
                          <div key={i} className="p-2 bg-blue-900/20 border border-blue-800/30 rounded-lg">
                            <span className="text-blue-300 text-sm">{trend}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  )}

                  {/* Research Gaps */}
                  {insights.research_gaps.length > 0 && (
                    <Card className="bg-gray-800 border-gray-700">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-white text-sm">Research Gaps</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {insights.research_gaps.map((gap, i) => (
                          <div key={i} className="p-2 bg-orange-900/20 border border-orange-800/30 rounded-lg">
                            <span className="text-orange-300 text-sm">{gap}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  )}
                </div>
              ) : (
                <p className="text-gray-500 text-sm">No insights available</p>
              )}
            </div>

            {/* Right: Suggested Articles */}
            <div className="overflow-y-auto space-y-4">
              <h2 className="text-lg font-semibold text-white sticky top-0 bg-gray-900 pb-2 z-10">
                Suggested Articles ({filtered.recommendations.length})
              </h2>
              {filtered.recommendations.length === 0 ? (
                <p className="text-gray-500 text-sm">No recommendations available</p>
              ) : (
                filtered.recommendations.map((rec, index) => (
                  <Card key={index} className="bg-gray-800 border-gray-700">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-white text-sm flex-1">{rec.title}</CardTitle>
                        <span
                          className={`px-2 py-1 rounded text-xs font-semibold ${
                            rec.priority === 'high'
                              ? 'bg-green-900/30 text-green-400 border border-green-800/30'
                              : rec.priority === 'medium'
                              ? 'bg-yellow-900/30 text-yellow-400 border border-yellow-800/30'
                              : 'bg-gray-700 text-gray-400'
                          }`}
                        >
                          {rec.priority}
                        </span>
                      </div>
                      <CardDescription className="text-gray-400 text-xs">
                        {rec.authors}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="text-xs text-gray-300 bg-gray-900 p-2 rounded">
                        {rec.relevance_reason}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500">Topic:</span>
                        <span className="text-xs text-blue-400 bg-blue-900/20 px-2 py-1 rounded">
                          {rec.topic_cluster}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-900 flex">
      {/* Sidebar */}
      <div
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 fixed lg:relative z-30 w-80 bg-gray-800 border-r border-gray-700 h-screen overflow-y-auto transition-transform duration-300`}
      >
        <div className="p-4 border-b border-gray-700 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Collections</h2>
          <Button
            onClick={() => setSidebarOpen(false)}
            variant="ghost"
            size="sm"
            className="lg:hidden text-gray-400 hover:text-white"
          >
            <CloseIcon className="h-4 w-4" />
          </Button>
        </div>

        {/* Bookmarked Insights */}
        <div className="p-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">
            Saved Insights ({bookmarkedInsights.length})
          </h3>
          {bookmarkedInsights.length === 0 ? (
            <p className="text-gray-500 text-sm">No saved insights yet</p>
          ) : (
            <div className="space-y-2">
              {bookmarkedInsights.map((bookmark) => (
                <Card key={bookmark.id} className="bg-gray-900 border-gray-700">
                  <CardContent className="p-3 space-y-2">
                    <p className="text-gray-300 text-sm">{bookmark.text}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">{bookmark.source}</span>
                      <button
                        onClick={() => toggleBookmark(bookmark.text, bookmark.source)}
                        className="text-blue-400 hover:text-blue-300"
                      >
                        <BookmarkCheck className="h-4 w-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Research History */}
        <div className="p-4 space-y-3 border-t border-gray-700">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">
            Recent Research ({researchHistory.length})
          </h3>
          {researchHistory.length === 0 ? (
            <p className="text-gray-500 text-sm">No research history yet</p>
          ) : (
            <div className="space-y-2">
              {researchHistory.slice(0, 10).map((item) => (
                <Card
                  key={item.id}
                  className="bg-gray-900 border-gray-700 hover:bg-gray-800 cursor-pointer transition-colors"
                  onClick={() => {
                    setSearchQuery(item.query)
                    setResearchType(item.researchType as any)
                    setViewMode('dashboard')
                  }}
                >
                  <CardContent className="p-3">
                    <p className="text-gray-300 text-sm font-medium line-clamp-2">{item.query}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(item.timestamp).toLocaleDateString()}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Sidebar Toggle */}
      <Button
        onClick={() => setSidebarOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-20 bg-gray-800 hover:bg-gray-700"
        size="sm"
      >
        <Menu className="h-4 w-4" />
      </Button>

      {/* Main Content */}
      {viewMode === 'dashboard' ? renderDashboard() : renderResults()}
    </div>
  )
}
