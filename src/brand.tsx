export const brandName = 'TRAVELIO';
export const brandPlace = 'safaga';
export const brandTitle = brandName + ' ' + brandPlace;

export function BrandLockup() {
  return <bdi className="travelio-lockup" dir="ltr" lang="en">
    <span className="travelio-name">{brandName}</span>
    <span className="travelio-place">{brandPlace}</span>
  </bdi>;
}
