/**
 * The lodge's public business details, exactly as it publishes them.
 * Every value here is also on scripts/privacy-allowlist.json, so the privacy
 * check passes only for these and fails for any other email or phone number.
 */
export const business = {
  name: 'Burbank Lodge No. 406',
  shortName: 'Burbank Lodge',
  number: 406,
  affiliation: 'Free & Accepted Masons',
  grandLodge: 'Grand Lodge of Free and Accepted Masons of California',
  founded: 1909,
  address: {
    street: '406 Irving Dr',
    city: 'Burbank',
    region: 'CA',
    postalCode: '91504',
    country: 'US',
  },
  phone: { display: '(818) 848-3750', href: 'tel:+18188483750' },
  email: 'info@burbankmasons.org',
  timeZone: 'America/Los_Angeles',
} as const;

export const addressLines = [
  business.address.street,
  `${business.address.city}, ${business.address.region} ${business.address.postalCode}`,
] as const;

/** A map search link: opens the visitor's own map app, embeds nothing. */
export const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  `${business.address.street}, ${addressLines[1]}`,
)}`;
