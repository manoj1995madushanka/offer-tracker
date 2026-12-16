import { useOfferCatalogStore } from '../store/useOfferCatalogStore';
import type { CardOffer } from '../types/models';
import { extractOffers, type ExtractOffersOptions } from './aiOfferExtractor';
import { localOfferRepository } from './offerRepository';

export type OfferExtractionRequest = Omit<ExtractOffersOptions, 'fetcher' | 'timeoutMs'> & {
  fetcher?: typeof fetch;
  timeoutMs?: number;
};

export async function refreshOffersFromText(request: OfferExtractionRequest): Promise<CardOffer[]> {
  const extractedOffers = await extractOffers(request);
  await localOfferRepository.mergeLiveOffers(extractedOffers);
  useOfferCatalogStore.getState().syncFromRepository();
  return extractedOffers;
}

export type { AiProvider } from './aiOfferExtractor';
