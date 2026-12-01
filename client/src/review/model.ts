import type {ApiKeys} from '../types';

export const DEFAULT_REVIEW_MODEL='gpt-6-luna';

export function reviewModel(keys:Pick<ApiKeys,'openAiModel'>):string {
  const selected=keys.openAiModel?.trim()||import.meta.env.VITE_OPENAI_MODEL?.trim()||DEFAULT_REVIEW_MODEL;
  // Upgrade the previous default without changing saved credentials or their format.
  return /^gpt-4o-mini(?:-2024-07-18)?$/i.test(selected)?DEFAULT_REVIEW_MODEL:selected;
}

export function reviewModelOptions(keys:Pick<ApiKeys,'openAiModel'>){
  const model=reviewModel(keys);
  // Keep the existing output budget for evidence classification, rather than
  // spending it on hidden reasoning before the structured result is emitted.
  return model===DEFAULT_REVIEW_MODEL?{model,reasoning_effort:'none' as const}:{model};
}
