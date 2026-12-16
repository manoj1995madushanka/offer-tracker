import { extractOffers, type AiProvider } from './aiOfferExtractor';
import { localOfferRepository } from './offerRepository';

export const refreshOffersFromText = async (
  provider: AiProvider,
  apiKey: string,
  pageContent: string,
  fetcher?: typeof fetch,
): Promise<number> => {
  const extractedOffers = await extractOffers(provider, apiKey, pageContent, fetcher);
  return localOfferRepository.refreshOffers(extractedOffers);
};
