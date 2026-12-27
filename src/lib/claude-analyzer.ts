import i18n from '../i18n';
import { retryWithBackoff } from './utils';

export interface AnalysisResult {
  fitScore: number;
  fitSummary: string;
  missingSkills: string[];
  payGapContext: string;
  salaryNegotiationTips: string[];
  coverLetter: string;
}

function isAnalysisResult(value: unknown): value is AnalysisResult {
  if (!value || typeof value !== 'object') return false;
  const result = value as Partial<AnalysisResult>;
  const isText = (item: unknown) => typeof item === 'string' && item.trim().length > 0;

  return typeof result.fitScore === 'number' && result.fitScore >= 0 && result.fitScore <= 100 &&
    isText(result.fitSummary) && isText(result.payGapContext) && isText(result.coverLetter) &&
    Array.isArray(result.missingSkills) && result.missingSkills.every(isText) &&
    Array.isArray(result.salaryNegotiationTips) && result.salaryNegotiationTips.every(isText);
}

/** Get user-provided API key from localStorage if set */
function getUserApiKey(): string | null {
  return localStorage.getItem('fairhire-api-key');
}

export async function analyzeJobFitWithClaude(
  jobDescription: string,
  cvText: string,
  language: string = 'es'
): Promise<AnalysisResult> {
  const userKey = getUserApiKey();

  const makeRequest = async (): Promise<AnalysisResult> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (userKey) {
      headers['X-Anthropic-Key'] = userKey;
    }

    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jobDescription,
        cvText,
        language,
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('API Error:', errorData);
      throw new Error(`API Error: ${response.status} - ${errorData}`);
    }

    const result: unknown = await response.json();

    if (!isAnalysisResult(result)) {
      throw new Error('Invalid response format from API');
    }

    return result;
  };

  try {
    return await retryWithBackoff(makeRequest, 3, 1000);
  } catch (error) {
    console.error('API Error:', error);
    if (error instanceof Error) throw error;
    throw new Error('Failed to analyze job fit');
  }
}