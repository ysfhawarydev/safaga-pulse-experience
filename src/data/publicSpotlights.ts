/**
 * Public review-count snapshots checked 2026-11-04. Not a complete ranking of all hotels/activities.
 * Numbers are third-party user review volumes, NOT visitor counts or satisfaction percentages.
 * Refresh manually before public publication and always link the original listing.
 */
export interface Spotlight {
  sourceId: string;
  name: string;
  kind: 'hotel' | 'activity';
  reviews: number;
  rating: number;
  provider: 'Tripadvisor';
  url: string;
}

export const spotlights: Spotlight[] = [
  {sourceId:'HT-017',name:'Palm Royale Resort – Soma Bay',kind:'hotel',reviews:7195,rating:4.7,provider:'Tripadvisor',url:'https://ar.tripadvisor.com/Hotel_Review-g297549-d543461-Reviews-Palm_Royale_Resort_Soma_Bay-Hurghada_Red_Sea_and_Sinai.html'},
  {sourceId:'HT-001',name:'Steigenberger Resort Ras Soma',kind:'hotel',reviews:3020,rating:4.8,provider:'Tripadvisor',url:'https://www.tripadvisor.com/Hotel_Review-g297553-d23258351-Reviews-Steigenberger_Resort_Ras_Soma-Safaga_Red_Sea_and_Sinai.html'},
  {sourceId:'HT-005',name:'TUI MAGIC LIFE Kalawy',kind:'hotel',reviews:1754,rating:4.5,provider:'Tripadvisor',url:'https://www.tripadvisor.com/Hotel_Review-g297553-d807292-Reviews-TUI_MAGIC_LIFE_Kalawy-Safaga_Red_Sea_and_Sinai.html'},
  {sourceId:'HT-008',name:'Shams Safaga Resort',kind:'hotel',reviews:1141,rating:4.3,provider:'Tripadvisor',url:'https://www.tripadvisor.com/Hotel_Review-g297553-d464237-Reviews-Shams_Safaga_Resort-Safaga_Red_Sea_and_Sinai.html'},
  {sourceId:'WND001',name:'Tornado Surf',kind:'activity',reviews:244,rating:4.9,provider:'Tripadvisor',url:'https://www.tripadvisor.com/Tourism-g297553-Safaga_Red_Sea_and_Sinai-Vacations.html'},
  {sourceId:'SCB012',name:'Freedom Divers Safaga',kind:'activity',reviews:155,rating:5.0,provider:'Tripadvisor',url:'https://www.tripadvisor.com/Attractions-g1604583-Activities-Port_Safaga_Red_Sea_and_Sinai.html'},
  {sourceId:'SCB013',name:'Dimensions Bleues-Ducks Safaga',kind:'activity',reviews:95,rating:4.9,provider:'Tripadvisor',url:'https://www.tripadvisor.com/Attractions-g1604583-Activities-Port_Safaga_Red_Sea_and_Sinai.html'},
  {sourceId:'WND003',name:'Abu Soma Riders Kiteboarding',kind:'activity',reviews:80,rating:5.0,provider:'Tripadvisor',url:'https://www.tripadvisor.com/Tourism-g297553-Safaga_Red_Sea_and_Sinai-Vacations.html'},
];

export const spotlightFor = (sourceId: string | null) => spotlights.find(s=>s.sourceId===sourceId);
