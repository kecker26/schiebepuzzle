import type { RandomImageSourceInfo } from './RandomImageService.ts'
import { requestJson } from './api/apiClient.ts'

export interface GeneratedPromptImageResult {
  imageSrc: string
  source: RandomImageSourceInfo
}

export async function generatePromptImage(prompt: string, signal?: AbortSignal): Promise<GeneratedPromptImageResult> {
  return requestJson<GeneratedPromptImageResult>('/api/generated-image', {
    method: 'POST', signal,
    body: JSON.stringify({ prompt }),
  })
}
