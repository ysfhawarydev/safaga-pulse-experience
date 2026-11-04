/**
 * Deliberately curated media. Each venue photo must depict that venue or its
 * named grounds; regional scenery is never passed off as a venue photograph.
 * Review IMAGE_CREDITS.md and the Commons file pages before production use.
 */
export interface MediaAsset {
  filename: string;
  title: string;
  area: string;
  author: string;
  license: string;
  scope: 'venue' | 'regional';
}

export function filePage(asset: MediaAsset) {
  return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(asset.filename.replace(/ /g, '_'))}`;
}
export function fileImage(asset: MediaAsset, width = 1280) {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(asset.filename)}?width=${width}`;
}

const images: Record<string, MediaAsset> = {
  safagaBeach: { filename:'Safaga.jpg', title:'Safaga beach', area:'Safaga coast', author:'Thomas Depenbusch', license:'CC BY 2.0', scope:'regional' },
  reef: { filename:'Middle Reef in the Red Sea near Safaga, Egypt (51223823409).jpg', title:'Middle Reef near Safaga', area:'Near Safaga', author:'dronepicr', license:'CC BY 2.0', scope:'regional' },
  pier: { filename:'Pier in the Red Sea of Soma Bay, Egypt (51223828649).jpg', title:'Soma Bay pier', area:'Soma Bay', author:'dronepicr', license:'CC BY 2.0', scope:'regional' },
  palms: { filename:'Palms in Soma Bay, Egypt (51223271433).jpg', title:'Palms in Soma Bay', area:'Soma Bay', author:'dronepicr', license:'CC BY 2.0', scope:'regional' },
  port: { filename:'At Safaga port, Red Sea (3418647008).jpg', title:'Port of Safaga', area:'Safaga', author:'see Commons file page', license:'see Commons file page', scope:'regional' },
  marina: { filename:'Marina Soma Bay.JPG', title:'Marina in Soma Bay', area:'Soma Bay', author:'Simplex2', license:'CC BY-SA 3.0', scope:'regional' },
  aerial: { filename:'ISS074-E-834655 - View of Egypt - Red Sea - Soma Bay - Tobia Island - Ras Abu Soma - Makadi Bay - Mersa Abu Mokhadig - Sahl Hasheesh (cropped).jpg', title:'Soma Bay and Tobia Island from orbit', area:'Soma Bay', author:'NASA / ISS', license:'see Commons file page', scope:'regional' },
  menaville: { filename:'Safaga - panoramio (3).jpg', title:'Menaville Safaga Hotel & Resort', area:'Menaville', author:'romek61', license:'CC BY-SA 3.0', scope:'venue' },
  menavilleBeach: { filename:'Lotus Bay-Menaville beach & palms - panoramio.jpg', title:'Lotus Bay / Menaville beachfront', area:'Lotus Bay / Menaville', author:'see Commons file page', license:'see Commons file page', scope:'venue' },
  palmRoyale: { filename:'Palm Royale Waterfall (109206637).jpeg', title:'Palm Royale resort waterfall', area:'Palm Royale resort', author:'see Commons file page', license:'see Commons file page', scope:'venue' },
};

/** Five different real regional views for the cinematic story. */
export const sceneMedia: MediaAsset[] = [images.safagaBeach, images.reef, images.pier, images.palms, images.port];
export const parallaxMedia = images.marina;
export const storyMedia: Record<string, MediaAsset> = {
  marine: images.reef, winds: images.pier, hotels: images.palms, nature: images.aerial, integrity: images.safagaBeach,
};

/** Intentionally sparse rather than assigning unrelated images to 95 venues. */
export const venueMedia: Record<string, MediaAsset[]> = {
  'hotel-010': [images.menaville],
  'hotel-018': [images.palmRoyale],
  'hotel-021': [images.menavilleBeach],
};

export function mediaForPlace(uid: string): MediaAsset[] { return venueMedia[uid] ?? []; }
