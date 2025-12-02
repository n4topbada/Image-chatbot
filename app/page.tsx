'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { cn } from '@/lib/utils'
import chatbotConfig from '@/config/chatbot-config.json'

// Types
interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  imageUrl?: string
  timestamp: number
}

interface Thread {
  id: string
  name: string
  messages: Message[]
  lastImageUrl?: string
}

interface ModelConfig {
  temperature: number
  topK: number
  topP: number
  aspectRatio: string
  imageSize: string
}

type ModelType = 'pro' | 'nanobanana'

// Config에서 기본값 가져오기
const DEFAULT_CONFIGS: Record<ModelType, ModelConfig> = {
  pro: {
    temperature: chatbotConfig.generation.temperature,
    topK: chatbotConfig.generation.topK,
    topP: chatbotConfig.generation.topP,
    aspectRatio: chatbotConfig.generation.aspectRatio,
    imageSize: chatbotConfig.models.pro.imageSize,
  },
  nanobanana: {
    temperature: chatbotConfig.generation.temperature,
    topK: chatbotConfig.generation.topK,
    topP: chatbotConfig.generation.topP,
    aspectRatio: chatbotConfig.generation.aspectRatio,
    imageSize: chatbotConfig.models.nanobanana.imageSize,
  },
}

export default function Home() {
  // State
  const [modelType, setModelType] = useState<ModelType>(chatbotConfig.defaultModel as ModelType)
  const [configs, setConfigs] = useState<Record<ModelType, ModelConfig>>(DEFAULT_CONFIGS)
  const [threads, setThreads] = useState<Thread[]>([
    { id: '1', name: `${chatbotConfig.threads.defaultThreadName} 1`, messages: [] },
  ])
  const [activeThreadId, setActiveThreadId] = useState('1')
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showConfig, setShowConfig] = useState(false)
  const [showSidebar, setShowSidebar] = useState(false)
  const [previewImage, setPreviewImage] = useState<string | null>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Get active thread
  const activeThread = threads.find(t => t.id === activeThreadId) || threads[0]

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeThread?.messages])

  // Create new thread
  const createThread = () => {
    if (threads.length >= chatbotConfig.threads.maxThreads) {
      alert(`최대 ${chatbotConfig.threads.maxThreads}개의 쓰레드만 생성할 수 있습니다.`)
      return
    }
    const newThread: Thread = {
      id: Date.now().toString(),
      name: `${chatbotConfig.threads.defaultThreadName} ${threads.length + 1}`,
      messages: [],
    }
    setThreads([...threads, newThread])
    setActiveThreadId(newThread.id)
  }

  // Delete thread
  const deleteThread = (threadId: string) => {
    if (threads.length === 1) {
      alert('최소 1개의 쓰레드는 유지해야 합니다.')
      return
    }
    const newThreads = threads.filter(t => t.id !== threadId)
    setThreads(newThreads)
    if (activeThreadId === threadId) {
      setActiveThreadId(newThreads[0].id)
    }
  }

  // Update config
  const updateConfig = (key: keyof ModelConfig, value: string | number) => {
    setConfigs(prev => ({
      ...prev,
      [modelType]: {
        ...prev[modelType],
        [key]: value,
      },
    }))
  }

  // Select thread
  const selectThread = (threadId: string) => {
    setActiveThreadId(threadId)
    setShowSidebar(false)
  }

  // Generate image
  const generateImage = useCallback(async () => {
    if (!input.trim() || isLoading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: Date.now(),
    }

    setThreads(prev =>
      prev.map(t =>
        t.id === activeThreadId
          ? { ...t, messages: [...t.messages, userMessage] }
          : t
      )
    )
    setInput('')
    setIsLoading(true)

    try {
      const config = configs[modelType]
      const lastImage = activeThread.lastImageUrl

      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: input.trim(),
          modelType,
          config,
          previousImageBase64: lastImage || null,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || '이미지 생성 실패')
      }

      const data = await response.json()

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: '이미지가 생성되었습니다.',
        imageUrl: data.imageUrl,
        timestamp: Date.now(),
      }

      setThreads(prev =>
        prev.map(t =>
          t.id === activeThreadId
            ? {
                ...t,
                messages: [...t.messages, assistantMessage],
                lastImageUrl: data.imageUrl,
              }
            : t
        )
      )
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `오류: ${error instanceof Error ? error.message : '알 수 없는 오류'}`,
        timestamp: Date.now(),
      }

      setThreads(prev =>
        prev.map(t =>
          t.id === activeThreadId
            ? { ...t, messages: [...t.messages, errorMessage] }
            : t
        )
      )
    } finally {
      setIsLoading(false)
    }
  }, [input, isLoading, modelType, configs, activeThread, activeThreadId])

  // Handle key press
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      generateImage()
    }
  }

  const currentModelConfig = chatbotConfig.models[modelType]

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="flex items-center justify-between px-3 md:px-4 py-3 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowSidebar(!showSidebar)}
            className="md:hidden p-2 hover:bg-gray-700 rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <h1 className="text-lg md:text-xl font-bold text-yellow-400">{chatbotConfig.ui.title}</h1>
        </div>
        <div className="flex items-center gap-2 md:gap-4">
          <button
            onClick={() => setShowConfig(!showConfig)}
            className="p-2 md:px-3 md:py-1.5 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition-colors"
          >
            <span className="hidden md:inline">설정</span>
            <svg className="w-5 h-5 md:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Mobile Sidebar Overlay */}
        {showSidebar && (
          <div
            className="fixed inset-0 bg-black/50 z-40 md:hidden"
            onClick={() => setShowSidebar(false)}
          />
        )}

        {/* Thread Sidebar */}
        <aside
          className={cn(
            'fixed md:relative inset-y-0 left-0 z-50 md:z-auto w-64 md:w-56 bg-gray-800 border-r border-gray-700 flex flex-col transform transition-transform duration-300 ease-in-out md:transform-none',
            showSidebar ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          )}
          style={{ top: '57px' }}
        >
          <div className="p-3 border-b border-gray-700">
            <button
              onClick={createThread}
              disabled={threads.length >= chatbotConfig.threads.maxThreads}
              className="w-full px-3 py-2 bg-yellow-600 hover:bg-yellow-500 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors"
            >
              + 새 쓰레드 ({threads.length}/{chatbotConfig.threads.maxThreads})
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {threads.map((thread) => (
              <div
                key={thread.id}
                className={cn(
                  'flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors',
                  activeThreadId === thread.id
                    ? 'bg-yellow-600'
                    : 'bg-gray-700 hover:bg-gray-600'
                )}
                onClick={() => selectThread(thread.id)}
              >
                <span className="text-sm truncate">{thread.name}</span>
                {threads.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteThread(thread.id)
                    }}
                    className="ml-2 text-gray-400 hover:text-red-400 transition-colors"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        </aside>

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Config Panel */}
          {showConfig && (
            <div className="p-3 md:p-4 bg-gray-800 border-b border-gray-700">
              <h3 className="text-sm font-medium mb-3 text-gray-300">
                {currentModelConfig.displayName} 설정
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 md:gap-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Temperature</label>
                  <input
                    type="number"
                    min="0"
                    max="2"
                    step="0.1"
                    value={configs[modelType].temperature}
                    onChange={(e) => updateConfig('temperature', parseFloat(e.target.value))}
                    className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Top K</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={configs[modelType].topK}
                    onChange={(e) => updateConfig('topK', parseInt(e.target.value))}
                    className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Top P</label>
                  <input
                    type="number"
                    min="0"
                    max="1"
                    step="0.05"
                    value={configs[modelType].topP}
                    onChange={(e) => updateConfig('topP', parseFloat(e.target.value))}
                    className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Aspect Ratio</label>
                  <select
                    value={configs[modelType].aspectRatio}
                    onChange={(e) => updateConfig('aspectRatio', e.target.value)}
                    className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-sm"
                  >
                    {chatbotConfig.aspectRatioOptions.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Image Size</label>
                  <select
                    value={configs[modelType].imageSize}
                    onChange={(e) => updateConfig('imageSize', e.target.value)}
                    className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-sm"
                  >
                    {chatbotConfig.imageSizeOptions.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-4">
            {activeThread.messages.length === 0 && (
              <div className="flex items-center justify-center h-full text-gray-500">
                <div className="text-center px-4">
                  <p className="text-base md:text-lg mb-2">{chatbotConfig.ui.emptyStateTitle}</p>
                  <p className="text-xs md:text-sm">{chatbotConfig.ui.emptyStateDescription}</p>
                </div>
              </div>
            )}
            {activeThread.messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  'flex',
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                )}
              >
                <div
                  className={cn(
                    'max-w-[85%] md:max-w-[60%] rounded-2xl px-3 md:px-4 py-2 md:py-3',
                    message.role === 'user'
                      ? 'bg-yellow-600 text-white'
                      : 'bg-gray-700 text-gray-100'
                  )}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  {message.imageUrl && (
                    <div className="mt-2 md:mt-3">
                      <img
                        src={message.imageUrl}
                        alt="Generated"
                        className="rounded-lg cursor-pointer hover:opacity-90 transition-opacity max-w-full"
                        onClick={() => setPreviewImage(message.imageUrl!)}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-gray-700 rounded-2xl px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce" />
                    <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce [animation-delay:0.1s]" />
                    <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-3 md:p-4 bg-gray-800 border-t border-gray-700">
            <div className="flex gap-2 md:gap-3 items-end">
              {/* Model Swap Button */}
              <button
                onClick={() => setModelType(modelType === 'pro' ? 'nanobanana' : 'pro')}
                className={cn(
                  'flex-shrink-0 px-3 py-2 md:py-3 rounded-xl font-medium text-xs md:text-sm transition-all border-2',
                  modelType === 'pro'
                    ? 'bg-purple-600 border-purple-500 hover:bg-purple-500'
                    : 'bg-green-600 border-green-500 hover:bg-green-500'
                )}
                title={currentModelConfig.description}
              >
                <span className="hidden md:inline">{modelType === 'pro' ? 'Pro' : 'Nano'}</span>
                <span className="md:hidden">{modelType === 'pro' ? 'P' : 'N'}</span>
              </button>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder={chatbotConfig.ui.placeholder}
                rows={2}
                className="flex-1 px-3 md:px-4 py-2 md:py-3 bg-gray-700 border border-gray-600 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-yellow-500 placeholder-gray-400"
              />
              <button
                onClick={generateImage}
                disabled={!input.trim() || isLoading}
                className="flex-shrink-0 px-4 md:px-6 py-2 md:py-3 bg-yellow-600 hover:bg-yellow-500 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-xl font-medium text-sm md:text-base transition-colors whitespace-nowrap"
              >
                {isLoading ? '...' : '생성'}
              </button>
            </div>
          </div>
        </main>
      </div>

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 p-2 md:p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-full max-h-full flex flex-col items-center">
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-8 right-0 md:-top-10 text-white text-xl md:text-2xl hover:text-gray-300 transition-colors z-10"
            >
              ✕
            </button>
            <img
              src={previewImage}
              alt="Preview"
              className="max-w-full max-h-[85vh] md:max-h-[90vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  )
}
