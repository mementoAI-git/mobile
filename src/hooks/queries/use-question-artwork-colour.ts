import { useQuery } from '@tanstack/react-query';
import { getQuestionIdenticonSvgUrl, identiconBackgroundColour } from '@/features/explore/question-presentation';

/** The one colour behind a question's identicon, for the reflection page's option B panel. Cached for good. */
export function useQuestionArtworkColour(seed: string) {
  return useQuery({
    queryKey: ['question-artwork-colour', seed],
    queryFn: async () => {
      const response = await fetch(getQuestionIdenticonSvgUrl(seed));
      if (!response.ok) throw new Error(`Artwork ${response.status}`);
      return identiconBackgroundColour(await response.text());
    },
    enabled: Boolean(seed),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });
}
