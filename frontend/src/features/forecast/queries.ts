import { useQuery } from '@tanstack/react-query';
import { forecastApi, type Question } from './api';

/** Below the ledger, because every entry changes the prediction. */
const root = ['ledger', 'forecast'] as const;

export const useForecast = () => useQuery({ queryKey: [...root], queryFn: ({ signal }) => forecastApi.forecast(signal) });
export const useSaved = () => useQuery({ queryKey: [...root, 'saved'], queryFn: ({ signal }) => forecastApi.saved(signal) });

/** The answer keeps up with new entries while it is on screen. */
export const useAnswer = (question?: Question) =>
  useQuery({
    queryKey: [...root, 'answer', question],
    queryFn: ({ signal }) => forecastApi.check(question as Question, signal),
    enabled: question !== undefined,
    placeholderData: (previous) => previous,
  });
