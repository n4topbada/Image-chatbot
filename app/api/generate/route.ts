import { NextRequest, NextResponse } from 'next/server'
import {
  GoogleGenAI,
  HarmBlockThreshold,
  HarmCategory,
} from '@google/genai'
import chatbotConfig from '@/config/chatbot-config.json'

interface GenerateRequest {
  prompt: string
  modelType: 'pro' | 'nanobanana'
  config: {
    temperature: number
    topK: number
    topP: number
    aspectRatio: string
    imageSize: string
  }
  previousImageBase64: string | null
}

// API 키 가져오기
const getApiKey = () => {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY
  if (!apiKey) {
    throw new Error('GOOGLE_GENERATIVE_AI_API_KEY 환경변수가 설정되지 않았습니다')
  }
  return apiKey
}

// Gemini 인스턴스 생성
const getGeminiInstance = () => {
  return new GoogleGenAI({
    apiKey: getApiKey(),
  })
}

export async function POST(request: NextRequest) {
  try {
    const body: GenerateRequest = await request.json()
    const { prompt, modelType, config, previousImageBase64 } = body

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json(
        { error: '프롬프트가 필요합니다' },
        { status: 400 }
      )
    }

    // Config에서 모델명 가져오기
    const modelConfig = chatbotConfig.models[modelType]
    const model = modelConfig.name

    console.log(`[NanoBanana API] 모델: ${modelType} (${model})`)
    console.log(`[NanoBanana API] 이미지 사이즈: ${config.imageSize}`)
    console.log(`[NanoBanana API] 이전 이미지 존재: ${!!previousImageBase64}`)

    const ai = getGeminiInstance()

    const generationConfig = {
      temperature: config.temperature,
      responseModalities: chatbotConfig.generation.responseModalities,
      safetySettings: [
        {
          category: HarmCategory.HARM_CATEGORY_HARASSMENT,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
      ],
    }

    // 컨텐츠 구성 - 이전 이미지가 있으면 함께 전송
    const parts: any[] = []

    if (previousImageBase64) {
      const base64Match = previousImageBase64.match(/^data:([^;]+);base64,(.+)$/)
      if (base64Match) {
        const mimeType = base64Match[1]
        const base64Data = base64Match[2]
        parts.push({
          inlineData: {
            mimeType,
            data: base64Data,
          },
        })
        parts.push({
          text: `이전 이미지를 참고하여 다음 요청을 수행해주세요: ${prompt}`,
        })
      } else {
        parts.push({ text: prompt })
      }
    } else {
      parts.push({ text: prompt })
    }

    const contents = [
      {
        role: 'user' as const,
        parts,
      },
    ]

    console.log('[NanoBanana API] 이미지 생성 시작...')

    const response = await ai.models.generateContentStream({
      model,
      config: generationConfig,
      contents,
    })

    let imageBase64 = ''
    let mimeType = 'image/png'

    for await (const chunk of response) {
      if (chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData) {
        const inlineData = chunk.candidates[0].content.parts[0].inlineData
        imageBase64 = inlineData.data || ''
        mimeType = inlineData.mimeType || 'image/png'
        console.log('[NanoBanana API] 이미지 데이터 발견, MIME:', mimeType)
      }
    }

    if (!imageBase64) {
      throw new Error('이미지 생성에 실패했습니다')
    }

    const imageUrl = `data:${mimeType};base64,${imageBase64}`
    console.log('[NanoBanana API] 이미지 생성 완료')

    return NextResponse.json({
      imageUrl,
      prompt,
    })
  } catch (error) {
    console.error('[NanoBanana API] 오류:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '이미지 생성 중 오류가 발생했습니다' },
      { status: 500 }
    )
  }
}
